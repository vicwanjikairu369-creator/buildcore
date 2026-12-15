import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";

export default function ForbiddenPage() {
  return (
    <WorkspaceRecovery
      title="This workspace is not available"
      message="Your account does not have the required access for this area. If you believe this is incorrect, contact support."
      support={false}
    />
  );
}
