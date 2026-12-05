import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { PipelineBoard, PipelineDialog } from "@/components/platform/pipeline-board";
import { PipelineSummary } from "@/components/platform/pipeline-summary";
import { SelectClient } from "@/components/platform/select-client";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { getCurrentClient } from "@/lib/current-client";
import { getPipeline } from "@/lib/pipeline";

export default async function ClientPipelinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scope = await getPlatformScope();
  if (!scope.clientIds.includes(id)) notFound();
  const [client, rows, current] = await Promise.all([
    prisma.client.findUnique({ where: { id }, select: { name: true } }),
    getPipeline([id]),
    getCurrentClient(),
  ]);
  if (!client) notFound();

  return (
    <div className="space-y-6">
      <SelectClient clientId={id} isCurrent={current?.id === id} />
      <PageHeader
        eyebrow={`${client.name} · Strategic Planning`}
        title="Pipeline"
        accent="purple"
        description={
          <>
            Assessment flags and service gaps arrive as <b>Flagged</b>. Move them through to <b>Won</b> and they become live delivery projects on the{" "}
            <Link href="/roadmap" className="underline">roadmap</Link>.
          </>
        }
        actions={<PipelineDialog fixedClientId={id} trigger={<Button className="rounded-full bg-brand-cyan text-navy hover:bg-white"><Plus className="size-4" /> New opportunity</Button>} />}
      />
      <PipelineSummary rows={rows} />
      <PipelineBoard rows={rows} showClient={false} />
    </div>
  );
}
