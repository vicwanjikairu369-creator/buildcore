"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Offering Form
//
// Reusable form for creating or editing a professional service offering.
//   * Create mode: POST /api/professionals/service-offerings (File 196)
//   * Edit mode:   PATCH /api/professionals/service-offerings/[id] (File 197)
//
// Pricing is a discriminated union (6 variants). The form selects the model
// first, then shows only the fields that variant requires. This prevents
// "amount" appearing on a quotation-required offering.
// =============================================================================

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  PrivateServiceOffering,
  ServiceCategory,
  ServiceDeliveryMethod,
  ServiceAvailability,
  ServicePublicationStatus,
  ServicePricing,
} from "@/features/professionals/service-offering-types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

// =============================================================================
// PROPS
// =============================================================================

export interface ServiceOfferingFormProps {
  /** Optional offering for edit mode. Omit for create mode. */
  initialOffering?: PrivateServiceOffering;
  onSuccess?: (offering: PrivateServiceOffering) => void;
  onCancel?: () => void;
}

// =============================================================================
// FORM STATE
// =============================================================================

type PricingModel = ServicePricing["model"];

interface FormState {
  title: string;
  description: string;
  category: ServiceCategory;
  deliveryMethod: ServiceDeliveryMethod;
  availability: ServiceAvailability;
  publicationStatus: ServicePublicationStatus;
  acceptsEnquiries: boolean;

  // Coverage — kept simple: one country + optional regions comma-separated
  country: string;
  regions: string; // comma-separated

  // Pricing
  pricingModel: PricingModel;
  currency: string;
  amount: string;       // used by fixed, hourly, consultation, quotation-required (minBudgetHint)
  unit: string;         // used by fixed only
  durationMinutes: string; // used by consultation only

  internalNotes: string;
}

interface FieldErrors {
  [key: string]: string;
}

// -----------------------------------------------------------------------------
// BUILD INITIAL STATE
// -----------------------------------------------------------------------------

const DEFAULT_CURRENCY = "KES";

function buildInitialState(o?: PrivateServiceOffering): FormState {
  if (!o) {
    return {
      title: "",
      description: "",
      category: "engineering-design",
      deliveryMethod: "on-site",
      availability: "accepting-work",
      publicationStatus: "draft",
      acceptsEnquiries: true,
      country: "",
      regions: "",
      pricingModel: "quotation-required",
      currency: DEFAULT_CURRENCY,
      amount: "",
      unit: "",
      durationMinutes: "",
      internalNotes: "",
    };
  }

  const p = o.pricing;
  const pricingModel: PricingModel = p.model;
  let currency = DEFAULT_CURRENCY;
  let amount = "";
  let unit = "";
  let durationMinutes = "";

  switch (p.model) {
    case "fixed":
      currency = p.currency;
      amount = String(p.amount);
      unit = p.unit ?? "";
      break;
    case "hourly":
      currency = p.currency;
      amount = String(p.amountPerHour);
      break;
    case "consultation":
      currency = p.currency;
      amount = String(p.amount);
      durationMinutes = p.durationMinutes ? String(p.durationMinutes) : "";
      break;
    case "quotation-required":
      currency = p.minBudgetHint?.currency ?? DEFAULT_CURRENCY;
      amount = p.minBudgetHint ? String(p.minBudgetHint.amount) : "";
      break;
    case "free":
    case "not-published":
      break;
  }

  const firstArea = o.serviceAreas[0];

  return {
    title: o.title,
    description: o.description,
    category: o.category,
    deliveryMethod: o.deliveryMethod,
    availability: o.availability,
    publicationStatus: o.publicationStatus,
    acceptsEnquiries: o.acceptsEnquiries,
    country: firstArea?.country ?? "",
    regions: firstArea?.regions?.join(", ") ?? "",
    pricingModel,
    currency,
    amount,
    unit,
    durationMinutes,
    internalNotes: o.internalNotes ?? "",
  };
}

// -----------------------------------------------------------------------------
// CLIENT PRE-VALIDATION
// -----------------------------------------------------------------------------
// Mirrors only user-visible rules from File 194. Server validation remains
// the source of truth. Complex rules (ISO currency, discriminated pricing)
// are handled here for UX speed, but the server re-checks everything.

function preValidate(state: FormState): FieldErrors {
  const errors: FieldErrors = {};

  if (state.title.trim().length < 3) {
    errors.title = "Title must be at least 3 characters.";
  } else if (state.title.trim().length > 200) {
    errors.title = "Title must be at most 200 characters.";
  }

  if (state.description.trim().length < 10) {
    errors.description = "Description must be at least 10 characters.";
  } else if (state.description.trim().length > 5000) {
    errors.description = "Description must be at most 5000 characters.";
  }

  if (state.country && state.country.length !== 2) {
    errors.country = "Country must be a 2-letter ISO code (e.g., KE, GB).";
  }

  // Pricing requirements per model
  if (
    state.pricingModel === "fixed" ||
    state.pricingModel === "hourly" ||
    state.pricingModel === "consultation"
  ) {
    if (state.currency.length !== 3) {
      errors.currency = "Currency must be a 3-letter ISO code (e.g., KES, USD).";
    }
    const parsed = Number(state.amount);
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors.amount = "A valid non-negative amount is required.";
    }
  }

  if (state.pricingModel === "quotation-required" && state.amount !== "") {
    // Optional min budget hint — must be a valid number if supplied
    if (state.currency.length !== 3) {
      errors.currency = "Currency must be a 3-letter ISO code.";
    }
    const parsed = Number(state.amount);
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors.amount = "Budget hint must be a valid non-negative number.";
    }
  }

  if (state.pricingModel === "consultation" && state.durationMinutes !== "") {
    const dur = Number(state.durationMinutes);
    if (!Number.isInteger(dur) || dur <= 0 || dur > 1440) {
      errors.durationMinutes = "Duration must be a positive integer (minutes, max 1440).";
    }
  }

  return errors;
}

// -----------------------------------------------------------------------------
// BUILD PRICING FROM STATE
// -----------------------------------------------------------------------------

function buildPricing(state: FormState): ServicePricing {
  switch (state.pricingModel) {
    case "fixed":
      return {
        model: "fixed",
        currency: state.currency.toUpperCase(),
        amount: Number(state.amount),
        ...(state.unit.trim() ? { unit: state.unit.trim() } : {}),
      };
    case "hourly":
      return {
        model: "hourly",
        currency: state.currency.toUpperCase(),
        amountPerHour: Number(state.amount),
      };
    case "consultation":
      return {
        model: "consultation",
        currency: state.currency.toUpperCase(),
        amount: Number(state.amount),
        ...(state.durationMinutes
          ? { durationMinutes: Number(state.durationMinutes) }
          : {}),
      };
    case "quotation-required":
      return {
        model: "quotation-required",
        ...(state.amount
          ? {
              minBudgetHint: {
                currency: state.currency.toUpperCase(),
                amount: Number(state.amount),
              },
            }
          : {}),
      };
    case "free":
      return { model: "free" };
    case "not-published":
      return { model: "not-published" };
  }
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function ServiceOfferingForm({
  initialOffering,
  onSuccess,
  onCancel,
}: ServiceOfferingFormProps) {
  const router = useRouter();
  const [state, setState] = useState<FormState>(() => buildInitialState(initialOffering));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEdit = Boolean(initialOffering);

  useEffect(() => {
    setState(buildInitialState(initialOffering));
  }, [initialOffering]);

  // ---------------------------------------------------------------------------
  // Field change
  // ---------------------------------------------------------------------------
  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key as string];
        return next;
      });
    }
    setSubmitError(null);
  }

  // ---------------------------------------------------------------------------
  // Submit
  // ---------------------------------------------------------------------------
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || isPending) return;

    setSubmitError(null);

    const errors = preValidate(state);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    // Build payload matching CreateServiceOfferingInput.
    // NOTE: We deliberately exclude `professionalUserId`, `publicationStatus`
    // on edit-owner transitions unless explicitly chosen via the UI.
    const serviceAreas = state.country
      ? [
          {
            country: state.country.toUpperCase(),
            ...(state.regions.trim()
              ? {
                  regions: state.regions
                    .split(",")
                    .map((r) => r.trim())
                    .filter((r) => r.length > 0),
                }
              : {}),
          },
        ]
      : [];

    const payload = {
      title: state.title.trim(),
      description: state.description.trim(),
      category: state.category,
      deliveryMethod: state.deliveryMethod,
      serviceAreas,
      pricing: buildPricing(state),
      availability: state.availability,
      acceptsEnquiries: state.acceptsEnquiries,
      publicationStatus: state.publicationStatus,
      internalNotes: state.internalNotes.trim() || undefined,
    };

    setIsSubmitting(true);

    try {
      const url = isEdit
        ? `/api/professionals/service-offerings/${encodeURIComponent(initialOffering!.id)}`
        : `/api/professionals/service-offerings`;
      const method = isEdit ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        if (body?.error?.issues && Array.isArray(body.error.issues)) {
          const serverErrors: FieldErrors = {};
          for (const issue of body.error.issues) {
            const path = issue.path as string;
            if (path.startsWith("serviceAreas.")) {
              serverErrors.country = issue.message;
            } else if (path === "pricing.currency") {
              serverErrors.currency = issue.message;
            } else if (path === "pricing.amount" || path === "pricing.amountPerHour") {
              serverErrors.amount = issue.message;
            } else if (path === "pricing.durationMinutes") {
              serverErrors.durationMinutes = issue.message;
            } else {
              serverErrors[path] = issue.message;
            }
          }
          setFieldErrors(serverErrors);
        }
        setSubmitError(
          body?.error?.message ?? "Could not save offering. Please try again."
        );
        return;
      }

      const saved: PrivateServiceOffering = body.data;
      startTransition(() => {
        router.refresh();
      });
      onSuccess?.(saved);
    } catch {
      setSubmitError("Network error. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCancel() {
    if (onCancel) onCancel();
    else router.back();
  }

  const busy = isSubmitting || isPending;

  // ===========================================================================
  // RENDER
  // ===========================================================================

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="w-full max-w-3xl mx-auto bg-[#FFFFFF] border border-[#E4E6EB] rounded-md"
      aria-labelledby="service-offering-form-heading"
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-[#E4E6EB]">
        <h1
          id="service-offering-form-heading"
          className="text-lg font-semibold text-[#171717]"
        >
          {isEdit ? "Edit service offering" : "New service offering"}
        </h1>
        <p className="text-sm text-[#65676B] mt-1">
          {isEdit
            ? "Update what you offer, where, and how."
            : "Describe a service you provide. Save as a draft first, then publish when ready."}
        </p>
      </div>

      <div className="px-6 py-6 space-y-6">
        {/* Title */}
        <FormField label="Service title" htmlFor="so-title" error={fieldErrors.title} required>
          <Input
            id="so-title"
            type="text"
            value={state.title}
            onChange={(e) => setField("title", e.target.value)}
            placeholder="e.g., Structural design for residential projects"
            disabled={busy}
            required
            maxLength={200}
          />
        </FormField>

        {/* Description */}
        <FormField label="Description" htmlFor="so-description" error={fieldErrors.description} required>
          <Textarea
            id="so-description"
            value={state.description}
            onChange={(e) => setField("description", e.target.value)}
            placeholder="What exactly do you deliver? Scope, deliverables, typical timeline."
            rows={5}
            disabled={busy}
            required
            maxLength={5000}
          />
          <p className="text-xs text-[#65676B] mt-1">
            {state.description.length}/5000 characters
          </p>
        </FormField>

        {/* Category & Delivery */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Category" htmlFor="so-category" required>
            <select
              id="so-category"
              value={state.category}
              onChange={(e) => setField("category", e.target.value as ServiceCategory)}
              disabled={busy}
              className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
              required
            >
              <option value="engineering-design">Engineering design</option>
              <option value="construction-management">Construction management</option>
              <option value="project-management">Project management</option>
              <option value="site-inspection">Site inspection</option>
              <option value="quantity-surveying">Quantity surveying</option>
              <option value="architecture-design">Architecture design</option>
              <option value="structural-analysis">Structural analysis</option>
              <option value="surveying">Surveying</option>
              <option value="consultation">Consultation</option>
              <option value="training">Training</option>
              <option value="other">Other</option>
            </select>
          </FormField>

          <FormField label="Delivery method" htmlFor="so-delivery" required>
            <select
              id="so-delivery"
              value={state.deliveryMethod}
              onChange={(e) => setField("deliveryMethod", e.target.value as ServiceDeliveryMethod)}
              disabled={busy}
              className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
              required
            >
              <option value="on-site">On-site</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </FormField>
        </div>

        {/* Coverage */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label="Country coverage"
            htmlFor="so-country"
            error={fieldErrors.country}
            hint="Optional. 2-letter ISO code."
          >
            <Input
              id="so-country"
              type="text"
              value={state.country}
              onChange={(e) => setField("country", e.target.value.toUpperCase())}
              placeholder="KE"
              maxLength={2}
              disabled={busy}
            />
          </FormField>

          <FormField
            label="Regions / cities"
            htmlFor="so-regions"
            hint="Optional. Comma-separated."
          >
            <Input
              id="so-regions"
              type="text"
              value={state.regions}
              onChange={(e) => setField("regions", e.target.value)}
              placeholder="Nairobi, Mombasa"
              disabled={busy}
            />
          </FormField>
        </div>

        {/* Pricing — model selector first */}
        <div>
          <label htmlFor="so-pricing-model" className="block text-sm font-medium text-[#171717] mb-1.5">
            Pricing model <span className="text-[#B3261E]" aria-hidden="true">*</span>
          </label>
          <select
            id="so-pricing-model"
            value={state.pricingModel}
            onChange={(e) => setField("pricingModel", e.target.value as PricingModel)}
            disabled={busy}
            className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
          >
            <option value="quotation-required">Quotation required</option>
            <option value="fixed">Fixed price</option>
            <option value="hourly">Hourly rate</option>
            <option value="consultation">Per consultation</option>
            <option value="free">Free</option>
            <option value="not-published">Not published</option>
          </select>
          <p className="text-xs text-[#65676B] mt-1">
            Pricing is indicative only — it is not a binding quotation.
          </p>
        </div>

        {/* Conditional pricing fields */}
        {(state.pricingModel === "fixed" ||
          state.pricingModel === "hourly" ||
          state.pricingModel === "consultation" ||
          state.pricingModel === "quotation-required") && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              label="Currency"
              htmlFor="so-currency"
              error={fieldErrors.currency}
              hint="ISO 4217, e.g., KES"
            >
              <Input
                id="so-currency"
                type="text"
                value={state.currency}
                onChange={(e) => setField("currency", e.target.value.toUpperCase())}
                placeholder="KES"
                maxLength={3}
                disabled={busy}
              />
            </FormField>

            <FormField
              label={
                state.pricingModel === "hourly"
                  ? "Hourly rate"
                  : state.pricingModel === "quotation-required"
                  ? "Min budget hint (optional)"
                  : "Amount"
              }
              htmlFor="so-amount"
              error={fieldErrors.amount}
            >
              <Input
                id="so-amount"
                type="number"
                value={state.amount}
                onChange={(e) => setField("amount", e.target.value)}
                min={0}
                step="any"
                placeholder="0"
                disabled={busy}
              />
            </FormField>

            {state.pricingModel === "fixed" && (
              <FormField label="Unit (optional)" htmlFor="so-unit" hint="e.g., per project">
                <Input
                  id="so-unit"
                  type="text"
                  value={state.unit}
                  onChange={(e) => setField("unit", e.target.value)}
                  placeholder="per project"
                  disabled={busy}
                />
              </FormField>
            )}

            {state.pricingModel === "consultation" && (
              <FormField
                label="Duration (minutes)"
                htmlFor="so-duration"
                error={fieldErrors.durationMinutes}
                hint="Optional, max 1440"
              >
                <Input
                  id="so-duration"
                  type="number"
                  value={state.durationMinutes}
                  onChange={(e) => setField("durationMinutes", e.target.value)}
                  min={1}
                  max={1440}
                  placeholder="60"
                  disabled={busy}
                />
              </FormField>
            )}
          </div>
        )}

        {/* Availability & Publication */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Availability" htmlFor="so-availability" required>
            <select
              id="so-availability"
              value={state.availability}
              onChange={(e) => setField("availability", e.target.value as ServiceAvailability)}
              disabled={busy}
              className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
              required
            >
              <option value="accepting-work">Accepting work</option>
              <option value="limited-availability">Limited availability</option>
              <option value="paused">Paused</option>
              <option value="not-accepting">Not accepting</option>
            </select>
          </FormField>

          <FormField label="Publication status" htmlFor="so-publication" required>
            <select
              id="so-publication"
              value={state.publicationStatus}
              onChange={(e) => setField("publicationStatus", e.target.value as ServicePublicationStatus)}
              disabled={busy}
              className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
              required
            >
              <option value="draft">Draft (not public)</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </FormField>
        </div>

        {/* Accepts enquiries */}
        <div className="flex items-center space-x-3">
          <input
            id="so-enquiries"
            type="checkbox"
            checked={state.acceptsEnquiries}
            onChange={(e) => setField("acceptsEnquiries", e.target.checked)}
            disabled={busy}
            className="w-4 h-4 text-[#0866FF] border-[#E4E6EB] rounded-sm focus:ring-[#0866FF]"
          />
          <label htmlFor="so-enquiries" className="text-sm font-medium text-[#171717] cursor-pointer">
            Accept client enquiries for this offering
          </label>
        </div>

        {/* Internal notes */}
        <FormField
          label="Internal notes"
          htmlFor="so-notes"
          hint="Optional. Visible only to you."
        >
          <Textarea
            id="so-notes"
            value={state.internalNotes}
            onChange={(e) => setField("internalNotes", e.target.value)}
            placeholder="Private notes about this offering."
            rows={2}
            disabled={busy}
            maxLength={2000}
          />
        </FormField>

        {/* Submit error */}
        {submitError && (
          <div
            role="alert"
            className="text-sm text-[#171717] bg-[#F2F4F7] border border-[#E4E6EB] border-l-4 border-l-[#B3261E] rounded-sm px-4 py-3"
          >
            {submitError}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-[#E4E6EB] flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={handleCancel}
          disabled={busy}
          className="w-full sm:w-auto"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={busy}
          className="w-full sm:w-auto bg-[#0866FF] hover:bg-blue-700 text-white"
        >
          {isSubmitting ? "Saving..." : isEdit ? "Save changes" : "Create offering"}
        </Button>
      </div>
    </form>
  );
}

// =============================================================================
// FORM FIELD WRAPPER
// =============================================================================

function FormField({
  label,
  htmlFor,
  error,
  required,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-[#171717]">
        {label}
        {required && (
          <span className="text-[#B3261E] ml-0.5" aria-hidden="true">*</span>
        )}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-[#65676B]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-[#B3261E]">
          {error}
        </p>
      )}
    </div>
  );
}