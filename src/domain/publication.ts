import * as z from "zod";
import type { KickoffDocument, KickoffTask, ValidationCode, ValidationIssue } from "./document";

export const kickoffLocaleSchema = z.enum(["en", "zh-TW"]);
export type KickoffLocale = z.infer<typeof kickoffLocaleSchema>;

export const kickoffChannelSchema = z.strictObject({
  label: z.string().min(1).max(80),
  url: z.string().min(1).max(2048),
});
export type KickoffChannel = z.infer<typeof kickoffChannelSchema>;

export const kickoffChangelogEntrySchema = z.strictObject({
  version: z.string().min(1).max(64),
  date: z.string().min(1).max(64),
  summary: z.string().min(1).max(1000),
});
export type KickoffChangelogEntry = z.infer<typeof kickoffChangelogEntrySchema>;

export const kickoffMetaSchema = z.strictObject({
  projectName: z.string().min(1).max(200),
  tagline: z.string().max(400).optional(),
  version: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
  lead: z.string().min(1).max(200),
  repoUrl: z.string().max(2048).optional(),
  feedbackUrl: z.string().max(2048).optional(),
  draft: z.boolean().optional(),
  locale: kickoffLocaleSchema.optional(),
  repoBranch: z.string().max(120).optional(),
  workflow: z.string().max(1000).optional(),
  channels: z.array(kickoffChannelSchema).max(10).optional(),
  changelog: z.array(kickoffChangelogEntrySchema).max(30).optional(),
});
export type KickoffMeta = z.infer<typeof kickoffMetaSchema>;

export type PublicationDocument = Omit<KickoffDocument, "template"> & {
  template?: KickoffDocument["template"];
};

export interface KickoffConcept {
  conceptKey: string;
  title: string;
  decisionId: string;
  explanation: string;
  exercise: string;
  reference?: string;
}

export interface KickoffBundle {
  meta: KickoffMeta;
  document: PublicationDocument;
  concepts?: KickoffConcept[];
}

function cyclicTaskIds(tasks: Map<string, KickoffTask>): string[] {
  const outstandingCount = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  const ready: string[] = [];

  for (const [id, task] of tasks) {
    const dependencies = new Set(task.dependsOnIds.filter((dependency) => tasks.has(dependency)));
    outstandingCount.set(id, dependencies.size);
    if (dependencies.size === 0) {
      ready.push(id);
    }

    for (const dependency of dependencies) {
      const related = dependents.get(dependency) ?? [];
      related.push(id);
      dependents.set(dependency, related);
    }
  }

  // Only tasks in or depending on a cycle remain after processing ready tasks.
  for (const readyId of ready) {
    outstandingCount.delete(readyId);
    for (const dependentId of dependents.get(readyId) ?? []) {
      const remaining = (outstandingCount.get(dependentId) ?? 0) - 1;
      outstandingCount.set(dependentId, remaining);
      if (remaining === 0) {
        ready.push(dependentId);
      }
    }
  }

  return [...outstandingCount.keys()];
}

export function validateForPublication(document: PublicationDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { summary, scenario, architecture, workRoles, technologyDecisions, tasks, template } = document;

  function issue(code: ValidationCode, path: string, message: string) {
    issues.push({ code, path, message });
  }

  function requireText(value: string, path: string) {
    if (!value.trim()) {
      issue("REQUIRED_FIELD", path, "請填寫此欄位。");
    }
  }

  function requireItems(items: readonly unknown[], path: string) {
    if (items.length === 0) {
      issue("REQUIRED_FIELD", path, "請至少新增一筆。");
    }
  }

  function indexIds<T extends { id: string }>(items: readonly T[], path: string) {
    const index = new Map<string, T>();

    items.forEach((item, position) => {
      const idPath = `${path}[${position}].id`;
      requireText(item.id, idPath);
      if (index.has(item.id)) {
        issue("DUPLICATE_ID", idPath, `同一清單已有識別碼 ${item.id}。`);
      } else if (item.id.trim()) {
        index.set(item.id, item);
      }
    });

    return index;
  }

  function checkReference<T>(index: Map<string, T>, id: string, path: string): T | undefined {
    const value = index.get(id);
    if (!value) {
      issue("UNKNOWN_REFERENCE", path, `找不到引用的識別碼 ${id || "（空白）"}。`);
    }
    return value;
  }

  requireText(summary.problem, "summary.problem");
  requireText(summary.targetUsers, "summary.targetUsers");
  requireText(summary.mvpScope, "summary.mvpScope");

  for (const [field, value] of Object.entries(scenario)) {
    requireText(value, `scenario.${field}`);
  }

  requireItems(workRoles, "workRoles");
  requireItems(architecture.nodes, "architecture.nodes");
  requireItems(tasks, "tasks");

  const rolesById = indexIds(workRoles, "workRoles");
  const nodesById = indexIds(architecture.nodes, "architecture.nodes");
  const edgesById = indexIds(architecture.edges, "architecture.edges");
  const decisionsById = indexIds(technologyDecisions, "technologyDecisions");
  const tasksById = indexIds(tasks, "tasks");

  workRoles.forEach((role, position) => {
    requireText(role.name, `workRoles[${position}].name`);
    requireText(role.responsibility, `workRoles[${position}].responsibility`);
  });

  architecture.nodes.forEach((node, position) => {
    requireText(node.name, `architecture.nodes[${position}].name`);
  });

  architecture.edges.forEach((edge, position) => {
    const path = `architecture.edges[${position}]`;
    checkReference(nodesById, edge.fromNodeId, `${path}.fromNodeId`);
    checkReference(nodesById, edge.toNodeId, `${path}.toNodeId`);
    requireText(edge.label, `${path}.label`);
  });

  if (architecture.edges.length > 0 || architecture.nodes.length > 1) {
    requireItems(architecture.primaryFlow, "architecture.primaryFlow");
  }

  let previousDestination: string | undefined;
  architecture.primaryFlow.forEach((edgeId, position) => {
    const path = `architecture.primaryFlow[${position}]`;
    const edge = checkReference(edgesById, edgeId, path);
    if (edge && previousDestination !== undefined && edge.fromNodeId !== previousDestination) {
      issue("DISCONNECTED_FLOW", path, "主流程的起點須接到上一條邊的終點。");
    }
    previousDestination = edge?.toNodeId;
  });

  technologyDecisions.forEach((decision, position) => {
    const path = `technologyDecisions[${position}]`;
    requireText(decision.name, `${path}.name`);
    checkReference(rolesById, decision.ownerRoleId, `${path}.ownerRoleId`);

    if (decision.status === "accepted") {
      requireText(decision.rationale, `${path}.rationale`);
      requireText(decision.setupRef, `${path}.setupRef`);
    }
    if (decision.status === "proposed") {
      requireText(decision.openQuestion, `${path}.openQuestion`);
    }
  });

  tasks.forEach((task, position) => {
    const path = `tasks[${position}]`;
    requireText(task.title, `${path}.title`);
    requireText(task.acceptance, `${path}.acceptance`);
    checkReference(rolesById, task.ownerRoleId, `${path}.ownerRoleId`);
    checkReference(nodesById, task.nodeId, `${path}.nodeId`);

    task.dependsOnIds.forEach((id, index) => {
      checkReference(tasksById, id, `${path}.dependsOnIds[${index}]`);
    });

    task.requiredDecisionIds.forEach((id, index) => {
      const decisionPath = `${path}.requiredDecisionIds[${index}]`;
      const decision = checkReference(decisionsById, id, decisionPath);
      if (decision && decision.status !== "accepted") {
        issue("TECHNOLOGY_PENDING", decisionPath, `必要技術 ${decision.name} 須已採用。`);
      }
    });
  });

  const blockedByCycles = cyclicTaskIds(tasksById);
  if (blockedByCycles.length > 0) {
    issue("CYCLIC_DEPENDENCY", "tasks", `下列任務受循環依賴阻擋：${blockedByCycles.join("、")}。`);
  }

  if (template) {
    requireText(template.templateId, "template.templateId");
    requireText(template.pinnedRef, "template.pinnedRef");
    requireText(template.quickstartRef, "template.quickstartRef");
    requireText(template.scenarioId, "template.scenarioId");
    if (template.scenarioId && template.scenarioId !== scenario.scenarioId) {
      issue("UNKNOWN_REFERENCE", "template.scenarioId", "模板須支援目前的驗收情境。");
    }
  }

  return issues;
}
