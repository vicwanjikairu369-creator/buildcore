"use client";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="border border-[#E4E6EB] bg-white p-6" role="alert">
      <h1 className="text-lg font-semibold">Admin workspace unavailable</h1>
      <p className="mt-2 text-sm text-[#65676B]">The page could not be loaded. Try again, or return later if the issue persists.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2"
      >
        Try again
      </button>
    </section>
  );
}
