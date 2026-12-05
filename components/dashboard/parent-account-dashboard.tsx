import Link from "next/link";
import { Building2, ClipboardCheck, FolderKanban, Server, ShieldAlert } from "lucide-react";
import { ClientLinkButton } from "@/components/home/client-link-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface ParentDashboardChild {
  id: string;
  name: string;
  assets: number;
  flagged: number;
  projects: number;
  assessments: number;
}

export function ParentAccountDashboard({
  parentName,
  children,
}: {
  parentName: string;
  children: ParentDashboardChild[];
}) {
  const totals = children.reduce(
    (result, child) => ({
      assets: result.assets + child.assets,
      flagged: result.flagged + child.flagged,
      projects: result.projects + child.projects,
      assessments: result.assessments + child.assessments,
    }),
    { assets: 0, flagged: 0, projects: 0, assessments: 0 },
  );

  return (
    <div className="space-y-6">
      <div className="rounded-[32px] bg-[#071A3F] p-7 text-white shadow-2xl">
        <p className="text-xs font-black uppercase tracking-[0.24em] text-cyan-300">Parent dashboard</p>
        <h1 className="mt-2 font-heading text-3xl font-black tracking-tight sm:text-4xl">{parentName}</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-300">
          Consolidated live position across {children.length} client{children.length === 1 ? "" : "s"}.
          Select a client in the header to move into its detailed audit and delivery workspace.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Clients", children.length, Building2, "bg-[#071A3F]"],
          ["Assets tracked", totals.assets, Server, "bg-[#7E3AED]"],
          ["Flagged items", totals.flagged, ShieldAlert, "bg-[#FF2AA0]"],
          ["Projects", totals.projects, FolderKanban, "bg-[#00A6C7]"],
          ["Assessment answers", totals.assessments, ClipboardCheck, "bg-[#F88C22]"],
        ].map(([label, value, Icon, colour]) => {
          const IconComponent = Icon as typeof Building2;
          return (
            <div key={String(label)} className={`rounded-[24px] p-5 text-white shadow-lg ${colour}`}>
              <IconComponent className="size-5" />
              <p className="mt-5 text-3xl font-black">{Number(value).toLocaleString("en-GB")}</p>
              <p className="mt-1 text-xs font-black uppercase tracking-[0.14em]">{String(label)}</p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button render={<Link href="/reports" />}>Open report centre</Button>
        <Button render={<Link href="/clients" />} variant="outline">Manage parents and clients</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {children.map((child) => (
          <Card key={child.id} className="border-slate-200 bg-white/90 shadow-lg">
            <CardHeader>
              <CardTitle>{child.name}</CardTitle>
              <CardDescription>Client under {parentName}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-100 p-3"><strong>{child.assets}</strong><br />assets</div>
                <div className="rounded-xl bg-red-50 p-3 text-red-800"><strong>{child.flagged}</strong><br />flagged</div>
                <div className="rounded-xl bg-violet-50 p-3 text-violet-900"><strong>{child.projects}</strong><br />projects</div>
                <div className="rounded-xl bg-cyan-50 p-3 text-cyan-900"><strong>{child.assessments}</strong><br />answers</div>
              </div>
              <ClientLinkButton clientId={child.id} />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
