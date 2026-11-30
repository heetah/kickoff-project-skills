import { lstatSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { validateKickoffBundleSchema } from "./schema.mjs";
import { scanForSecrets } from "./secret-scan.mjs";

const MAX_INPUT_BYTES = 1024 * 1024; // 1 MiB
const FORBIDDEN_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function validateKickoffData(input, options = {}) {
  const secrets = scanForSecrets(input);
  const { bundle, issues } = validateKickoffBundleSchema(input, options);

  return {
    ok: bundle !== null && issues.length === 0 && secrets.length === 0,
    bundle,
    issues,
    secrets,
  };
}

export function validateKickoffFile(filePath, options = {}) {
  const absolutePath = resolve(filePath);
  const linkStat = lstatSync(absolutePath);
  if (linkStat.isSymbolicLink()) {
    return {
      ok: false,
      bundle: null,
      issues: [
        {
          code: "INVALID_DOCUMENT",
          path: "kickoff",
          message: "拒絕讀取符號連結（symlink）作為 kickoff.json 輸入來源。",
        },
      ],
      secrets: [],
    };
  }

  const fileStat = statSync(absolutePath);
  if (fileStat.size > MAX_INPUT_BYTES) {
    return {
      ok: false,
      bundle: null,
      issues: [
        {
          code: "INVALID_DOCUMENT",
          path: "kickoff",
          message: `輸入檔案過大（${fileStat.size} bytes），上限為 ${MAX_INPUT_BYTES} bytes。`,
        },
      ],
      secrets: [],
    };
  }

  const raw = readFileSync(absolutePath, "utf8");
  let parsed;
  let hasForbiddenKey = false;
  try {
    parsed = JSON.parse(raw, (key, value) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        hasForbiddenKey = true;
      }
      return value;
    });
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

  if (hasForbiddenKey) {
    return {
      ok: false,
      bundle: null,
      issues: [
        {
          code: "INVALID_DOCUMENT",
          path: "kickoff",
          message: "JSON 包含不允許的保留屬性名稱（__proto__ / constructor / prototype）。",
        },
      ],
      secrets: [],
    };
  }

  return validateKickoffData(parsed, options);
}

function runCli() {
  const args = process.argv.slice(2);
  const allowDraft = args.includes("--allow-draft");
  const positional = args.filter((arg) => !arg.startsWith("--"));

  if (positional.length < 1) {
    console.error("Usage: node validate-kickoff.mjs <kickoff.json> [--allow-draft]");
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
