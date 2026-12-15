"use client";

import { useEffect, useState } from "react";
import { Cookie, X } from "lucide-react";

type CookiePreferences = {
  necessary: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  recordedAt: string;
  policyVersion: string;
};

const STORAGE_KEY = "buildcore_cookie_preferences";
const POLICY_VERSION = "draft-2026-12-15";

function readPreferences(): CookiePreferences | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) as CookiePreferences : null;
  } catch {
    return null;
  }
}

export function CookiePreferenceManager() {
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const existing = readPreferences();
    if (!existing) setOpen(true);
    if (existing) {
      setFunctional(existing.functional);
      setAnalytics(existing.analytics);
      setMarketing(existing.marketing);
    }
    const reopen = () => setOpen(true);
    window.addEventListener("buildcore-open-cookie-preferences", reopen);
    return () => window.removeEventListener("buildcore-open-cookie-preferences", reopen);
  }, []);

  function save(next: Omit<CookiePreferences, "necessary" | "recordedAt" | "policyVersion">) {
    const value: CookiePreferences = {
      necessary: true,
      ...next,
      recordedAt: new Date().toISOString(),
      policyVersion: POLICY_VERSION,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    setFunctional(value.functional);
    setAnalytics(value.analytics);
    setMarketing(value.marketing);
    setOpen(false);
    setCustomizing(false);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[80] border-t border-[#E4E7EC] bg-white p-4 shadow-[0_-8px_24px_rgba(23,23,23,0.10)] sm:p-5" role="dialog" aria-modal="false" aria-labelledby="cookie-title">
      <div className="mx-auto max-w-[1280px]">
        <div className="flex items-start justify-between gap-4">
          <div className="flex gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] bg-[#F2F4F7] text-[#0866FF]" aria-hidden="true">
              <Cookie size={18} />
            </span>
            <div>
              <h2 id="cookie-title" className="text-sm font-semibold text-[#171717]">Cookie preferences</h2>
              <p className="mt-1 max-w-[65ch] text-xs leading-5 text-[#65676B]">
                Necessary cookies support authentication and security. Optional categories are off until you choose otherwise.
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] text-[#65676B] hover:bg-[#F2F4F7]" aria-label="Close cookie preferences">
            <X size={18} />
          </button>
        </div>

        {customizing && (
          <div className="mt-4 grid gap-2 border-t border-[#E4E7EC] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <Preference label="Strictly necessary" description="Required for core operation." checked disabled />
            <Preference label="Functional" description="Language and interface preferences." checked={functional} onChange={setFunctional} />
            <Preference label="Analytics" description="No analytics provider is currently enabled." checked={analytics} onChange={setAnalytics} />
            <Preference label="Marketing" description="No marketing provider is currently enabled." checked={marketing} onChange={setMarketing} />
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button type="button" onClick={() => save({ functional: true, analytics: false, marketing: false })} className="h-10 rounded-[4px] bg-[#0866FF] px-4 text-sm font-medium text-white">
            Accept functional only
          </button>
          <button type="button" onClick={() => save({ functional: false, analytics: false, marketing: false })} className="h-10 rounded-[4px] border border-[#C9CDD3] px-4 text-sm font-medium text-[#171717]">
            Reject optional
          </button>
          {customizing ? (
            <button type="button" onClick={() => save({ functional, analytics, marketing })} className="h-10 rounded-[4px] border border-[#0866FF] px-4 text-sm font-medium text-[#0866FF]">
              Save preferences
            </button>
          ) : (
            <button type="button" onClick={() => setCustomizing(true)} className="h-10 rounded-[4px] px-4 text-sm font-medium text-[#0866FF]">
              Customise
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Preference({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (value: boolean) => void;
}) {
  return (
    <label className="flex min-h-[72px] items-start gap-3 rounded-[4px] border border-[#E4E7EC] p-3">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange?.(event.target.checked)} className="mt-0.5 h-4 w-4" />
      <span>
        <span className="block text-xs font-semibold text-[#171717]">{label}</span>
        <span className="mt-1 block text-[11px] leading-4 text-[#65676B]">{description}</span>
      </span>
    </label>
  );
}
