"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Customer Service Enquiry Form
//
// Reusable form for submitting an enquiry about a specific service offering.
//   * Create only. Enquiries are edited via a separate flow (not this form).
//   * POSTs to /api/professionals/service-enquiries (File 206).
//
// The offeringId is supplied by the parent (from the offering detail page or
// a card's "Enquire" action). The form NEVER accepts a professionalUserId —
// the service derives the professional from the offering.
//
// Client validation mirrors only user-visible rules from File 204. The
// server (via File 204) remains the source of truth.
// =============================================================================

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { EnquiryCustomerView } from "@/features/professionals/service-enquiry-types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

// =============================================================================
// PROPS
// =============================================================================

export interface ServiceEnquiryFormProps {
  /** The service offering being enquired about. Required. */
  offeringId: string;
  /** Optional human-readable offering title for the header. */
  offeringTitle?: string;
  /** Optional professional display name for contextual copy. */
  professionalDisplayName?: string;
  /**
   * Called after a successful submission. The parent may close a modal,
   * navigate, or refresh. The created enquiry is passed in.
   */
  onSuccess?: (enquiry: EnquiryCustomerView) => void;
  /** Called when the user cancels. Falls back to router.back(). */
  onCancel?: () => void;
}

// =============================================================================
// FORM STATE
// =============================================================================

type PreferredContact = "in-app" | "email" | "phone";

interface FormState {
  subject: string;
  description: string;
  projectDetails: string;
  country: string;
  regions: string; // comma-separated
  preferredContact: PreferredContact | "";
}

interface FieldErrors {
  [key: string]: string;
}

function buildInitialState(): FormState {
  return {
    subject: "",
    description: "",
    projectDetails: "",
    country: "",
    regions: "",
    preferredContact: "",
  };
}

// -----------------------------------------------------------------------------
// CLIENT PRE-VALIDATION
// -----------------------------------------------------------------------------
// Mirrors File 204's rules for UX speed. The server re-validates everything.

function preValidate(state: FormState): FieldErrors {
  const errors: FieldErrors = {};

  if (state.subject.trim().length < 3) {
    errors.subject = "Subject must be at least 3 characters.";
  } else if (state.subject.trim().length > 200) {
    errors.subject = "Subject must be at most 200 characters.";
  }

  if (state.description.trim().length < 20) {
    errors.description = "Please describe your needs in at least 20 characters.";
  } else if (state.description.trim().length > 5000) {
    errors.description = "Description must be at most 5000 characters.";
  }

  if (state.projectDetails.trim().length > 3000) {
    errors.projectDetails = "Project details must be at most 3000 characters.";
  }

  if (state.country && state.country.length !== 2) {
    errors.country = "Country must be a 2-letter ISO code (e.g., KE, GB).";
  }

  return errors;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function ServiceEnquiryForm({
  offeringId,
  offeringTitle,
  professionalDisplayName,
  onSuccess,
  onCancel,
}: ServiceEnquiryFormProps) {
  const router = useRouter();
  const [state, setState] = useState<FormState>(() => buildInitialState());
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdEnquiry, setCreatedEnquiry] = useState<EnquiryCustomerView | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    // Build payload matching CreateServiceEnquiryInput.
    // NOTE: We never include customerUserId or professionalUserId — the
    // service derives those from the session and offering respectively.
    const projectLocation = state.country
      ? {
          country: state.country.toUpperCase(),
          ...(state.regions.trim()
            ? {
                regions: state.regions
                  .split(",")
                  .map((r) => r.trim())
                  .filter((r) => r.length > 0),
              }
            : {}),
        }
      : undefined;

    const payload = {
      offeringId,
      subject: state.subject.trim(),
      description: state.description.trim(),
      ...(projectLocation ? { projectLocation } : {}),
      ...(state.preferredContact
        ? { preferredContact: state.preferredContact }
        : {}),
      ...(state.projectDetails.trim()
        ? { projectDetails: state.projectDetails.trim() }
        : {}),
    };

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/professionals/service-enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        if (
          response.status === 401 ||
          body?.error?.code === "unauthenticated"
        ) {
          const next = `${window.location.pathname}${window.location.search}`;
          router.push(`/login?next=${encodeURIComponent(next)}`);
          return;
        }
        // Server-returned validation issues
        if (body?.error?.issues && Array.isArray(body.error.issues)) {
          const serverErrors: FieldErrors = {};
          for (const issue of body.error.issues) {
            const path = issue.path as string;
            if (path.startsWith("projectLocation.")) {
              serverErrors.country = issue.message;
            } else if (path === "projectDetails") {
              serverErrors.projectDetails = issue.message;
            } else if (path === "preferredContact") {
              serverErrors.preferredContact = issue.message;
            } else if (path === "subject" || path === "description") {
              serverErrors[path] = issue.message;
            } else {
              serverErrors[path] = issue.message;
            }
          }
          setFieldErrors(serverErrors);
        }
        setSubmitError(
          body?.error?.message ?? "Could not send enquiry. Please try again."
        );
        return;
      }

      // Success — store the created enquiry and (optionally) call onSuccess
      const enquiry: EnquiryCustomerView = body.data;
      setCreatedEnquiry(enquiry);
      startTransition(() => router.refresh());
      onSuccess?.(enquiry);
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
  // SUCCESS STATE
  // ===========================================================================
  if (createdEnquiry) {
    return (
      <div className="w-full max-w-2xl mx-auto bg-[#FFFFFF] border border-[#E4E6EB] rounded-md p-8 text-center">
        <div className="mb-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#E8F6EF] text-[#16A36A] mb-3">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-[#171717]">Enquiry sent</h2>
        </div>
        <p className="text-sm text-[#65676B] mb-6 max-w-md mx-auto">
          {professionalDisplayName
            ? `Your enquiry was submitted to ${professionalDisplayName}. You can track replies from your enquiries dashboard.`
            : "Your enquiry was submitted. You can track replies from your enquiries dashboard."}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            variant="outline"
            onClick={handleCancel}
            className="w-full sm:w-auto"
          >
            Close
          </Button>
          <Button
            onClick={() => router.push("/dashboard#customer-enquiries")}
            className="w-full sm:w-auto bg-[#0866FF] hover:bg-blue-700 text-white"
          >
            View my enquiries
          </Button>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // FORM STATE
  // ===========================================================================
  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="w-full max-w-2xl mx-auto bg-[#FFFFFF] border border-[#E4E6EB] rounded-md"
      aria-labelledby="service-enquiry-form-heading"
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-[#E4E6EB]">
        <h1
          id="service-enquiry-form-heading"
          className="text-lg font-semibold text-[#171717]"
        >
          Send an enquiry
        </h1>
        <p className="text-sm text-[#65676B] mt-1">
          {offeringTitle ? (
            <>
              About: <span className="font-medium text-[#171717]">{offeringTitle}</span>
              {professionalDisplayName && ` — by ${professionalDisplayName}`}
            </>
          ) : (
            "Describe what you need and the professional will respond."
          )}
        </p>
      </div>

      <div className="px-6 py-6 space-y-6">
        {/* Subject */}
        <FormField
          label="Subject"
          htmlFor="enq-subject"
          error={fieldErrors.subject}
          required
          hint="A short summary of what you need."
        >
          <Input
            id="enq-subject"
            type="text"
            value={state.subject}
            onChange={(e) => setField("subject", e.target.value)}
            placeholder="e.g., Structural design consultation for 3-storey home"
            disabled={busy}
            required
            maxLength={200}
          />
        </FormField>

        {/* Description */}
        <FormField
          label="Description"
          htmlFor="enq-description"
          error={fieldErrors.description}
          required
          hint="Describe the project, scope, and any constraints."
        >
          <Textarea
            id="enq-description"
            value={state.description}
            onChange={(e) => setField("description", e.target.value)}
            placeholder="I'm planning to build a 3-storey home in Nairobi. I need structural design services including foundation analysis and stamped drawings for approval."
            rows={6}
            disabled={busy}
            required
            maxLength={5000}
          />
          <p className="text-xs text-[#65676B] mt-1">
            {state.description.length}/5000 characters
          </p>
        </FormField>

        {/* Project details */}
        <FormField
          label="Additional project details"
          htmlFor="enq-details"
          error={fieldErrors.projectDetails}
          hint="Optional. Timeline, budget range, or any other relevant information."
        >
          <Textarea
            id="enq-details"
            value={state.projectDetails}
            onChange={(e) => setField("projectDetails", e.target.value)}
            placeholder="Budget around 500,000 KES. Timeline: 3 months. Site survey already completed."
            rows={3}
            disabled={busy}
            maxLength={3000}
          />
        </FormField>

        {/* Project location */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label="Country"
            htmlFor="enq-country"
            error={fieldErrors.country}
            hint="Optional. 2-letter ISO code."
          >
            <Input
              id="enq-country"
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
            htmlFor="enq-regions"
            hint="Optional. Comma-separated."
          >
            <Input
              id="enq-regions"
              type="text"
              value={state.regions}
              onChange={(e) => setField("regions", e.target.value)}
              placeholder="Nairobi"
              disabled={busy}
            />
          </FormField>
        </div>

        {/* Preferred contact */}
        <FormField
          label="Preferred contact method"
          htmlFor="enq-contact"
          error={fieldErrors.preferredContact}
          hint="How would you like the professional to reply?"
        >
          <select
            id="enq-contact"
            value={state.preferredContact}
            onChange={(e) =>
              setField("preferredContact", e.target.value as PreferredContact | "")
            }
            disabled={busy}
            className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
          >
            <option value="">No preference</option>
            <option value="in-app">In-app messaging</option>
            <option value="email">Email</option>
            <option value="phone">Phone</option>
          </select>
        </FormField>

        {/* Privacy notice */}
        <div className="text-xs text-[#65676B] bg-[#F2F4F7] rounded-sm px-4 py-3">
          Your contact details are shared with the professional only if you
          continue the conversation through BuildCore messaging. They are never
          exposed publicly.
        </div>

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
          {isSubmitting ? "Sending..." : "Send enquiry"}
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