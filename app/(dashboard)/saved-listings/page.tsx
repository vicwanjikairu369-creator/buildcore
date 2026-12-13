import Link from "next/link";
import { redirect } from "next/navigation";
import { listSavedListings } from "@/features/discovery/saved-listings";
import { DISCOVERY_CATEGORY_LABELS, type DiscoveryCategory } from "@/features/discovery/types";

export const dynamic = "force-dynamic";

export default async function SavedListingsPage() {
  const result = await listSavedListings();
  if (!result.ok) {
    if (result.code === "unauthenticated") redirect("/login?next=%2Fsaved-listings");
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div role="alert" className="rounded-md border border-[#E4E7EC] bg-white p-6">
          <h1 className="text-xl font-semibold">Saved listings unavailable</h1>
          <p className="mt-2 text-sm text-[#65676B]">{result.message}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-5xl">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#65676B]">Marketplace</p>
          <h1 className="mt-2 text-3xl font-semibold">Saved listings</h1>
        </header>
        {result.data.length === 0 ? (
          <section className="mt-8 rounded-md border border-dashed border-[#D8DDE5] bg-white px-6 py-12 text-center">
            <h2 className="font-semibold">No saved listings</h2>
            <p className="mt-2 text-sm text-[#65676B]">Listings you save from discovery will appear here.</p>
            <Link href="/search" className="mt-5 inline-flex rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white">Browse listings</Link>
          </section>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {result.data.map((listing) => {
              const category = listing.listingCategory as DiscoveryCategory;
              const href = category === "services"
                ? `/services/${listing.listingId}`
                : `/discover/${category}/${listing.listingId}`;
              return (
                <li key={listing.id} className="rounded-md border border-[#E4E7EC] bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-[#65676B]">
                    {DISCOVERY_CATEGORY_LABELS[category]}
                  </p>
                  <Link href={href} className="mt-2 block font-semibold text-[#0866FF] hover:underline">
                    View saved listing
                  </Link>
                  <time className="mt-3 block text-xs text-[#65676B]" dateTime={listing.createdAt}>
                    Saved {new Date(listing.createdAt).toLocaleDateString()}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
