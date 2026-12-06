import { AppShell } from "@/components/app-shell";
import { FarmScopeProvider } from "@/components/farm-scope-context";
import { getAccessContext, governanceAdmin, isAccessResponse } from "@/lib/access-context";
import {ceoRollout} from "@/lib/ceo-workspace/access.server";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const access = await getAccessContext({ tenant: true });
  const viewerRole = isAccessResponse(access) ? null : access.role;
  const rollout = !isAccessResponse(access) && access.role==="ceo"
    ? await ceoRollout(access).catch(()=>null) : null;
  const organization = !isAccessResponse(access) && access.role!=="ceo"
    ? await governanceAdmin.from("organizations").select("today_workspace_enabled").eq("id", access.orgId).maybeSingle()
    : {data: null};
  const todayWorkspaceEnabled = rollout?.todayWorkspaceEnabled ?? Boolean(organization.data?.today_workspace_enabled);
  const ceoWorkspaceEnabled = rollout?.ceoWorkspaceEnabled ?? false;

  return (
    <FarmScopeProvider viewerRole={viewerRole} todayWorkspaceEnabled={todayWorkspaceEnabled} ceoWorkspaceEnabled={ceoWorkspaceEnabled}>
      <AppShell viewerRole={viewerRole} todayWorkspaceEnabled={todayWorkspaceEnabled} ceoWorkspaceEnabled={ceoWorkspaceEnabled}>{children}</AppShell>
    </FarmScopeProvider>
  );
}
