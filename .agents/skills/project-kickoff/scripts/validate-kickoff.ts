import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ValidationIssue } from "../../../../src/domain/document";
import {
  validateKickoffBundleSchema,
  type BundleValidationOptions,
  type KickoffSiteBundle,
} from "./schema";
import { scanForSecrets, type SecretFinding } from "./secret-scan";

export interface KickoffValidationResult {
  ok: boolean;
  bundle: KickoffSiteBundle | null;
  issues: ValidationIssue[];
  secrets: SecretFinding[];
}

export function validateKickoffData(
  input: unknown,
  options: BundleValidationOptions = {},
): KickoffValidationResult {
  const secrets = scanForSecrets(input);
  const { bundle, issues } = validateKickoffBundleSchema(input, options);

  return {
    ok: bundle !== null && issues.length === 0 && secrets.length === 0,
    bundle,
    issues,
    secrets,
  };
}

export function validateKickoffFile(
  filePath: string,
  options: BundleValidationOptions = {},
): KickoffValidationResult {
  const absolutePath = resolve(filePath);
  const raw = readFileSync(absolutePath, "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    return {
      ok: false,
      bundle: null,
      issues: [
        {
          code: "INVALID_DOCUMENT",
          path: "kickoff",
          message: `JSON 解析失敗：${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      secrets: [],
    };
  }

  return validateKickoffData(parsed, options);
}

function runCli(): void {
  const args = process.argv.slice(2);
  const allowDraft = args.includes("--allow-draft");
  const positional = args.filter((arg) => !arg.startsWith("--"));

  if (positional.length < 1) {
    console.error("用法：npx tsx validate-kickoff.ts <kickoff.json> [--allow-draft]");
    process.exit(1);
  }

  const result = validateKickoffFile(positional[0], { allowDraft });

  if (result.secrets.length > 0) {
    console.error("安全檢查未通過（偵測到疑似敏感資訊）：");
    for (const finding of result.secrets) {
      console.error(`  - [${finding.rule}] ${finding.path}: ${finding.message}`);
    }
  }

  if (result.issues.length > 0) {
    console.error("結構或領域驗證未通過：");
    for (const issue of result.issues) {
      console.error(`  - [${issue.code}] ${issue.path}: ${issue.message}`);
    }
  }

  if (!result.ok) {
    process.exit(1);
  }

  console.log(
    `驗證通過：${result.bundle?.meta.projectName} (${result.bundle?.meta.version})` +
      (allowDraft ? " [draft preview]" : " [ready to publish]"),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
