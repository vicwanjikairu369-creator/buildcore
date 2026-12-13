import "server-only";

export interface PaymentProviderStkInput {
  readonly invoiceId: string;
  readonly attemptId: string;
  readonly amountMinor: number;
  readonly phoneNumber: string;
  readonly accountReference: string;
  readonly transactionDescription: string;
}

export interface PaymentProviderStkResult {
  readonly providerAttemptReference: string;
  readonly merchantRequestId: string;
  readonly checkoutRequestId: string;
  readonly raw: Record<string, unknown>;
}

export interface PaymentProviderQueryResult {
  readonly status: "successful" | "failed" | "pending";
  readonly receiptReference?: string;
  readonly raw: Record<string, unknown>;
}

export interface PaymentProviderAdapter {
  readonly code: "mpesa_daraja";
  initiateStkPush(input: PaymentProviderStkInput): Promise<PaymentProviderStkResult>;
  queryTransaction(checkoutRequestId: string): Promise<PaymentProviderQueryResult>;
  validateCallback(input: unknown): {
    readonly ok: true;
    readonly checkoutRequestId: string;
    readonly merchantRequestId?: string;
    readonly resultCode: number;
    readonly resultDescription: string;
    readonly receiptReference?: string;
  } | {
    readonly ok: false;
    readonly reason: "invalid-callback";
  };
}

export function darajaSandboxEnabled(): boolean {
  return process.env.DARAJA_ENVIRONMENT !== "production";
}

export class DarajaPaymentProvider implements PaymentProviderAdapter {
  readonly code = "mpesa_daraja" as const;
  private readonly consumerKey: string | undefined;
  private readonly consumerSecret: string | undefined;
  private readonly passkey: string | undefined;
  private readonly shortCode: string | undefined;
  private readonly callbackUrl: string | undefined;
  private readonly baseUrl: string;

  constructor() {
    this.consumerKey = process.env.DARAJA_CONSUMER_KEY;
    this.consumerSecret = process.env.DARAJA_CONSUMER_SECRET;
    this.passkey = process.env.DARAJA_PASSKEY;
    this.shortCode = process.env.DARAJA_SHORT_CODE;
    this.callbackUrl = process.env.DARAJA_CALLBACK_URL;
    this.baseUrl = darajaSandboxEnabled()
      ? "https://sandbox.safaricom.co.ke"
      : "https://api.safaricom.co.ke";
  }

  private assertConfigured(): void {
    if (!this.consumerKey || !this.consumerSecret) throw new Error("Daraja credentials are not configured.");
    if (!this.passkey || !this.shortCode) throw new Error("Daraja passkey or short code is not configured.");
  }

  private async accessToken(): Promise<string> {
    this.assertConfigured();
    const credentials = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString("base64");
    const response = await fetch(`${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${credentials}` },
      cache: "no-store",
    });
    const body = await response.json() as { access_token?: string };
    if (!response.ok || !body.access_token) throw new Error("Daraja access token could not be acquired.");
    return body.access_token;
  }

  async initiateStkPush(input: PaymentProviderStkInput): Promise<PaymentProviderStkResult> {
    this.assertConfigured();
    if (!this.callbackUrl) throw new Error("Daraja callback URL is not configured.");
    if (!/^https:\/\/.+/.test(this.callbackUrl)) throw new Error("Daraja callback URL must use HTTPS.");
    const token = await this.accessToken();
    const timestamp = new Date()
      .toISOString()
      .replace(/[-:.TZ]/g, "")
      .slice(0, 14);
    const password = Buffer.from(`${this.shortCode}${this.passkey}${timestamp}`).toString("base64");
    const amountMajor = (input.amountMinor / 100).toFixed(0);
    const response = await fetch(`${this.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: this.shortCode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: Number(amountMajor),
        PartyA: input.phoneNumber,
        PartyB: this.shortCode,
        PhoneNumber: input.phoneNumber,
        CallBackURL: this.callbackUrl,
        AccountReference: input.accountReference.slice(0, 12),
        TransactionDesc: input.transactionDescription.slice(0, 13),
      }),
      cache: "no-store",
    });
    const body = await response.json() as Record<string, unknown>;
    const merchantRequestId = typeof body.MerchantRequestID === "string" ? body.MerchantRequestID : "";
    const checkoutRequestId = typeof body.CheckoutRequestID === "string" ? body.CheckoutRequestID : "";
    if (!response.ok || !merchantRequestId || !checkoutRequestId) {
      throw new Error("Daraja STK Push initiation failed.");
    }
    return {
      providerAttemptReference: checkoutRequestId,
      merchantRequestId,
      checkoutRequestId,
      raw: body,
    };
  }

  async queryTransaction(checkoutRequestId: string): Promise<PaymentProviderQueryResult> {
    this.assertConfigured();
    const token = await this.accessToken();
    const timestamp = new Date()
      .toISOString()
      .replace(/[-:.TZ]/g, "")
      .slice(0, 14);
    const password = Buffer.from(`${this.shortCode}${this.passkey}${timestamp}`).toString("base64");
    const response = await fetch(`${this.baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: this.shortCode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
      cache: "no-store",
    });
    const body = await response.json() as Record<string, unknown>;
    const resultCode = typeof body.ResultCode === "number"
      ? body.ResultCode
      : typeof body.ResultCode === "string"
        ? Number(body.ResultCode)
        : undefined;
    if (!response.ok) return { status: "pending", raw: body };
    if (resultCode === 0) return { status: "successful", raw: body };
    if (typeof resultCode === "number" && resultCode !== 4999) return { status: "failed", raw: body };
    return { status: "pending", raw: body };
  }

  validateCallback(input: unknown): ReturnType<PaymentProviderAdapter["validateCallback"]> {
    if (typeof input !== "object" || input === null) return { ok: false, reason: "invalid-callback" };
    const callback = input as Record<string, unknown>;
    const body = callback.Body;
    if (typeof body !== "object" || body === null) return { ok: false, reason: "invalid-callback" };
    const stkCallback = (body as Record<string, unknown>).stkCallback;
    if (typeof stkCallback !== "object" || stkCallback === null) return { ok: false, reason: "invalid-callback" };
    const value = stkCallback as Record<string, unknown>;
    if (typeof value.CheckoutRequestID !== "string") return { ok: false, reason: "invalid-callback" };
    if (typeof value.ResultCode !== "number") return { ok: false, reason: "invalid-callback" };
    if (typeof value.ResultDesc !== "string") return { ok: false, reason: "invalid-callback" };
    let receiptReference: string | undefined;
    if (Array.isArray(value.CallbackMetadata)) {
      const items = value.CallbackMetadata as unknown[];
      for (const item of items) {
        if (typeof item !== "object" || item === null) continue;
        const entry = item as Record<string, unknown>;
        if (entry.Name === "MpesaReceiptNumber" && typeof entry.Value === "string") {
          receiptReference = entry.Value;
          break;
        }
      }
    } else if (typeof value.CallbackMetadata === "object" && value.CallbackMetadata !== null) {
      const metadata = (value.CallbackMetadata as Record<string, unknown>).Item;
      if (Array.isArray(metadata)) {
        for (const item of metadata) {
          if (typeof item !== "object" || item === null) continue;
          const entry = item as Record<string, unknown>;
          if (entry.Name === "MpesaReceiptNumber" && typeof entry.Value === "string") receiptReference = entry.Value;
        }
      }
    }
    return {
      ok: true,
      checkoutRequestId: value.CheckoutRequestID,
      merchantRequestId: typeof value.MerchantRequestID === "string" ? value.MerchantRequestID : undefined,
      resultCode: value.ResultCode,
      resultDescription: value.ResultDesc,
      receiptReference,
    };
  }
}
