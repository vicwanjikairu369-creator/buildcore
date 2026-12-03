import type { Metadata } from "next";
import { IntelligenceExperience } from "@/components/intelligence/IntelligenceExperience";
import { getProviderSetupStatus } from "@/features/intelligence/provider";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "BuildCore Intelligence",
  description:
    "Explore BuildCore's divisions, organise a project idea, and prepare a draft for your review.",
};

export default function IntelligencePage() {
  return (
    <IntelligenceExperience providerSetupStatus={getProviderSetupStatus()} />
  );
}
