import * as z from "zod";
import {
  kickoffDocumentSchema,
  type ValidationIssue,
} from "../../../../src/domain/document";
import { validateForPublication } from "../../../../src/domain/publication";

const BIDI_OR_INVISIBLE_REGEX = /[\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF]/;
const SINGLE_LINE_CONTROL_REGEX = /[\x00-\x1F\x7F]|\u001B\[[0-9;]*[A-Za-z]/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;
const RISKY_SHELL_PATTERNS: readonly { pattern: RegExp; reason: string }[] = [
  {
    pattern: /\b(?:curl|wget)\b[^\n|]*\|\s*(?:ba|z|da)?sh\b/i,
    reason: "不可包含直接從網路下載並透過管線執行 shell 的指令（如 curl ... | sh）。",
  },
  {
    pattern: /\b(?:powershell|pwsh)\b[^\n]*-(?:e|enc|encodedcommand)\b/i,
    reason: "不可包含經過編碼的 PowerShell 執行參數（-EncodedCommand）。",
  },
  {
    pattern: /\bbase64\b[^\n|]*-d\b[^\n|]*\|\s*(?:ba|z|da)?sh\b/i,
    reason: "不可包含解碼後直接送進 shell 執行的指令。",
  },
];

const nonEmptyText = z.string().trim().min(1, "不可為空。").max(200, "長度不可超過 200 字元。");

const optionalHttpUrl = z.string().trim().max(2048, "網址過長。").refine((value) => {
  if (!value) return true;
  if (SINGLE_LINE_CONTROL_REGEX.test(value) || BIDI_OR_INVISIBLE_REGEX.test(value)) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (parsed.username || parsed.password) return false;
    return true;
  } catch {
    return false;
  }
}, "必須是有效的 http:// 或 https:// 網址（不含帳密與控制字元），或留空。");

function isSafeRefOrUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > 2048) return false;
  if (SINGLE_LINE_CONTROL_REGEX.test(trimmed) || BIDI_OR_INVISIBLE_REGEX.test(trimmed)) return false;

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
      if (parsed.username || parsed.password) return false;
      return true;
    } catch {
      return false;
    }
  }

  // Repo-relative path: disallow absolute paths, backslashes, or parent traversal.
  if (trimmed.startsWith("/") || trimmed.startsWith("\\") || trimmed.includes("\\")) return false;
  const segments = trimmed.split("/");
  return !segments.some((segment) => segment === "..");
}

const conceptSchema = z.strictObject({
  conceptKey: z.string().trim().min(1, "不可為空。").max(64, "長度不可超過 64 字元。"),
  title: nonEmptyText,
  decisionId: z.string().trim().min(1, "不可為空。").max(64, "長度不可超過 64 字元。"),
  explanation: z.string().trim().min(1, "不可為空。").max(2000, "長度不可超過 2000 字元。"),
  exercise: z.string().trim().min(1, "不可為空。").max(2000, "長度不可超過 2000 字元。"),
  reference: optionalHttpUrl,
});

export const kickoffSiteMetaSchema = z.strictObject({
  projectName: nonEmptyText,
  tagline: z.string().max(400, "長度不可超過 400 字元。").default(""),
  version: z.string().trim().min(1, "不可為空。").max(64, "長度不可超過 64 字元。"),
  updatedAt: z
    .string()
    .trim()
    .regex(ISO_DATE_REGEX, "日期格式須為 YYYY-MM-DD 或 ISO-8601。"),
  lead: nonEmptyText,
  repoUrl: optionalHttpUrl.default(""),
  feedbackUrl: optionalHttpUrl.default(""),
  draft: z.boolean().optional(),
});

export const kickoffSiteBundleSchema = z.strictObject({
  meta: kickoffSiteMetaSchema,
  document: kickoffDocumentSchema,
  concepts: z.array(conceptSchema).max(50, "最多 50 筆相鄰概念。").default([]),
});

export type KickoffSiteBundle = z.infer<typeof kickoffSiteBundleSchema>;

export interface BundleValidationOptions {
  allowDraft?: boolean;
}

function checkStringsForBidi(value: unknown, path: string, issues: ValidationIssue[], depth = 0): void {
  if (depth > 32) return;
  if (typeof value === "string") {
    if (BIDI_OR_INVISIBLE_REGEX.test(value)) {
      issues.push({
        code: "INVALID_DOCUMENT",
        path,
        message: "包含隱藏控制字元或 Unicode 雙向覆寫字元（BiDi/zero-width），請移除。",
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => checkStringsForBidi(item, `${path}[${index}]`, issues, depth + 1));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      checkStringsForBidi(nested, `${path}.${key}`, issues, depth + 1);
    }
  }
}

function checkCommandField(value: string, path: string, issues: ValidationIssue[], singleLine: boolean): void {
  if (singleLine && SINGLE_LINE_CONTROL_REGEX.test(value)) {
    issues.push({
      code: "INVALID_DOCUMENT",
      path,
      message: "單行指令欄位不可包含換行、ANSI 轉義碼或其他控制字元。",
    });
  }
  for (const { pattern, reason } of RISKY_SHELL_PATTERNS) {
    if (pattern.test(value)) {
      issues.push({
        code: "INVALID_DOCUMENT",
        path,
        message: reason,
      });
    }
  }
}

export function validateKickoffBundleSchema(
  input: unknown,
  options: BundleValidationOptions = {},
): { bundle: KickoffSiteBundle | null; issues: ValidationIssue[] } {
  const parsed = kickoffSiteBundleSchema.safeParse(input);
  if (!parsed.success) {
    const issues: ValidationIssue[] = parsed.error.issues.map((issue) => ({
      code: "INVALID_DOCUMENT",
      path: issue.path.reduce<string>(
        (path, part) => (typeof part === "number" ? `${path}[${part}]` : `${path}.${String(part)}`),
        "kickoff",
      ),
      message: issue.message,
    }));
    return { bundle: null, issues };
  }

  const bundle = parsed.data;
  const domainIssues = validateForPublication(bundle.document);
  const filteredDomainIssues = options.allowDraft
    ? domainIssues.filter(
        (issue) => issue.code !== "TECHNOLOGY_PENDING" && issue.code !== "REQUIRED_FIELD",
      )
    : domainIssues;

  const issues: ValidationIssue[] = filteredDomainIssues.map((issue) => ({
    ...issue,
    path: `kickoff.${issue.path}`,
  }));

  checkStringsForBidi(bundle, "kickoff", issues);

  // Command & terminal injection guardrails
  if (bundle.document.scenario.verification) {
    checkCommandField(
      bundle.document.scenario.verification,
      "kickoff.document.scenario.verification",
      issues,
      true,
    );
  }

  // Bounds & safe ref checks on document fields
  const { architecture, workRoles, technologyDecisions, tasks, template } = bundle.document;
  if (architecture.nodes.length > 100) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.architecture.nodes", message: "架構節點最多 100 筆。" });
  }
  if (architecture.edges.length > 200) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.architecture.edges", message: "架構連線最多 200 筆。" });
  }
  if (workRoles.length > 50) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.workRoles", message: "工程角色最多 50 筆。" });
  }
  if (technologyDecisions.length > 100) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.technologyDecisions", message: "技術決策最多 100 筆。" });
  }
  if (tasks.length > 100) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.tasks", message: "任務最多 100 筆。" });
  }

  technologyDecisions.forEach((decision, dIdx) => {
    if (!isSafeRefOrUrl(decision.setupRef)) {
      issues.push({
        code: "INVALID_DOCUMENT",
        path: `kickoff.document.technologyDecisions[${dIdx}].setupRef`,
        message: "setupRef 須為安全的相對路徑（不可含 ..）或 http(s) 網址。",
      });
    }
    decision.sourceRefs.forEach((ref, rIdx) => {
      if (!isSafeRefOrUrl(ref)) {
        issues.push({
          code: "INVALID_DOCUMENT",
          path: `kickoff.document.technologyDecisions[${dIdx}].sourceRefs[${rIdx}]`,
          message: "sourceRefs 須為安全的相對路徑（不可含 ..）或 http(s) 網址。",
        });
      }
    });
    decision.prerequisites.forEach((step, pIdx) => {
      checkCommandField(
        step,
        `kickoff.document.technologyDecisions[${dIdx}].prerequisites[${pIdx}]`,
        issues,
        false,
      );
    });
  });

  if (template && !isSafeRefOrUrl(template.quickstartRef)) {
    issues.push({
      code: "INVALID_DOCUMENT",
      path: "kickoff.document.template.quickstartRef",
      message: "quickstartRef 須為安全的相對路徑（不可含 ..）或 http(s) 網址。",
    });
  }

  const decisionIds = new Set(technologyDecisions.map((decision) => decision.id));
  const seenConcepts = new Set<string>();
  bundle.concepts.forEach((concept, index) => {
    if (seenConcepts.has(concept.conceptKey)) {
      issues.push({
        code: "DUPLICATE_ID",
        path: `kickoff.concepts[${index}].conceptKey`,
        message: `重複的 conceptKey「${concept.conceptKey}」。`,
      });
    }
    seenConcepts.add(concept.conceptKey);

    if (!decisionIds.has(concept.decisionId)) {
      issues.push({
        code: "UNKNOWN_REFERENCE",
        path: `kickoff.concepts[${index}].decisionId`,
        message: `找不到對應的技術決策「${concept.decisionId}」。`,
      });
    }
  });

  return { bundle, issues };
}
