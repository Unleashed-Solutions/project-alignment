import { ProjectTaskOrigin, TaskStatus } from "@prisma/client";
import { CYBER_QUESTIONNAIRE, QUESTIONNAIRE_SECTIONS } from "@/lib/cyber-questionnaire";
import { prisma } from "@/lib/prisma";

export interface CyberRemediationProgressItem {
  key: string;
  question: string;
  section: string;
  score: number | null;
  status: "not-actioned" | "in-project" | "pending-rescore" | "resolved";
  projectName: string | null;
}

export interface CyberRemediationProgress {
  totalQuestions: number;
  weakQuestionCount: number;
  notActioned: CyberRemediationProgressItem[];
  inProject: CyberRemediationProgressItem[];
  pendingRescore: CyberRemediationProgressItem[];
  resolved: CyberRemediationProgressItem[];
  notScoredCount: number;
}

function sectionLabel(sectionSlug: string) {
  return QUESTIONNAIRE_SECTIONS.find((section) => section.slug === sectionSlug)?.label ?? sectionSlug;
}

export async function getCyberRemediationProgress(
  clientId: string,
  siteId: string | null,
  answers: { questionKey: string; score: number | null }[]
): Promise<CyberRemediationProgress> {
  const answerByKey = new Map(answers.map((answer) => [answer.questionKey, answer.score]));
  const projectTasks = await prisma.projectTask.findMany({
    where: {
      origin: ProjectTaskOrigin.CYBER_QUESTIONNAIRE,
      sourceItemId: { not: null },
      project: { clientId, siteId },
    },
    select: {
      sourceItemId: true,
      status: true,
      project: { select: { name: true } },
    },
  });
  const tasksByQuestion = projectTasks.reduce((map, task) => {
    if (!task.sourceItemId) return map;
    const tasks = map.get(task.sourceItemId) ?? [];
    tasks.push(task);
    map.set(task.sourceItemId, tasks);
    return map;
  }, new Map<string, typeof projectTasks>());

  const progress: CyberRemediationProgress = {
    totalQuestions: CYBER_QUESTIONNAIRE.length,
    weakQuestionCount: 0,
    notActioned: [],
    inProject: [],
    pendingRescore: [],
    resolved: [],
    notScoredCount: 0,
  };

  for (const question of CYBER_QUESTIONNAIRE) {
    const score = answerByKey.get(question.key) ?? null;
    if (score == null) {
      progress.notScoredCount += 1;
      continue;
    }

    const tasks = tasksByQuestion.get(question.key) ?? [];
    const projectName = tasks[0]?.project.name ?? null;
    const baseItem = {
      key: question.key,
      question: question.question,
      section: sectionLabel(question.section),
      score,
      projectName,
    };

    if (score >= 4) {
      progress.resolved.push({ ...baseItem, status: "resolved" });
      continue;
    }

    progress.weakQuestionCount += 1;
    if (tasks.some((task) => task.status === TaskStatus.DONE)) {
      progress.pendingRescore.push({ ...baseItem, status: "pending-rescore" });
    } else if (tasks.length > 0) {
      progress.inProject.push({ ...baseItem, status: "in-project" });
    } else {
      progress.notActioned.push({ ...baseItem, status: "not-actioned" });
    }
  }

  return progress;
}
