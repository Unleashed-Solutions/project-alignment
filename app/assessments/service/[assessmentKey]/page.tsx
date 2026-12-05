import { notFound } from "next/navigation";
import { BcdrCatalogue } from "@/components/assessments/bcdr-catalogue";
import { ServiceAssessment } from "@/components/assessments/service-assessment";
import { Button } from "@/components/ui/button";
import { getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { prisma } from "@/lib/prisma";
import { getServiceAssessment } from "@/lib/service-assessments";
import {
  createBcdrBenchmarks,
  type BcdrApplication,
  type BcdrBenchmarks,
} from "@/lib/bcdr-catalogue";
import Link from "next/link";

export default async function ServiceAssessmentPage({
  params,
}: {
  params: Promise<{ assessmentKey: string }>;
}) {
  const { assessmentKey } = await params;
  const definition = getServiceAssessment(assessmentKey);
  if (!definition) notFound();

  const client = await getCurrentClient();
  if (!client) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <h1 className="text-2xl font-semibold">{definition.title}</h1>
        <p className="max-w-md text-muted-foreground">Select or create a client before opening this assessment.</p>
        <Button render={<Link href="/clients" />}>Go to Clients</Button>
      </div>
    );
  }

  const site = client.isMultiSite ? await getCurrentSite(client.id) : null;
  const scopeId = site?.id ?? client.id;
  const answers = await prisma.serviceAssessmentAnswer.findMany({
    where: { scopeId, assessmentKey },
  });

  if (assessmentKey === "backup-business-continuity") {
    const catalogueAnswer = answers.find((answer) => answer.questionKey === "__catalogue__")?.answer;
    let initialApplications: BcdrApplication[] = [];
    let initialBenchmarks: BcdrBenchmarks = createBcdrBenchmarks();
    if (catalogueAnswer) {
      try {
        const parsed: unknown = JSON.parse(catalogueAnswer);
        if (Array.isArray(parsed)) {
          initialApplications = parsed.filter(
            (item): item is BcdrApplication =>
              Boolean(item) && typeof item === "object" && typeof (item as { id?: unknown }).id === "string",
          );
        } else if (parsed && typeof parsed === "object") {
          const payload = parsed as { applications?: unknown; benchmarks?: unknown };
          if (Array.isArray(payload.applications)) {
            initialApplications = payload.applications.filter(
              (item): item is BcdrApplication =>
                Boolean(item) && typeof item === "object" && typeof (item as { id?: unknown }).id === "string",
            );
          }
          if (payload.benchmarks && typeof payload.benchmarks === "object") {
            initialBenchmarks = {
              ...initialBenchmarks,
              ...(payload.benchmarks as Partial<BcdrBenchmarks>),
            };
          }
        }
      } catch {
        initialApplications = [];
      }
    }
    return (
      <BcdrCatalogue
        clientId={client.id}
        scopeId={scopeId}
        siteId={site?.id ?? null}
        clientName={client.name}
        siteName={site?.name ?? null}
        initialApplications={initialApplications}
        initialBenchmarks={initialBenchmarks}
      />
    );
  }

  return (
    <ServiceAssessment
      definition={definition}
      clientId={client.id}
      scopeId={scopeId}
      siteId={site?.id ?? null}
      clientName={client.name}
      siteName={site?.name ?? null}
      initialAnswers={answers.map((answer) => ({
        id: answer.id,
        questionKey: answer.questionKey,
        answer: answer.answer,
        score: answer.score,
        status: answer.status,
        evidence: answer.evidence,
        notes: answer.notes,
      }))}
    />
  );
}
