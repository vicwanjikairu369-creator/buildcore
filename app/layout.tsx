import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";

// ---------------------------------------------------------------------------
// Fonts
// Inter: primary UI and body typeface.
// Inter Tight: display headings (h1–h6 via --font-display).
// JetBrains Mono and IBM Plex Sans Arabic are intentionally NOT loaded yet.
// The CSS falls back to system mono / Arabic fonts until they are needed.
// ---------------------------------------------------------------------------

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-inter-tight",
  display: "swap",
});

// ---------------------------------------------------------------------------
// Metadata
// A placeholder site URL is used so Open Graph URLs resolve. Replace
// NEXT_PUBLIC_SITE_URL in the environment when the real domain is confirmed.
// No canonical URLs are emitted until the production domain exists.
// ---------------------------------------------------------------------------

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://buildcore.example.com";

const DESCRIPTION =
  "BuildCore Solutions is an integrated digital and professional-services ecosystem connecting clients, engineers, architects, contractors, suppliers, property professionals, educators and technology specialists across Africa and the world.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "BUILDCORE SOLUTIONS — Your Vision. Our Expertise. One Solution.",
    template: "%s | BUILDCORE SOLUTIONS",
  },
  description: DESCRIPTION,
  applicationName: "BUILDCORE SOLUTIONS",
  authors: [{ name: "BuildCore Solutions" }],
  creator: "BuildCore Solutions",
  publisher: "BuildCore Solutions",
  keywords: [
    "engineering consultancy",
    "structural engineering",
    "architectural design",
    "construction project management",
    "quantity surveying",
    "building materials supply",
    "equipment hire",
    "property listings Kenya",
    "property management",
    "construction contracts",
    "legal contract consultancy",
    "digital solutions",
    "web development",
    "AutoCAD training",
    "Revit training",
    "BIM courses",
    "engineering network",
    "professional network Africa",
    "BuildCore Solutions",
  ],
  category: "business",
  alternates: {
    languages: {
      en: "/en",
      sw: "/sw",
      fr: "/fr",
      ar: "/ar",
      pt: "/pt",
      es: "/es",
    },
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "website",
    siteName: "BUILDCORE SOLUTIONS",
    title: "BUILDCORE SOLUTIONS — Your Vision. Our Expertise. One Solution.",
    description: DESCRIPTION,
    locale: "en_KE",
    alternateLocale: ["en_GB", "en_US"],
  },
  twitter: {
    card: "summary_large_image",
    title: "BUILDCORE SOLUTIONS — Your Vision. Our Expertise. One Solution.",
    description:
      "One ecosystem connecting engineering, construction, supply, property, legal, digital, training and professional networks.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFFFFF",
  colorScheme: "light",
};

// ---------------------------------------------------------------------------
// Root layout
// The lang and dir attributes are hardcoded to "en" / "ltr" for now.
// When locale routing is added (e.g. app/[locale]/layout.tsx), these will be
// derived from the resolved locale, and dir will flip to "rtl" for Arabic.
// ---------------------------------------------------------------------------

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const locale = requestHeaders.get("x-buildcore-locale") ?? "en";
  const dir = locale === "ar" ? "rtl" : "ltr";
  return (
    <html lang={locale} dir={dir} className={`${inter.variable} ${interTight.variable}`}>
      <body>{children}</body>
    </html>
  );
}