import { ReportCentre } from "@/components/reports/report-centre";
import { getAvailableParentAccounts, getCurrentParentAccount } from "@/lib/current-parent-account";
import { REPORT_CATALOGUE } from "@/lib/report-catalogue";

export default async function ReportsPage() {
  const [parents, currentParent] = await Promise.all([
    getAvailableParentAccounts(),
    getCurrentParentAccount(),
  ]);
  return (
    <ReportCentre
      reports={REPORT_CATALOGUE}
      initialParentId={currentParent?.id}
      parents={parents.map((parent) => ({
        id: parent.id,
        name: parent.name,
        isMultiSite: parent.isMultiSite,
        children: parent.clients.map((client) => ({
          id: client.id,
          name: client.name,
          isParentRecord: client.isParentRecord,
        })),
      }))}
    />
  );
}
