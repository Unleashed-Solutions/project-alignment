import { ShieldCheck } from "lucide-react";
import { getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { getAcronisProjectReport } from "@/lib/acronis-project";
import { Badge } from "@/components/ui/badge";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function statusLabel(installed: boolean | null) {
  if (installed === true) return "Implemented";
  if (installed === false) return "Not implemented";
  return "Partial / unknown";
}

export default async function ProjectAcronisPage() {
  const currentClient = await getCurrentClient();
  if (!currentClient) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center">
        <h1 className="text-2xl font-semibold">Project Acronis</h1>
        <p className="mt-2 text-sm text-muted-foreground">Select a client to map Acronis pricing to Cyber Controls.</p>
      </div>
    );
  }

  const currentSite = await getCurrentSite(currentClient.id);
  const report = await getAcronisProjectReport(currentClient.id, currentSite?.id ?? null);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-6 text-primary" />
            <h1 className="text-2xl font-semibold tracking-tight">Project Acronis</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {report.scopeName} Acronis cyber-control pricing, with manually assigned audit/questionnaire rows included for review where needed.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-5">
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Monthly Acronis total</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{currencyFormatter.format(report.totals.monthly)}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Year 1 recurring</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{currencyFormatter.format(report.totals.yearOneRecurring)}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Controls mapped</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{report.totals.mappedControls}/{report.lines.length}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Users</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{report.userQuantity.toLocaleString("en-GB")}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Devices / data</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{report.deviceQuantity.toLocaleString("en-GB")} / {report.localDataTb.toLocaleString("en-GB")}TB</p>
        </div>
      </div>

      <section className="rounded-2xl border bg-card">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Cyber Controls mapped to Acronis pricing</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Quantity is automatically taken from users, devices, or manually entered local TB based on the matched Acronis service unit.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2 text-left font-medium">Cyber control</th>
                <th className="px-4 py-2 text-left font-medium">Audit status</th>
                <th className="px-4 py-2 text-left font-medium">Acronis service</th>
                <th className="px-4 py-2 text-right font-medium">Qty</th>
                <th className="px-4 py-2 text-right font-medium">Unit price</th>
                <th className="px-4 py-2 text-right font-medium">Monthly</th>
              </tr>
            </thead>
            <tbody>
              {report.lines.map((line) => (
                <tr key={line.id} className="border-b last:border-0 align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">{line.controlArea}</p>
                    <Badge variant="outline" className="mt-1 text-[10px]">{line.source}</Badge>
                    <p className="text-xs text-muted-foreground">{[line.solutionSupplier, line.coverage].filter(Boolean).join(" - ") || "No supplier/coverage recorded"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={line.installed === true ? "secondary" : line.installed === false ? "destructive" : "outline"}>
                      {statusLabel(line.installed)}
                    </Badge>
                    <p className="mt-1 text-xs text-muted-foreground">{line.status.replace(/_/g, " ")} · {line.riskRating}</p>
                  </td>
                  <td className="px-4 py-3">
                    {line.pricebookItem ? (
                      <>
                        <p className="font-medium">{line.pricebookItem.product}</p>
                        <p className="text-xs text-muted-foreground">{line.matchReason}</p>
                      </>
                    ) : (
                      <p className="text-muted-foreground">{line.matchReason}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{line.quantity.toLocaleString("en-GB")}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {line.pricebookItem ? `${currencyFormatter.format(line.pricebookItem.unitPrice)} ${line.pricebookItem.unit.toLowerCase()}` : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {line.pricebookItem?.chargeType === "monthly" ? `${currencyFormatter.format(line.monthlyTotal)}/mo` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border bg-card">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Acronis cyber pricebook</h2>
          <p className="mt-1 text-xs text-muted-foreground">All supplied cyber-control pricing is treated as Acronis pricing.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2 text-left font-medium">Service</th>
                <th className="px-4 py-2 text-left font-medium">Unit</th>
                <th className="px-4 py-2 text-right font-medium">Price</th>
              </tr>
            </thead>
            <tbody>
              {report.cyberPricebook.map((item) => (
                <tr key={item.product} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium">{item.product}</td>
                  <td className="px-4 py-3 text-muted-foreground">{item.unit}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {currencyFormatter.format(item.unitPrice)}
                    {item.chargeType === "monthly" ? "/mo" : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
