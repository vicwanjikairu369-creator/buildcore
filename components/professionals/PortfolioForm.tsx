"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Portfolio Form
//
// Reusable form for creating or editing a portfolio entry.
//   * Create mode: POST /api/professionals/portfolio
//   * Edit mode:   PATCH /api/professionals/portfolio/[id]
//
// Media upload is NOT included here. The Cloudinary upload pipeline does
// not yet exist (see File 174). Media will be managed post-creation on a
// dedicated detail/edit page once the upload workflow is available.
// =============================================================================

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  PortfolioEntry,
  PortfolioCategory,
  ContributionRole,
} from "@/features/professionals/portfolio-types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

// =============================================================================
// TYPES
// =============================================================================

export interface PortfolioFormProps {
  /**
   * Optional entry for edit mode. When omitted, the form operates in
   * create mode.
   */
  initialEntry?: PortfolioEntry;
  /**
   * Called after a successful save. The router is also refreshed so any
   * parent Server Component re-fetches. Parents may use this to close a
   * modal or navigate.
   */
  onSuccess?: (entry: PortfolioEntry) => void;
  /** Called when the user cancels. Falls back to router.back(). */
  onCancel?: () => void;
}

interface FormState {
  title: string;
  description: string;
  category: PortfolioCategory;
  status: "completed" | "in-progress" | "planned" | "on-hold";
  contributionRole: ContributionRole;
  responsibilities: string;
  skillsDemonstrated: string; // comma-separated for UX; split on submit
  toolsUsed: string;
  startDate: string;
  endDate: string;
  location: string;
  country: string;
  organisationName: string;
  visibility: "public" | "private" | "restricted";
}

interface FieldErrors {
  [key: string]: string;
}

const CATEGORY_OPTIONS: { value: PortfolioCategory; label: string }[] = [
  { value: "civil-engineering", label: "Civil Engineering" },
  { value: "structural-engineering", label: "Structural Engineering" },
  { value: "architecture", label: "Architecture" },
  { value: "quantity-surveying", label: "Quantity Surveying" },
  { value: "mechanical-engineering", label: "Mechanical Engineering" },
  { value: "electrical-engineering", label: "Electrical Engineering" },
  { value: "geotechnical-engineering", label: "Geotechnical Engineering" },
  { value: "project-management", label: "Project Management" },
  { value: "construction-management", label: "Construction Management" },
  { value: "land-surveying", label: "Land Surveying" },
  { value: "interior-design", label: "Interior Design" },
  { value: "urban-planning", label: "Urban Planning" },
  { value: "other", label: "Other" },
];

const ROLE_OPTIONS: { value: ContributionRole; label: string }[] = [
  { value: "owner", label: "Project Owner" },
  { value: "lead", label: "Lead Professional" },
  { value: "team-member", label: "Team Member" },
  { value: "consultant", label: "Consultant" },
  { value: "contractor", label: "Contractor" },
  { value: "specialist", label: "Specialist" },
  { value: "observer", label: "Observer" },
];

const STATUS_OPTIONS: { value: FormState["status"]; label: string }[] = [
  { value: "completed", label: "Completed" },
  { value: "in-progress", label: "In Progress" },
  { value: "planned", label: "Planned" },
  { value: "on-hold", label: "On Hold" },
];

const VISIBILITY_OPTIONS: { value: FormState["visibility"]; label: string }[] = [
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
  { value: "restricted", label: "Restricted" },
];

// =============================================================================
// INITIAL STATE
// =============================================================================

function buildInitialState(entry?: PortfolioEntry): FormState {
  if (!entry) {
    return {
      title: "",
      description: "",
      category: "civil-engineering",
      status: "completed",
      contributionRole: "team-member",
      responsibilities: "",
      skillsDemonstrated: "",
      toolsUsed: "",
      startDate: "",
      endDate: "",
      location: "",
      country: "",
      organisationName: "",
      visibility: "public",
    };
  }
  return {
    title: entry.title,
    description: entry.description,
    category: entry.category,
    status: entry.status,
    contributionRole: entry.contributionRole,
    responsibilities: entry.responsibilities ?? "",
    skillsDemonstrated: entry.skillsDemonstrated.join(", "),
    toolsUsed: (entry.toolsUsed ?? []).join(", "),
    startDate: entry.startDate ?? "",
    endDate: entry.endDate ?? "",
    location: entry.location ?? "",
    country: entry.country ?? "",
    organisationName: entry.associatedOrganisation?.name ?? "",
    visibility: entry.visibility,
  };
}

// =============================================================================
// CLIENT-SIDE PRE-VALIDATION
// =============================================================================
// Mirrors the *user-visible* rules from portfolio-validation.ts.
// Server validation remains the source of truth.

function preValidate(state: FormState): FieldErrors {
  const errors: FieldErrors = {};

  if (state.title.trim().length < 2) {
    errors.title = "Title must be at least 2 characters.";
  } else if (state.title.trim().length > 200) {
    errors.title = "Title must be at most 200 characters.";
  }

  if (state.description.trim().length < 10) {
    errors.description = "Description must be at least 10 characters.";
  } else if (state.description.trim().length > 5000) {
    errors.description = "Description must be at most 5000 characters.";
  }

  if (state.startDate && state.endDate && state.endDate < state.startDate) {
    errors.endDate = "End date must be on or after the start date.";
  }

  if (state.country && state.country.length !== 2) {
    errors.country = "Country must be a 2-letter ISO code (e.g., KE, GB).";
  }

  return errors;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function PortfolioForm({ initialEntry, onSuccess, onCancel }: PortfolioFormProps) {
  const router = useRouter();
  const [state, setState] = useState<FormState>(() => buildInitialState(initialEntry));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEdit = Boolean(initialEntry);

  // Keep state in sync if the parent provides a new entry (e.g., after refetch).
  useEffect(() => {
    setState(buildInitialState(initialEntry));
  }, [initialEntry]);

  // ---------------------------------------------------------------------------
  // Change handler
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

    // Client pre-validation
    const errors = preValidate(state);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    // Build the payload using the existing CreatePortfolioEntryInput shape.
    // We intentionally do NOT include media — media is managed separately.
    const payload = {
      title: state.title.trim(),
      description: state.description.trim(),
      category: state.category,
      status: state.status,
      contributionRole: state.contributionRole,
      responsibilities: state.responsibilities.trim() || undefined,
      skillsDemonstrated: state.skillsDemonstrated
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0),
      toolsUsed:
        state.toolsUsed.trim().length > 0
          ? state.toolsUsed
              .split(",")
              .map((s) => s.trim())
              .filter((s) => s.length > 0)
          : undefined,
      startDate: state.startDate || undefined,
      endDate: state.endDate || undefined,
      location: state.location.trim() || undefined,
      country: state.country.trim().toUpperCase() || undefined,
      associatedOrganisation:
        state.organisationName.trim().length > 0
          ? { name: state.organisationName.trim() }
          : undefined,
      visibility: state.visibility,
    };

    setIsSubmitting(true);

    try {
      const url = isEdit
        ? `/api/professionals/portfolio/${initialEntry!.id}`
        : `/api/professionals/portfolio`;
      const method = isEdit ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await response.json();

      if (!response.ok || !body.ok) {
        // Server-returned validation issues
        if (body?.error?.issues && Array.isArray(body.error.issues)) {
          const serverErrors: FieldErrors = {};
          for (const issue of body.error.issues) {
            serverErrors[issue.path] = issue.message;
          }
          setFieldErrors(serverErrors);
        }
        setSubmitError(
          body?.error?.message ?? "Could not save portfolio entry. Please try again."
        );
        return;
      }

      // Success
      const saved: PortfolioEntry = body.data;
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

  // ---------------------------------------------------------------------------
  // Cancel
  // ---------------------------------------------------------------------------
  function handleCancel() {
    if (onCancel) {
      onCancel();
    } else {
      router.back();
    }
  }

  const busy = isSubmitting || isPending;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="w-full max-w-3xl mx-auto bg-[#FFFFFF] border border-[#E4E6EB] rounded-md"
      aria-labelledby="portfolio-form-heading"
    >
      <div className="px-6 py-5 border-b border-[#E4E6EB]">
        <h1
          id="portfolio-form-heading"
          className="text-lg font-semibold text-[#171717]"
        >
          {isEdit ? "Edit portfolio entry" : "Add portfolio entry"}
        </h1>
        <p className="text-sm text-[#65676B] mt-1">
          Showcase a genuine project you contributed to. Media can be added after saving.
        </p>
      </div>

      <div className="px-6 py-6 space-y-6">
        {/* Title */}
        <FormField label="Project title" htmlFor="pf-title" error={fieldErrors.title} required>
          <Input
            id="pf-title"
            type="text"
            value={state.title}
            onChange={(e) => setField("title", e.target.value)}
            placeholder="e.g., Nairobi Ring Road Expansion"
            disabled={busy}
            required
            maxLength={200}
          />
        </FormField>

        {/* Description */}
        <FormField label="Description" htmlFor="pf-description" error={fieldErrors.description} required>
          <Textarea
            id="pf-description"
            value={state.description}
            onChange={(e) => setField("description", e.target.value)}
            placeholder="Describe the project, your contribution, and the outcome."
            rows={5}
            disabled={busy}
            required
            maxLength={5000}
          />
          <p className="text-xs text-[#65676B] mt-1">
            {state.description.length}/5000 characters
          </p>
        </FormField>

        {/* Category + Contribution Role */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Category" htmlFor="pf-category" required>
            <select
              id="pf-category"
              value={state.category}
              onChange={(e) => setField("category", e.target.value as PortfolioCategory)}
              disabled={busy}
              className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
              required
            >
              {CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Your contribution" htmlFor="pf-role" required>
            <select
              id="pf-role"
              value={state.contributionRole}
              onChange={(e) => setField("contributionRole", e.target.value as ContributionRole)}
              disabled={busy}
              className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
              required
            >
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Status + Visibility */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Project status" htmlFor="pf-status" required>
            <select
              id="pf-status"
              value={state.status}
              onChange={(e) => setField("status", e.target.value as FormState["status"])}
              disabled={busy}
              className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
              required
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Visibility" htmlFor="pf-visibility" required>
            <select
              id="pf-visibility"
              value={state.visibility}
              onChange={(e) => setField("visibility", e.target.value as FormState["visibility"])}
              disabled={busy}
              className="h-10 w-full px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
              required
            >
              {VISIBILITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Start date" htmlFor="pf-start">
            <Input
              id="pf-start"
              type="date"
              value={state.startDate}
              onChange={(e) => setField("startDate", e.target.value)}
              disabled={busy}
            />
          </FormField>

          <FormField label="End date" htmlFor="pf-end" error={fieldErrors.endDate}>
            <Input
              id="pf-end"
              type="date"
              value={state.endDate}
              onChange={(e) => setField("endDate", e.target.value)}
              disabled={busy}
            />
          </FormField>
        </div>

        {/* Location + Country */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Location" htmlFor="pf-location">
            <Input
              id="pf-location"
              type="text"
              value={state.location}
              onChange={(e) => setField("location", e.target.value)}
              placeholder="e.g., Nairobi"
              disabled={busy}
              maxLength={150}
            />
          </FormField>

          <FormField label="Country" htmlFor="pf-country" error={fieldErrors.country}>
            <Input
              id="pf-country"
              type="text"
              value={state.country}
              onChange={(e) => setField("country", e.target.value.toUpperCase())}
              placeholder="e.g., KE"
              maxLength={2}
              disabled={busy}
            />
          </FormField>
        </div>

        {/* Organisation */}
        <FormField label="Associated organisation" htmlFor="pf-org">
          <Input
            id="pf-org"
            type="text"
            value={state.organisationName}
            onChange={(e) => setField("organisationName", e.target.value)}
            placeholder="Company or firm name (optional)"
            disabled={busy}
            maxLength={200}
          />
        </FormField>

        {/* Skills */}
        <FormField label="Skills demonstrated" htmlFor="pf-skills">
          <Input
            id="pf-skills"
            type="text"
            value={state.skillsDemonstrated}
            onChange={(e) => setField("skillsDemonstrated", e.target.value)}
            placeholder="e.g., Structural analysis, AutoCAD, Project planning"
            disabled={busy}
          />
          <p className="text-xs text-[#65676B] mt-1">
            Separate multiple skills with commas. Maximum 30.
          </p>
        </FormField>

        {/* Tools */}
        <FormField label="Tools used" htmlFor="pf-tools">
          <Input
            id="pf-tools"
            type="text"
            value={state.toolsUsed}
            onChange={(e) => setField("toolsUsed", e.target.value)}
            placeholder="e.g., Revit, ETABS, Primavera P6"
            disabled={busy}
          />
          <p className="text-xs text-[#65676B] mt-1">
            Separate multiple tools with commas. Optional.
          </p>
        </FormField>

        {/* Responsibilities */}
        <FormField label="Responsibilities" htmlFor="pf-resp">
          <Textarea
            id="pf-resp"
            value={state.responsibilities}
            onChange={(e) => setField("responsibilities", e.target.value)}
            placeholder="Describe your specific responsibilities on this project (optional)."
            rows={3}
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

        {/* Media notice */}
        <div className="text-xs text-[#65676B] bg-[#F2F4F7] rounded-sm px-4 py-3">
          Media (photos, drawings, videos) can be added on the entry detail page
          after saving. Upload support is being finalised.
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
          {isSubmitting ? "Saving..." : isEdit ? "Save changes" : "Create entry"}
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
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-[#171717]">
        {label}
        {required && <span className="text-[#B3261E] ml-0.5" aria-hidden="true">*</span>}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-[#B3261E] mt-1">
          {error}
        </p>
      )}
    </div>
  );
}