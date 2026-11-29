import * as z from "zod";

const workRoleSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  responsibility: z.string(),
});

const architectureNodeSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  description: z.string(),
});

const architectureEdgeSchema = z.strictObject({
  id: z.string(),
  fromNodeId: z.string(),
  toNodeId: z.string(),
  label: z.string(),
});

const technologyDecisionSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  status: z.enum(["proposed", "accepted", "superseded"]),
  ownerRoleId: z.string(),
  rationale: z.string(),
  sourceRefs: z.array(z.string()),
  openQuestion: z.string(),
  prerequisites: z.array(z.string()),
  setupRef: z.string(),
});

const taskSchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  ownerRoleId: z.string(),
  nodeId: z.string(),
  dependsOnIds: z.array(z.string()),
  requiredDecisionIds: z.array(z.string()),
  acceptance: z.string(),
});

export const kickoffDocumentSchema = z.strictObject({
  summary: z.strictObject({
    problem: z.string(),
    targetUsers: z.string(),
    constraints: z.string(),
    mvpScope: z.string(),
    outOfScope: z.string(),
  }),
  scenario: z.strictObject({
    scenarioId: z.string(),
    input: z.string(),
    expectedOutcome: z.string(),
    verification: z.string(),
  }),
  architecture: z.strictObject({
    nodes: z.array(architectureNodeSchema),
    edges: z.array(architectureEdgeSchema),
    primaryFlow: z.array(z.string()),
  }),
  workRoles: z.array(workRoleSchema),
  technologyDecisions: z.array(technologyDecisionSchema),
  tasks: z.array(taskSchema),
  template: z.strictObject({
    templateId: z.string(),
    pinnedRef: z.string(),
    quickstartRef: z.string(),
    scenarioId: z.string(),
  }).nullable(),
});

export type KickoffDocument = z.infer<typeof kickoffDocumentSchema>;
export type AcceptanceScenario = KickoffDocument["scenario"];
export type WorkRole = z.infer<typeof workRoleSchema>;
export type TechnologyDecision = z.infer<typeof technologyDecisionSchema>;
export type KickoffTask = z.infer<typeof taskSchema>;

export type ValidationCode =
  | "INVALID_DOCUMENT"
  | "REQUIRED_FIELD"
  | "DUPLICATE_ID"
  | "UNKNOWN_REFERENCE"
  | "DISCONNECTED_FLOW"
  | "CYCLIC_DEPENDENCY"
  | "TECHNOLOGY_PENDING";

export interface ValidationIssue {
  code: ValidationCode;
  path: string;
  message: string;
}

export class DocumentValidationError extends Error {
  readonly code = "DOCUMENT_VALIDATION_FAILED";

  constructor(readonly issues: readonly ValidationIssue[]) {
    super(issues.map(({ path, message }) => `${path}：${message}`).join("\n"));
    this.name = "DocumentValidationError";
  }
}

export function parseKickoffDocument(input: unknown): KickoffDocument {
  const result = kickoffDocumentSchema.safeParse(input);

  if (!result.success) {
    const issues: ValidationIssue[] = result.error.issues.map((issue) => ({
      code: "INVALID_DOCUMENT",
      path: issue.path.reduce<string>(
        (path, part) => typeof part === "number" ? `${path}[${part}]` : `${path}.${String(part)}`,
        "document",
      ),
      message: issue.message,
    }));

    throw new DocumentValidationError(issues);
  }

  return result.data;
}

export function emptyKickoffDocument(): KickoffDocument {
  return {
    summary: {
      problem: "",
      targetUsers: "",
      constraints: "",
      mvpScope: "",
      outOfScope: "",
    },
    scenario: { scenarioId: "", input: "", expectedOutcome: "", verification: "" },
    architecture: { nodes: [], edges: [], primaryFlow: [] },
    workRoles: [],
    technologyDecisions: [],
    tasks: [],
    template: null,
  };
}
