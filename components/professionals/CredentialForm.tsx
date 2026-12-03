"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credential Form
//
// Reusable form for submitting or editing a professional credential.
//   * Create mode: POST /api/professionals/credentials
//   * Edit mode:   PATCH /api/professionals/credentials/[credentialId]
//
// Evidence upload is NOT included — the Cloudinary upload pipeline does
// not yet exist (see File 185's report). Evidence will be managed on the
// credential detail page once the upload workflow is available.
//
// IMPORTANT: Editing a credential resets its verification status to
// "unverified" server-side. This form surfaces that fact explicitly so
// professionals do not accidentally lose a verified badge.
// =============================================================================

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  CredentialCategory,
  CredentialPrivate,
  CredentialVerificationStatus,
} from "@/features/professionals/credential-types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

// =============================================================================
// PROPS
// =============================================================================

export interface CredentialFormProps {
  /**
   * Optional credential for edit mode. When omitted, the form is in
   * create mode.
   */
  initialCredential?: CredentialPrivate;
  /** Called after a successful save. Parent can refresh or navigate. */
  onSuccess?: (credential: CredentialPrivate) => void;
  /** Called on cancel. Falls back to router.back(). */
  onCancel?: () => void;
}

// =============================================================================
// FORM STATE
// =============================================================================

interface FormState {
  category: CredentialCategory;
  name: string;
  issuerName: string;
  issuerCountry: string;
  registrationNumber: string;
  issueDate: string;
  expiryDate: string;
  /** Legacy field — used only when pre-populating from existing data */
  description?: string;
}

interface FieldErrors {
  [key: string]: string;
}

const CATEGORY_OPTIONS: { value: CredentialCategory; label: string }[] = [
  { value: "academic-qualification", label: "Academic Qualification" },
  { value: "professional-licence", label: "Professional Licence" },
  { value: "certification", label: "Certification" },
  { value: "professional-membership", label: "Professional Membership" },
  { value: "specialist-training", label: "Specialist Training" },
  { value: "other", label: "Other" },
];

// -----------------------------------------------------------------------------
// INITIAL STATE
// -----------------------------------------------------------------------------

function buildInitialState(c?: CredentialPrivate): FormState {
  if (!c) {
    return {
      category: "academic-qualification",
      name: "",
      issuerName: "",
      issuerCountry: "",
      registrationNumber: "",
      issueDate: "",
      expiryDate: "",
    };
  }
  return {
    category: c.category,
    name: c.name,
    issuerName: c.issuer.name,
    issuerCountry: c.issuer.country ?? "",
    registrationNumber: c.registrationNumber ?? "",
    issueDate: c.dates.issueDate ?? "",
    expiryDate: c.dates.expiryDate ?? "",
  };
}

// -----------------------------------------------------------------------------
// CLIENT PRE-VALIDATION
// -----------------------------------------------------------------------------
// Mirrors user-visible rules from credential-validation.ts (File 183).
// Server validation remains the source of truth.

function preValidate(state: FormState): FieldErrors {
  const errors: FieldErrors = {};

  if (state.name.trim().length < 2) {
    errors.name = "Credential name must be at least 2 characters.";
  } else if (state.name.trim().length > 200) {
    errors.name = "Credential name must be at most 200 characters.";
  }

  if (state.issuerName.trim().length < 2) {
    errors.issuerName = "Issuer name must be at least 2 characters.";
  } else if (state.issuerName.trim().length > 200) {
    errors.issuerName = "Issuer name must be at most 200 characters.";
  }

  if (state.issuerCountry && state.issuerCountry.length !== 2) {
    errors.issuerCountry = "Country must be a 2-letter ISO code (e.g., KE, GB).";
  }

  // At least one of issue/expiry must be provided (File 183's rule).
  if (!state.issueDate && !state.expiryDate) {
    errors.issueDate = "At least one of issue date or expiry date is required.";
  }

  if (state.issueDate && state.expiryDate && state.expiryDate < state.issueDate) {
    errors.expiryDate = "Expiry date must be on or after the issue date.";
  }

  if (state.registrationNumber && state.registrationNumber.length > 100) {
    errors.registrationNumber = "Registration number must be at most 100 characters.";
  }

  return errors;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function CredentialForm({ initialCredential, onSuccess, onCancel }: CredentialFormProps) {
  const router = useRouter();
  const [state, setState] = useState<FormState>(() => buildInitialState(initialCredential));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEdit = Boolean(initialCredential);
  const currentStatus: CredentialVerificationStatus | undefined = initialCredential?.verificationStatus;

  // Keep state in sync if parent supplies a new initial credential.
  useEffect(() => {
    setState(buildInitialState(initialCredential));
  }, [initialCredential]);

  // ---------------------------------------------------------------------------
  // Field change handler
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

    // Build payload matching CredentialSubmissionInput.
    // NOTE: `evidenceIds` is intentionally omitted — no upload pipeline yet.
    const payload = {
      category: state.category,
      name: state.name.trim(),
      issuer: {
        name: state.issuerName.trim(),
        country: state.issuerCountry.trim().toUpperCase() || undefined,
      },
      registrationNumber: state.registrationNumber.trim() || undefined,
      dates: {
        issueDate: state.issueDate || undefined,
        expiryDate: state.expiryDate || undefined,
      },
    };

    setIsSubmitting(true);

    try {
      const url = isEdit
        ? `/api/professionals/credentials/${initialCredential!.id}`
        : `/api/professionals/credentials`;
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
            // Map server paths to our form field names
            const path = issue.path as string;
            if (path === "issuer.name") serverErrors.issuerName = issue.message;
            else if (path === "issuer.country") serverErrors.issuerCountry = issue.message;
            else if (path === "dates.issueDate") serverErrors.issueDate = issue.message;
            else if (path === "dates.expiryDate") serverErrors.expiryDate = issue.message;
            else if (path === "registrationNumber") serverErrors.registrationNumber = issue.message;
            else if (path === "name") serverErrors.name = issue.message;
            else if (path === "category") serverErrors.category = issue.message;
            else serverErrors[path] = issue.message;
          }
          setFieldErrors(serverErrors);
        }
        setSubmitError(
          body?.error?.message ?? "Could not save credential. Please try again."
        );
        return;
      }

      const saved: CredentialPrivate = body.data;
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

  // Warn the user if editing a credential will reset its verification
  const willResetVerification =
    isEdit && (currentStatus === "verified" || currentStatus === "under_review");

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="w-full max-w-3xl mx-auto bg-[#FFFFFF] border border-[#E4E6EB] rounded-md"
      aria-labelledby="credential-form-heading"
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-[#E4E6EB]">
        <h1
          id="credential-form-heading"
          className="text-lg font-semibold text-[#171717]"
        >
          {isEdit ? "Edit credential" : "Add credential"}
        </h1>
        <p className="text-sm text-[#65676B] mt-1">
          {isEdit
            ? "Update your credential details. Changes require re-verification."
            : "Submit a credential for verification. Submitted credentials enter a review queue and are not shown publicly until verified."}
        </p>
      </div>

      <div className="px-6 py-6 space-y-6">
        {/* Verification reset warning */}
        {willResetVerification && (
          <div
            role="status"
            className="text-sm text-[#171717] bg-[#F2F4F7] border border-[#E4E6EB] border-l-4 border-l-[#E6A23C] rounded-sm px-4 py-3"
          >
            Saving changes will reset this credential&apos;s verification status to
            &quot;unverified&quot;. It will need to be reviewed again before the verified
            badge reappears on your profile.
          </div>
        )}

        {/* Credential name */}
        <FormField
          label="Credential name"
          htmlFor="cf-name"
          error={fieldErrors.name}
          required
          hint="The exact title as it appears on the certificate or licence."
        >
          <Input
            id="cf-name"
            type="text"
            value={state.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="e.g., BSc Civil Engineering"
            disabled={busy}
            required
            maxLength={200}
          />
        </FormField>

        {/* Category */}
        <FormField label="Category" htmlFor="cf-category" error={fieldErrors.category} required>
          <select
            id="cf-category"
            value={state.category}
            onChange={(e) => setField("category", e.target.value as CredentialCategory)}
            disabled={busy}
            className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
            required
          >
            {CATEGORY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </FormField>

        {/* Issuer */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <FormField
              label="Issuing organisation"
              htmlFor="cf-issuer"
              error={fieldErrors.issuerName}
              required
              hint="e.g., Engineers Board of Kenya, University of Nairobi"
            >
              <Input
                id="cf-issuer"
                type="text"
                value={state.issuerName}
                onChange={(e) => setField("issuerName", e.target.value)}
                placeholder="Issuer name"
                disabled={busy}
                required
                maxLength={200}
              />
            </FormField>
          </div>
          <FormField
            label="Country"
            htmlFor="cf-country"
            error={fieldErrors.issuerCountry}
            hint="2-letter code (e.g., KE)"
          >
            <Input
              id="cf-country"
              type="text"
              value={state.issuerCountry}
              onChange={(e) => setField("issuerCountry", e.target.value.toUpperCase())}
              placeholder="KE"
              maxLength={2}
              disabled={busy}
            />
          </FormField>
        </div>

        {/* Registration number */}
        <FormField
          label="Registration / licence number"
          htmlFor="cf-regnum"
          error={fieldErrors.registrationNumber}
          hint="Optional. The reference number printed on your credential."
        >
          <Input
            id="cf-regnum"
            type="text"
            value={state.registrationNumber}
            onChange={(e) => setField("registrationNumber", e.target.value)}
            placeholder="e.g., EBK/12345"
            disabled={busy}
            maxLength={100}
          />
        </FormField>

        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label="Issue date"
            htmlFor="cf-issue"
            error={fieldErrors.issueDate}
            hint="At least one date is required."
          >
            <Input
              id="cf-issue"
              type="date"
              value={state.issueDate}
              onChange={(e) => setField("issueDate", e.target.value)}
              disabled={busy}
            />
          </FormField>

          <FormField
            label="Expiry date"
            htmlFor="cf-expiry"
            error={fieldErrors.expiryDate}
            hint="Leave blank if the credential does not expire."
          >
            <Input
              id="cf-expiry"
              type="date"
              value={state.expiryDate}
              onChange={(e) => setField("expiryDate", e.target.value)}
              disabled={busy}
            />
          </FormField>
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

        {/* Evidence notice */}
        <div className="text-xs text-[#65676B] bg-[#F2F4F7] rounded-sm px-4 py-3">
          <strong className="font-medium text-[#171717]">Evidence attachment:</strong>{" "}
          Supporting documents can be added on the credential detail page after
          saving. Secure evidence upload is being finalised.
        </div>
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
          {isSubmitting
            ? "Saving..."
            : isEdit
            ? "Save changes"
            : "Submit for review"}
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