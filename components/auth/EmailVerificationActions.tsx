"use client";

import * as React from "react";
import { resendSignupConfirmation, signOut } from "@/lib/auth/auth-client";
import { useRouter } from "next/navigation";

export function EmailVerificationActions({ email }: { email: string }) {
  const router = useRouter();
  const [message, setMessage] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function resend() {
    setBusy(true);
    const result = await resendSignupConfirmation(email);
    setMessage(result.success ? result.message ?? "Confirmation email requested." : result.message);
    setBusy(false);
  }

  async function logout() {
    const result = await signOut();
    if (!result.success) {
      setMessage(result.message);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="mt-5 flex flex-wrap gap-3">
      <button
        type="button"
        onClick={resend}
        disabled={busy}
        className="inline-flex min-h-11 items-center rounded-sm bg-[#0866FF] px-4 text-sm font-medium text-white disabled:opacity-60"
      >
        {busy ? "Sending…" : "Resend confirmation email"}
      </button>
      <button
        type="button"
        onClick={logout}
        className="inline-flex min-h-11 items-center rounded-sm border border-[#C9CDD3] px-4 text-sm font-medium text-[#171717]"
      >
        Sign out
      </button>
      {message && <p className="w-full text-sm text-[#65676B]" role="status">{message}</p>}
    </div>
  );
}
