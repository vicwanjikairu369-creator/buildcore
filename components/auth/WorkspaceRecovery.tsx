"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth/auth-client";

export function WorkspaceRecovery({
  title,
  message,
  support = true,
}: {
  title: string;
  message: string;
  support?: boolean;
}) {
  const router = useRouter();
  const [signOutError, setSignOutError] = React.useState<string | null>(null);

  async function handleSignOut() {
    const result = await signOut();
    if (!result.success) {
      setSignOutError(result.message);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="grid min-h-[50vh] place-items-center bg-[#F2F4F7] px-4 py-12">
      <section role="alert" className="w-full max-w-lg rounded-md border border-[#E4E7EC] bg-white p-6">
        <h1 className="text-xl font-semibold text-[#171717]">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#65676B]">{message}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {support && (
            <a href="/contact" className="inline-flex min-h-11 items-center rounded-sm bg-[#0866FF] px-4 text-sm font-medium text-white">
              Contact support
            </a>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-11 items-center rounded-sm border border-[#C9CDD3] px-4 text-sm font-medium text-[#171717]"
          >
            Sign out
          </button>
        </div>
        {signOutError && <p className="mt-3 text-sm text-red-700" role="alert">{signOutError}</p>}
      </section>
    </main>
  );
}
