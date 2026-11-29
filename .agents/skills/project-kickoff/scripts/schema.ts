import * as z from "zod";
import {
  kickoffDocumentSchema,
  type ValidationIssue,
} from "../../../../src/domain/document";
import { validateForPublication } from "../../../../src/domain/publication";

const nonEmptyText = z.string().trim().min(1, "不可為空。");

const optionalHttpUrl = z.string().trim().refine((value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}, "必須是有效的 http:// 或 https:// 網址，或留空。");

const conceptSchema = z.strictObject({
  conceptKey: nonEmptyText,
  title: nonEmptyText,
  decisionId: nonEmptyText,
  explanation: nonEmptyText,
  exercise: nonEmptyText,
  reference: optionalHttpUrl,
});

export const kickoffSiteMetaSchema = z.strictObject({
  projectName: nonEmptyText,
  tagline: z.string().default(""),
  version: nonEmptyText,
  updatedAt: nonEmptyText,
  lead: nonEmptyText,
  repoUrl: optionalHttpUrl.default(""),
  feedbackUrl: optionalHttpUrl.default(""),
});

export const kickoffSiteBundleSchema = z.strictObject({
  meta: kickoffSiteMetaSchema,
  document: kickoffDocumentSchema,
  concepts: z.array(conceptSchema).default([]),
});

export type KickoffSiteBundle = z.infer<typeof kickoffSiteBundleSchema>;

export interface BundleValidationOptions {
  allowDraft?: boolean;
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

  const decisionIds = new Set(bundle.document.technologyDecisions.map((decision) => decision.id));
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
