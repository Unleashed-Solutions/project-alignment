import type { AssetCategorySlug } from "@/lib/asset-config";
import type { AcronisProjectReport } from "@/lib/acronis-project";
import type { BackupDrStatus } from "@/lib/backup-dr";
import type { BudgetReport } from "@/lib/budget-report";
import type { CyberEssentialsReadinessSummary } from "@/lib/cyber-essentials-readiness";
import type { MicrosoftProjectReport } from "@/lib/microsoft-project";
import type { MigrationReadinessHeadline } from "@/lib/migration-readiness";
import type { AssetSectionStrategyFindings } from "@/lib/report-content";

export interface ReportCategorySummary {
  slug: AssetCategorySlug;
  label: string;
  total: number;
  flagged: number;
}

export interface ReportFlaggedItem {
  category: AssetCategorySlug;
  title: string;
  subtitle: string | null;
  schoolName?: string | null;
  location?: string | null;
  purpose?: string | null;
  solutionSupplier?: string | null;
  coverage?: string | null;
  riskRating: string | null;
  status: string | null;
  implemented: boolean | null;
  sourcePlatform: string | null;
  requiredEvidence?: string | null;
  issueFinding?: string | null;
  remediationRequired?: string | null;
  assetType?: string | null;
  osHypervisor?: string | null;
  physicalVirtual?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  wifiStandard?: string | null;
  roleWorkload?: string | null;
  sourceSection?: string | null;
  warrantyStatus?: string | null;
  warrantyExpiry?: string | null;
  endOfSupport?: string | null;
  endOfServiceLife?: string | null;
  currentQuantity?: number | null;
  reasons: string[];
  warnings: string[];
  partOfBrilliantBasics?: boolean;
}

export interface ReportProjectTask {
  title: string;
  description?: string | null;
  status: string;
  sourceCategory: string | null;
  oldHardwareCost?: number | null;
  oldSoftwareCost?: number | null;
  oldSupportCost?: number | null;
  oldMonthlyCost?: number | null;
  oldQuantity?: number | null;
  newHardwareCost?: number | null;
  newSoftwareCost?: number | null;
  newSupportCost?: number | null;
  newMonthlyCost?: number | null;
  newQuantity?: number | null;
}

export interface ReportProject {
  id: string;
  name: string;
  description: string | null;
  status: string;
  priority: string;
  startDate: string | null;
  endDate: string | null;
  taskCount: number;
  doneCount: number;
  tasks: ReportProjectTask[];
  oldCapEx: number;
  newCapEx: number;
  oldMonthly: number;
  newMonthly: number;
}

export interface ReportEstateTotals {
  oldHardware: number;
  oldSoftware: number;
  oldSupport: number;
  oldMonthly: number;
  newHardware: number;
  newSoftware: number;
  newSupport: number;
  newMonthly: number;
  additionalCapEx: number;
  additionalMonthly: number;
}

export interface ReportSectionScore {
  label: string;
  earnedPoints: number;
  maxPoints: number;
  answeredCount: number;
  questionCount: number;
}

export interface ReportQuestionnaireAnswer {
  key: string;
  section: string;
  question: string;
  score: number | null;
  notes: string | null;
  level: number;
  levelLabel: string;
  frameworkRefs: string[];
}

export interface ReportBrilliantBasic {
  key: string;
  label: string;
  found: boolean;
  installed: boolean | null;
  implementation?: "installed" | "partial" | "missing" | "unknown" | "not-audited";
  controlArea?: string | null;
  solutionSupplier?: string | null;
  coverage?: string | null;
}

export interface ReportSiteRollup {
  siteId: string;
  siteName: string;
  auditDate: string | null;
  hardware: {
    dataInfraTotal: number;
    dataInfraFlagged: number;
    networkTotal: number;
    networkFlagged: number;
    clientComputeTotal: number;
    clientComputeFlagged: number;
  };
  cyber: {
    totalControls: number;
    flaggedControls: number;
    notInstalledControls: number;
    partialOrUnknownControls: number;
    highOrCriticalControls: number;
    priorityControls: string[];
  };
  cyberEssentials?: {
    dataInfrastructureRemediation: number;
    networkInfrastructureRemediation: number;
    cyberControlRemediation: number;
    vctoQuestionnaireRemediation: number;
    totalRemediation: number;
  };
  brilliantBasics: ReportBrilliantBasic[];
  backupDr?: BackupDrStatus[];
  totalDataToBackUpTb?: number | null;
  migrationCriticals?: { title: string; status: string; action: string }[];
  networkReadiness?: {
    wifiAccessPoints: number;
    wifi7ReplacementCount: number;
    wifi7PossibleUpgradeCount: number;
  };
  budget?: {
    hardwareReplacement: number;
    cyberControlsMonthly: number;
    acronisMonthly: number;
    microsoftMonthly: number;
  };
  hardwarePriorityItems: string[];
}

export interface FullAuditReportProps {
  reportTitle?: string;
  buttonLabel?: string;
  executiveSummary?: string;
  topRecommendations?: string[];
  clientName: string;
  siteName?: string | null;
  auditor?: string | null;
  auditDate?: string | null;
  summary: ReportCategorySummary[];
  flaggedItems: ReportFlaggedItem[];
  allAssetItems: ReportFlaggedItem[];
  assetInvestmentTotal: number | null;
  monthlyRunningCost: number;
  cyberScore: {
    percentage: number;
    displayScore: number;
    displayMax: number;
    overallPoints: number;
    totalPoints: number;
    answeredCount: number;
    questionCount: number;
    bonusPoints: number;
    maxBonusPoints: number;
    sections: ReportSectionScore[];
  };
  questionnaireAnswers: ReportQuestionnaireAnswer[];
  brilliantBasics: ReportBrilliantBasic[];
  backupDr?: BackupDrStatus[];
  totalDataToBackUpTb?: number | null;
  projects: ReportProject[];
  estateTotals: ReportEstateTotals;
  activeProjectCount: number;
  migrationHeadlines?: MigrationReadinessHeadline[];
  budgetReport?: BudgetReport;
  acronisProject?: AcronisProjectReport;
  microsoftProject?: MicrosoftProjectReport;
  cyberEssentialsReadiness?: CyberEssentialsReadinessSummary | null;
  siteRollups?: ReportSiteRollup[];
  initialSections?: Partial<Record<FullAuditReportSectionKey, boolean>>;
  hideSectionPicker?: boolean;
  hideExecutiveCategorySummary?: boolean;
  strategyFindings?: AssetSectionStrategyFindings;
}

export type FullAuditReportSectionKey =
  | "executiveOverview"
  | "multiSiteRollup"
  | "data-infra"
  | "network"
  | "client-compute"
  | "software"
  | "cyber"
  | "microsoftMigration"
  | "googleMigration"
  | "vctoQuestionnaire"
  | "frameworkAlignment"
  | "recommendedProjects"
  | "roadmap"
  | "budget"
  | "acronis"
  | "microsoft"
  | "cyberEssentials"
  | "brilliantBasicsBackupDr"
  | "summaryRecommendations"
  | "vctoSummaryAppendix"
  | "alignmentAppendix"
  | "pricebookAppendix";
