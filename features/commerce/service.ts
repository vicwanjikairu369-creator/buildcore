import { createServerClient } from "@/lib/supabase/server";
import {
  validateCartItem,
  validateCheckout,
  validateSupplierProfile,
  validateViewingAction,
  validateViewingRequest,
  validateStockAdjustment,
} from "./validation";

export type CommerceErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "invalid-data"
  | "not-found"
  | "database-error";

export type CommerceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: CommerceErrorCode; message: string; issues?: readonly { path: string; message: string }[] };

async function getUser(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user.id;
}

function error(code: CommerceErrorCode, message: string, issues?: readonly { path: string; message: string }[]) {
  return { ok: false as const, code, message, issues };
}

export async function adjustProductStock(input: unknown): Promise<CommerceResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateStockAdjustment(input);
  if (!validation.ok) return error("invalid-data", "Please correct the stock adjustment.", validation.issues);
  const data = validation.data;
  const { data: product, error: productError } = await supabase
    .from("marketplace_supplier_products")
    .select("id,supplier_user_id")
    .eq("id", data.productId)
    .maybeSingle();
  if (productError) return error("database-error", "Could not verify the product.");
  if (!product) return error("not-found", "Product not found.");
  if (String(product.supplier_user_id) !== userId) return error("forbidden", "Only the supplier owner may adjust stock.");
  const stockStatus = data.stockStatus
    ?? (data.stockQuantity === 0 ? "out-of-stock" : data.stockQuantity <= 10 ? "limited" : "in-stock");
  const { data: row, error: updateError } = await supabase
    .from("marketplace_supplier_products")
    .update({ stock_quantity: data.stockQuantity, stock_status: stockStatus, updated_at: new Date().toISOString() })
    .eq("id", data.productId)
    .eq("supplier_user_id", userId)
    .select("id,stock_quantity,stock_status,updated_at")
    .single();
  if (updateError || !row) return error("database-error", "Could not adjust stock.");
  return { ok: true, data: row as Record<string, unknown> };
}

export async function upsertSupplierProfile(input: unknown): Promise<CommerceResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateSupplierProfile(input);
  if (!validation.ok) return error("invalid-data", "Please correct the supplier profile.", validation.issues);
  const data = validation.data;
  const { data: row, error: upsertError } = await supabase
    .from("marketplace_suppliers")
    .upsert({
      user_id: userId,
      company_name: data.companyName,
      description: data.description ?? null,
      country: data.country ?? null,
      city: data.city ?? null,
    }, { onConflict: "user_id" })
    .select("*")
    .single();
  if (upsertError || !row) return error("database-error", "Could not save the supplier profile.");
  return { ok: true, data: row as Record<string, unknown> };
}

export async function listSupplierProfile() {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("marketplace_suppliers")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (queryError) return error("database-error", "Could not load the supplier profile.");
  return { ok: true as const, data: data as Record<string, unknown> | null };
}

export async function setCartItem(input: unknown): Promise<CommerceResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCartItem(input);
  if (!validation.ok) return error("invalid-data", "Please correct the cart item.", validation.issues);
  const data = validation.data;
  const { data: product, error: productError } = await supabase
    .from("marketplace_supplier_products")
    .select("id,status,stock_status,stock_quantity")
    .eq("id", data.productId)
    .maybeSingle();
  if (productError) return error("database-error", "Could not verify the product.");
  if (!product) return error("not-found", "Product not found.");
  if (product.status !== "published") return error("invalid-data", "Product is not available.");
  if (product.stock_status === "out-of-stock" || product.stock_quantity == null || product.stock_quantity < data.quantity) {
    return error("invalid-data", "Requested quantity is not available.");
  }
  const { data: row, error: cartError } = await supabase
    .from("marketplace_cart_items")
    .upsert({ user_id: userId, product_id: data.productId, quantity: data.quantity }, { onConflict: "user_id,product_id" })
    .select("id,product_id,quantity,updated_at")
    .single();
  if (cartError || !row) return error("database-error", "Could not update the cart.");
  return { ok: true, data: row as Record<string, unknown> };
}

export async function listCart() {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("marketplace_cart_items")
    .select("id,product_id,quantity,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (queryError) return error("database-error", "Could not load the cart.");
  return { ok: true as const, data: data ?? [] };
}

export async function removeCartItem(productId: unknown): Promise<CommerceResult<null>> {
  if (typeof productId !== "string" || !/^[0-9a-f-]{36}$/i.test(productId)) {
    return error("invalid-data", "Invalid product ID.");
  }
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { error: deleteError } = await supabase
    .from("marketplace_cart_items")
    .delete()
    .eq("user_id", userId)
    .eq("product_id", productId);
  if (deleteError) return error("database-error", "Could not remove the cart item.");
  return { ok: true, data: null };
}

export async function checkoutCart(input: unknown): Promise<CommerceResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCheckout(input);
  if (!validation.ok) return error("invalid-data", "Please correct checkout details.", validation.issues);
  const data = validation.data;

  const { data: cart, error: cartError } = await supabase
    .from("marketplace_cart_items")
    .select("product_id,quantity")
    .eq("user_id", userId);
  if (cartError) return error("database-error", "Could not load the cart.");
  if (!cart?.length) return error("invalid-data", "The cart is empty.");

  const items = cart.map((item) => ({ productId: String(item.product_id), quantity: Number(item.quantity) }));
  const { data: orderId, error: rpcError } = await supabase.rpc("marketplace_place_purchase_order", {
    p_items: items,
    p_currency: data.currency.toUpperCase(),
    p_idempotency_key: data.idempotencyKey ?? null,
  });
  if (rpcError || !orderId) return error("database-error", "Checkout could not be completed.");

  const { data: order } = await supabase
    .from("marketplace_purchase_orders")
    .select("*")
    .eq("id", String(orderId))
    .maybeSingle();
  if (!order) return error("database-error", "The purchase order could not be loaded.");
  return { ok: true, data: order as Record<string, unknown> };
}

export async function listPurchaseOrders() {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("marketplace_purchase_orders")
    .select("id,reference_number,currency,subtotal_minor,status,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (queryError) return error("database-error", "Could not load purchase orders.");
  return { ok: true as const, data: data ?? [] };
}

export async function createViewingRequest(input: unknown): Promise<CommerceResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateViewingRequest(input);
  if (!validation.ok) return error("invalid-data", "Please correct the viewing request.", validation.issues);
  const data = validation.data;
  const { data: property, error: propertyError } = await supabase
    .from("marketplace_properties")
    .select("id,owner_id,status")
    .eq("id", data.propertyId)
    .maybeSingle();
  if (propertyError) return error("database-error", "Could not verify the property.");
  if (!property) return error("not-found", "Property not found.");
  if (property.status !== "published") return error("invalid-data", "Property viewings are not available.");

  if (data.idempotencyKey) {
    const { data: existing } = await supabase
      .from("marketplace_property_viewing_requests")
      .select("*")
      .eq("customer_user_id", userId)
      .eq("property_id", data.propertyId)
      .eq("idempotency_key", data.idempotencyKey)
      .maybeSingle();
    if (existing) return { ok: true, data: existing as Record<string, unknown> };
  }

  const { data: row, error: insertError } = await supabase
    .from("marketplace_property_viewing_requests")
    .insert({
      property_id: data.propertyId,
      customer_user_id: userId,
      owner_user_id: property.owner_id,
      requested_at: data.requestedAt,
      message: data.message ?? null,
      idempotency_key: data.idempotencyKey ?? null,
      status: "requested",
    })
    .select("*")
    .single();
  if (insertError || !row) return error("database-error", "Could not create the viewing request.");
  return { ok: true, data: row as Record<string, unknown> };
}

export async function listViewingRequests() {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("marketplace_property_viewing_requests")
    .select("id,property_id,customer_user_id,owner_user_id,requested_at,message,status,created_at")
    .or(`customer_user_id.eq.${userId},owner_user_id.eq.${userId}`)
    .order("requested_at", { ascending: true });
  if (queryError) return error("database-error", "Could not load viewing requests.");
  return { ok: true as const, data: data ?? [] };
}

export async function updateViewingRequest(requestId: string, input: unknown): Promise<CommerceResult<Record<string, unknown>>> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return error("invalid-data", "Invalid viewing request ID.");
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateViewingAction(input);
  if (!validation.ok) return error("invalid-data", "Please correct the viewing action.", validation.issues);
  const data = validation.data;
  const { data: current, error: fetchError } = await supabase
    .from("marketplace_property_viewing_requests")
    .select("*")
    .eq("id", requestId)
    .maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the viewing request.");
  if (!current) return error("not-found", "Viewing request not found.");
  if (current.customer_user_id !== userId && current.owner_user_id !== userId) {
    return error("forbidden", "Only the customer or property owner may update this viewing.");
  }
  if (data.action !== "cancel" && current.owner_user_id !== userId) {
    return error("forbidden", "Only the property owner may confirm, decline or reschedule a viewing.");
  }

  const allowed =
    (data.action === "confirm" && current.status === "requested")
    || (data.action === "decline" && current.status === "requested")
    || (data.action === "reschedule" && ["requested", "confirmed"].includes(current.status))
    || (data.action === "complete" && current.status === "confirmed")
    || (data.action === "cancel" && ["requested", "confirmed", "rescheduled"].includes(current.status));
  if (!allowed) return error("invalid-data", "This viewing action is not valid in its current state.");

  const status = data.action === "confirm" ? "confirmed"
    : data.action === "decline" ? "declined"
      : data.action === "reschedule" ? "rescheduled"
        : data.action === "complete" ? "completed"
          : "cancelled";
  const updates: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
  if (data.requestedAt) updates.requested_at = data.requestedAt;
  const { data: row, error: updateError } = await supabase
    .from("marketplace_property_viewing_requests")
    .update(updates)
    .eq("id", requestId)
    .select("*")
    .single();
  if (updateError || !row) return error("database-error", "Could not update the viewing request.");
  return { ok: true, data: row as Record<string, unknown> };
}
