import Header from "@/components/navigation/Header";
import Footer from "@/components/layout/Footer";

// =============================================================================
// BUILDCORE SOLUTIONS — Public Layout
// Shared shell for every public-facing route: Header, main, Footer.
// Server component — Header is the only client boundary (already "use client").
//
// Owns the canonical <main id="main"> landmark and skip link.
// Child pages MUST NOT render their own <main>, Header, Footer or skip link.
// =============================================================================

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[4px] focus:bg-black focus:px-4 focus:py-2 focus:text-[13px] focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <Header />

      <main id="main">{children}</main>

      <Footer />
    </>
  );
}