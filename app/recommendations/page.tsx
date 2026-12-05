import { StructureIndex } from "@/components/workspace/structure-index";
import { RECOMMENDATION_AREAS } from "@/lib/workspace-structures";

export default function RecommendationsPage() {
  return <StructureIndex title="Recommendations" description="Planned structures for qualification, decisions, delivery and data provenance. No recommendation / scoring engine or access / approval controls are being added. Existing Lead Finder, client records, projects and reporting remain where they are." basePath="/recommendations" entries={RECOMMENDATION_AREAS} />;
}
