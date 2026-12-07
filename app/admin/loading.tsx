export default function AdminLoading() {
  return (
    <div className="animate-pulse" aria-label="Loading administrator workspace" role="status">
      <span className="sr-only">Loading administrator workspace</span>
      <div className="h-7 w-56 rounded bg-[#E4E6EB]" />
      <div className="mt-2 h-4 w-80 max-w-full rounded bg-[#E4E6EB]" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-28 border border-[#E4E6EB] bg-white p-5">
            <div className="h-4 w-32 rounded bg-[#E4E6EB]" />
            <div className="mt-4 h-7 w-20 rounded bg-[#E4E6EB]" />
          </div>
        ))}
      </div>
      <div className="mt-8 h-64 border border-[#E4E6EB] bg-white" />
    </div>
  );
}
