"use client";

import * as React from "react";
import type { UserProfile, ProfileVisibility } from "@/lib/profiles/profile-types";
import { localeNames, locales } from "@/lib/i18n/locales";

// =============================================================================
// BUILDCORE SOLUTIONS — Profile Form
//
// Reusable profile editing form. Extracted from the inline form in
// app/(dashboard)/settings/profile/page.tsx (File 142).
//
// Architecture:
//   * Client Component (form state, save/cancel/error UI).
//   * Receives the current profile via `profile` prop.
//   * Calls PATCH /api/profile on submit.
//   * Calls `onSaved(updatedProfile)` on success so the parent can
//     refresh its own state (preview, completion card, etc.).
//   * Does NOT include visibility controls — that's a separate concern
//     handled by ProfileVisibilitySettings (File 141).
//   * Does NOT include avatar uploader — avatarUrl is a text input for
//     now (matches File 142 behavior). AvatarUploader (File 135) will be
//     integrated in a future task.
//
// Security:
//   * All PATCH requests go through the authenticated session.
//   * API re-validates with Zod server-side — client validation is UX.
//   * No service-role usage.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

// ---- Types ----

/** The editable subset of UserProfile — everything except id, createdAt,
 *  updatedAt, onboardingCompleted, and profileVisibility (which has its own
 *  component). */
export type ProfileFormValues = Pick<
  UserProfile,
  | "displayName"
  | "firstName"
  | "lastName"
  | "username"
  | "avatarUrl"
  | "bio"
  | "country"
  | "city"
  | "phoneNumber"
  | "preferredLanguage"
  | "timezone"
>;

export interface ProfileFormProps {
  /** The current saved profile. Used to initialize the form state. */
  profile: UserProfile;
  /**
   * Called after a successful PATCH. Receives the fresh profile from the
   * server. Parent should update its own state with this.
   */
  onSaved: (updatedProfile: UserProfile) => void;
  /**
   * Optional: called when the user clicks Cancel. If not provided, Cancel
   * reverts to the initial `profile` values.
   */
  onCancel?: () => void;
  /** Optional className for the form wrapper. */
  className?: string;
}

interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string; fieldErrors?: Record<string, string[]> };
}

type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "error"; message: string; fieldErrors: Record<string, string[]> }
  | { kind: "saved" };

// ---- Helpers ----

function initialFormValues(profile: UserProfile): ProfileFormValues {
  return {
    displayName: profile.displayName,
    firstName: profile.firstName,
    lastName: profile.lastName,
    username: profile.username,
    avatarUrl: profile.avatarUrl,
    bio: profile.bio,
    country: profile.country,
    city: profile.city,
    phoneNumber: profile.phoneNumber,
    preferredLanguage: profile.preferredLanguage,
    timezone: profile.timezone,
  };
}

function isDirty(
  current: ProfileFormValues,
  initial: ProfileFormValues
): boolean {
  return (Object.keys(initial) as Array<keyof ProfileFormValues>).some(
    (k) => current[k] !== initial[k]
  );
}

// ---- Main component ----

export function ProfileForm({
  profile,
  onSaved,
  onCancel,
  className = "",
}: ProfileFormProps) {
  const initialRef = React.useRef<ProfileFormValues>(
    initialFormValues(profile)
  );
  const [values, setValues] = React.useState<ProfileFormValues>(
    initialFormValues(profile)
  );
  const [save, setSave] = React.useState<SaveState>({ kind: "idle" });

  const busy = save.kind === "saving";
  const dirty = isDirty(values, initialRef.current);

  const update = <K extends keyof ProfileFormValues>(
    key: K,
    value: ProfileFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (save.kind === "saved" || save.kind === "error") {
      setSave({ kind: "idle" });
    }
  };

  const handleCancel = () => {
    if (busy) return;
    setValues(initialRef.current);
    setSave({ kind: "idle" });
    onCancel?.();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setSave({ kind: "saving" });

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(values),
      });

      if (res.status === 401) {
        setSave({
          kind: "error",
          message: "Your session has expired. Please log in again.",
          fieldErrors: {},
        });
        return;
      }

      const json = (await res.json()) as ApiResponse<UserProfile>;

      if (!json.ok || !json.data) {
        setSave({
          kind: "error",
          message: json.error?.message ?? "Could not save your changes.",
          fieldErrors: json.error?.fieldErrors ?? {},
        });
        return;
      }

      // Success — update local state to match server.
      const fresh = json.data;
      initialRef.current = initialFormValues(fresh);
      setValues(initialFormValues(fresh));
      setSave({ kind: "saved" });
      onSaved(fresh);

      // Auto-clear the success banner.
      setTimeout(() => {
        setSave((s) => (s.kind === "saved" ? { kind: "idle" } : s));
      }, 2500);
    } catch {
      setSave({
        kind: "error",
        message: "Could not reach the server. Check your connection.",
        fieldErrors: {},
      });
    }
  };

  const fieldError = (name: keyof ProfileFormValues) =>
    save.kind === "error" ? save.fieldErrors[name]?.[0] : undefined;

  return (
    <form onSubmit={handleSubmit} noValidate className={className}>
      {/* ---- Identity ---- */}
      <Section title="Identity">
        <Field
          id="displayName"
          label="Display name"
          value={values.displayName}
          onChange={(v) => update("displayName", v)}
          error={fieldError("displayName")}
          disabled={busy}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="firstName"
            label="First name"
            value={values.firstName ?? ""}
            onChange={(v) => update("firstName", v || null)}
            error={fieldError("firstName")}
            disabled={busy}
          />
          <Field
            id="lastName"
            label="Last name"
            value={values.lastName ?? ""}
            onChange={(v) => update("lastName", v || null)}
            error={fieldError("lastName")}
            disabled={busy}
          />
        </div>
        <Field
          id="username"
          label="Username"
          value={values.username ?? ""}
          onChange={(v) => update("username", v || null)}
          hint="Letters, numbers, and underscores. 3–30 characters."
          error={fieldError("username")}
          disabled={busy}
        />
        <Field
          id="avatarUrl"
          label="Avatar URL"
          value={values.avatarUrl ?? ""}
          onChange={(v) => update("avatarUrl", v || null)}
          hint="A public image URL."
          error={fieldError("avatarUrl")}
          disabled={busy}
        />
      </Section>

      {/* ---- About ---- */}
      <Section title="About">
        <div>
          <label
            htmlFor="bio"
            className="block text-[13px] font-medium text-black"
          >
            Bio
          </label>
          <textarea
            id="bio"
            value={values.bio ?? ""}
            onChange={(e) => update("bio", e.target.value || null)}
            disabled={busy}
            rows={4}
            maxLength={500}
            aria-invalid={fieldError("bio") ? "true" : undefined}
            aria-describedby={fieldError("bio") ? "bio-desc" : undefined}
            className="mt-1.5 w-full resize-none rounded-[4px] border border-[#C9CDD3] bg-white px-3 py-2 text-[14px] text-black transition-colors duration-150 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none"
          />
          {fieldError("bio") ? (
            <p id="bio-desc" className="mt-1 text-[12px] text-black" role="alert">
              {fieldError("bio")}
            </p>
          ) : (
            <p className="mt-1 text-[12px] text-grey-medium">
              {(values.bio?.length ?? 0)} / 500 characters
            </p>
          )}
        </div>
      </Section>

      {/* ---- Contact ---- */}
      <Section title="Contact">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="country"
            label="Country"
            value={values.country ?? ""}
            onChange={(v) => update("country", v || null)}
            error={fieldError("country")}
            disabled={busy}
          />
          <Field
            id="city"
            label="City"
            value={values.city ?? ""}
            onChange={(v) => update("city", v || null)}
            error={fieldError("city")}
            disabled={busy}
          />
        </div>
        <Field
          id="phoneNumber"
          label="Phone number"
          value={values.phoneNumber ?? ""}
          onChange={(v) => update("phoneNumber", v || null)}
          hint="International format, e.g. +254712345678."
          error={fieldError("phoneNumber")}
          disabled={busy}
        />
      </Section>

      {/* ---- Preferences ---- */}
      <Section title="Preferences">
        <div className="grid gap-4 sm:grid-cols-2">
          <LocaleField
            id="preferredLanguage"
            label="Language"
            value={values.preferredLanguage}
            onChange={(v) => update("preferredLanguage", v || "en")}
            error={fieldError("preferredLanguage")}
            disabled={busy}
          />
          <Field
            id="timezone"
            label="Timezone"
            value={values.timezone}
            onChange={(v) => update("timezone", v || "Africa/Nairobi")}
            hint="IANA name, e.g. Africa/Nairobi."
            error={fieldError("timezone")}
            disabled={busy}
          />
        </div>
      </Section>

      {/* ---- Form-level messages ---- */}
      {save.kind === "error" && !Object.keys(save.fieldErrors).length && (
        <div
          role="alert"
          className="mb-4 rounded-[4px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 px-3 py-2 text-[13px] text-black"
        >
          {save.message}
        </div>
      )}

      {save.kind === "saved" && (
        <div
          role="status"
          className="mb-4 rounded-[4px] border border-[#16A36A]/30 bg-[#16A36A]/5 px-3 py-2 text-[13px] text-black"
        >
          Your changes have been saved.
        </div>
      )}

      {/* ---- Actions ---- */}
      <div className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
        <button
          type="button"
          onClick={handleCancel}
          disabled={!dirty || busy}
          className="inline-flex h-10 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-4 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!dirty || busy}
          className="inline-flex h-10 items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Local helpers (private to this file — do not import elsewhere)
// -----------------------------------------------------------------------------

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6 rounded-[6px] border border-[#E4E7EC] bg-white p-5">
      <h2 className="mb-4 text-[15px] font-semibold text-black">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function LocaleField({
  id,
  label,
  value,
  onChange,
  error,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-medium text-black">
        {label}
      </label>
      <select
        id={id}
        name={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-invalid={error ? "true" : undefined}
        className="mt-1.5 h-10 w-full rounded-[4px] border border-[#C9CDD3] bg-white px-3 text-[14px] text-black focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1"
      >
        {locales.map((locale) => (
          <option key={locale} value={locale}>
            {localeNames[locale]}
          </option>
        ))}
      </select>
      {error && (
        <p className="mt-1 text-[12px] text-black" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  disabled,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  disabled?: boolean;
  required?: boolean;
}) {
  const descId = `${id}-desc`;
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-medium text-black">
        {label}
        {required && <span className="ml-1 text-grey-medium">*</span>}
      </label>
      <input
        id={id}
        name={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error || hint ? descId : undefined}
        className="mt-1.5 h-10 w-full rounded-[4px] border border-[#C9CDD3] bg-white px-3 text-[14px] text-black transition-colors duration-150 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none"
      />
      {(error || hint) && (
        <p
          id={descId}
          className={`mt-1 text-[12px] ${error ? "text-black" : "text-grey-medium"}`}
          role={error ? "alert" : undefined}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}