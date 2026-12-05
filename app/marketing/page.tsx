import { StructureIndex } from "@/components/workspace/structure-index";
import { MARKETING_TOOLS } from "@/lib/workspace-structures";

export default function MarketingPage() {
  return <StructureIndex title="Marketing" description="Prepare manual briefs, explicitly save drafts in this browser and preview your own text. AI generation, SharePoint, Outlook, LinkedIn connections, document export and sending / posting are not connected." basePath="/marketing" entries={MARKETING_TOOLS} />;
}
