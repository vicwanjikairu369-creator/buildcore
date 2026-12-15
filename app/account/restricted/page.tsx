import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";

export default function RestrictedAccountPage() {
  return (
    <WorkspaceRecovery
      title="Account access is restricted"
      message="Your account is currently unable to access BuildCore workspaces. Contact support for information about the restriction."
    />
  );
}
