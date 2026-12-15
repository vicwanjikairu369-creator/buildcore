import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";

export default function AccountRecoveryPage() {
  return (
    <WorkspaceRecovery
      title="Account setup needs attention"
      message="We could not load a required account record. No additional access has been granted. Contact support so the account can be safely restored."
    />
  );
}
