import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F2F4F7] px-4">
      <section className="w-full max-w-md border border-[#E4E6EB] bg-white p-6 text-center" role="alert">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#65676B]">403 Forbidden</p>
        <h1 className="mt-2 text-xl font-semibold text-[#171717]">Administrator access required</h1>
        <p className="mt-2 text-sm text-[#65676B]">
          Your account does not have permission to open the BuildCore administration workspace.
        </p>
        <Link href="/dashboard" className="mt-5 inline-flex rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white">
          Return to dashboard
        </Link>
      </section>
    </main>
  );
}
