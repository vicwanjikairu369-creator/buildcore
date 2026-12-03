"use client";

import * as React from "react";
import type { ProfileVisibility } from "@/lib/profiles/profile-types";

// =============================================================================
// BUILDCORE SOLUTIONS — Profile Visibility Settings
//
// Reusable control for setting profile visibility. Extracts the inline
// <select> from File 140 into a rich, self-contained component that can be
// dropped into any settings, onboarding, or account-management surface.
//
// Backend reality (reported in File 141 completion report):
//   * All three levels ('private' | 'members' | 'public') are validated by
//     Zod (File 129) and stored by the DB (migration 0003). Saving works.
//   * Cross-user reads are BLOCKED at the RLS layer (BC-PROFILE-04). The
//     visibility value is stored correctly but has no visible effect until
//     a `profiles_select_public` policy is added. This is disclosed in the
//     UI via an honest caveat.
//
// Design:
//   * Radio-group UI (not a <select>) — richer explanations for each level.
//   * Save/Cancel pattern so the change is explicit, not silent.
//   * Loading, saving, success, error states.
//   * Cancel reverts to the last-saved value.
//   * Disabled when no changes are pending.
//   * Keyboard navigable (native radio group semantics).
//   * Never claims enforcement that doesn't exist.
//
// Security:
//   * Client-side only — this component does NOT write to the database
//     directly. It calls the `onSave` callback provided by the parent.
//   * The parent (File 140 settings page) is responsible for sending the
//     change to /api/profile.
//   * Never trusts client input as authoritative — the parent's API call
//     re-validates via Zod server-side.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

export interface ProfileVisibilitySettingsProps {
  /** The current saved visibility value. */
  currentValue: ProfileVisibility;
  /**
   * Called when the user saves a new value. Must be an async function
   * that returns `{ ok: true }` on success or `{ ok: false, message }` on
   * failure. The component handles loading + error states based on this.
   */
  onSave: (
    value: ProfileVisibility
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  /** Optional: disable all controls. */
  disabled?: boolean;
  /** Optional: extra className for outer wrapper. */
  className?: string;
}

interface VisibilityOption {
  value: ProfileVisibility;
  label: string;
  description: string;
  /** Honest caveat about enforcement status, shown under the radio. */
  caveat?: string;
}

const OPTIONS: readonly VisibilityOption[] = [
  {
    value: "private",
    label: "Private",
    description:
      "Only you can see your profile. Choose this if you are using BuildCore purely for personal tools.",
    caveat:
      "Other users cannot find you or view your profile. This setting is fully enforced.",
  },
  {
    value: "members",
    label: "BuildCore members",
    description:
      "Signed-in BuildCore users can view your profile when browsing directories and network features.",
    caveat:
      "Public profile browsing is not yet available. Your choice is saved and will take effect when the feature launches.",
  },
  {
    value: "public",
    label: "Public",
    description:
      "Anyone, including people who are not signed in, can view your profile via a public link.",
    caveat:
      "Public profile browsing is not yet available. Your choice is saved and will take effect when the feature launches.",
  },
];

type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "error"; message: string };

export function ProfileVisibilitySettings({
  currentValue,
  onSave,
  disabled = false,
  className = "",
}: ProfileVisibilitySettingsProps) {
  const [selected, setSelected] = React.useState<ProfileVisibility>(currentValue);
  const [save, setSave] = React.useState<SaveState>({ kind: "idle" });

  const dirty = selected !== currentValue;
  const busy = save.kind === "saving";

  // Reset selected value if the parent changes `currentValue` (e.g. after
  // an out-of-band refresh) — but only when not mid-edit. Prevents the
  // user's in-progress choice from being silently discarded.
  React.useEffect(() => {
    if (!dirty) setSelected(currentValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentValue]);

  const handleSave = async () => {
    if (busy || disabled || !dirty) return;
    setSave({ kind: "saving" });

    try {
      const result = await onSave(selected);
      if (result.ok) {
        setSave({ kind: "saved" });
        // Auto-clear the success banner after a short delay — non-blocking.
        setTimeout(() => {
          setSave((s) => (s.kind === "saved" ? { kind: "idle" } : s));
        }, 2500);
      } else {
        setSave({ kind: "error", message: result.message });
      }
    } catch {
      setSave({
        kind: "error",
        message: "Could not save your preference. Please try again.",
      });
    }
  };

  const handleCancel = () => {
    if (busy) return;
    setSelected(currentValue);
    setSave({ kind: "idle" });
  };

  return (
    <section
      className={`rounded-[6px] border border-[#E4E7EC] bg-white p-5 ${className}`.trim()}
      aria-labelledby="visibility-heading"
    >
      <div className="mb-4">
        <h2
          id="visibility-heading"
          className="text-[15px] font-semibold text-black"
        >
          Who can see your profile?
        </h2>
        <p className="mt-1 text-[13px] text-grey-medium">
          Control who can view your profile information across BuildCore.
        </p>
      </div>

      {/* ---- Radio group ---- */}
      <fieldset
        disabled={disabled || busy}
        className="space-y-2"
        aria-label="Profile visibility options"
      >
        <legend className="sr-only">Profile visibility</legend>

        {OPTIONS.map((option) => {
          const inputId = `visibility-${option.value}`;
          const isSelected = selected === option.value;
          return (
            <label
              key={option.value}
              htmlFor={inputId}
              className={`flex cursor-pointer items-start gap-3 rounded-[4px] border p-3 transition-colors duration-150 motion-reduce:transition-none ${
                isSelected
                  ? "border-blue bg-blue/[0.04]"
                  : "border-[#E4E7EC] bg-white hover:bg-grey-light/50"
              } ${disabled || busy ? "cursor-not-allowed opacity-60" : ""}`}
            >
              <input
                id={inputId}
                type="radio"
                name="profile-visibility"
                value={option.value}
                checked={isSelected}
                onChange={() => {
                  setSelected(option.value);
                  if (save.kind === "error" || save.kind === "saved") {
                    setSave({ kind: "idle" });
                  }
                }}
                disabled={disabled || busy}
                className="mt-0.5 h-4 w-4 shrink-0 border-[#C9CDD3] text-blue focus:ring-2 focus:ring-blue focus:ring-offset-1"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium text-black">
                  {option.label}
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-grey-medium">
                  {option.description}
                </p>
                {option.caveat && isSelected && (
                  <p className="mt-2 text-[12px] leading-relaxed text-[#E6A23C]">
                    {option.caveat}
                  </p>
                )}
              </div>
            </label>
          );
        })}
      </fieldset>

      {/* ---- Status messages ---- */}
      {save.kind === "error" && (
        <div
          role="alert"
          className="mt-3 rounded-[4px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 px-3 py-2 text-[13px] text-black"
        >
          {save.message}
        </div>
      )}
      {save.kind === "saved" && (
        <div
          role="status"
          className="mt-3 rounded-[4px] border border-[#16A36A]/30 bg-[#16A36A]/5 px-3 py-2 text-[13px] text-black"
        >
          Visibility updated.
        </div>
      )}

      {/* ---- Actions ---- */}
      <div className="mt-4 flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
        <button
          type="button"
          onClick={handleCancel}
          disabled={!dirty || busy || disabled}
          className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || busy || disabled}
          className="inline-flex h-9 items-center justify-center rounded-[4px] bg-blue px-4 text-[13px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          {busy ? "Saving…" : "Save visibility"}
        </button>
      </div>
    </section>
  );
}