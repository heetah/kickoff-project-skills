import { copyFileSync, existsSync, lstatSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, parse, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateKickoffFile, type KickoffValidationResult } from "./validate-kickoff";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SITE_TEMPLATE_DIR = resolve(__dirname, "..", "resources", "site");
const SITE_ASSETS = ["index.html", "style.css", "app.js"] as const;

export interface BuildSiteOptions {
  inputPath: string;
  outputDir: string;
  allowDraft?: boolean;
}

export interface BuildSiteResult {
  validation: KickoffValidationResult;
  outputDir: string;
  files: string[];
}

function assertNoSymlinkAncestors(targetPath: string): void {
  const { root } = parse(targetPath);
  const rel = relative(root, targetPath);
  const parts = rel ? rel.split(sep).filter(Boolean) : [];
  let current = root;

  for (const part of parts) {
    current = join(current, part);
    if (!existsSync(current)) break;
    if (lstatSync(current).isSymbolicLink()) {
      throw new Error(`輸出路徑包含符號連結（symlink），已拒絕寫入：${current}`);
    }
  }
}

function assertSafeOutputTarget(inputPath: string, outputDir: string): void {
  const resolvedInput = resolve(inputPath);
  const resolvedOutput = resolve(outputDir);
  const segments = resolvedOutput.split(sep).filter(Boolean);

  if (segments.includes(".git")) {
    throw new Error("禁止將靜態網站輸出到 .git 目錄內。");
  }

  assertNoSymlinkAncestors(resolvedOutput);

  const realTemplateDir = realpathSync(SITE_TEMPLATE_DIR);
  if (resolvedOutput === realTemplateDir || resolvedOutput === SITE_TEMPLATE_DIR) {
    throw new Error("禁止將輸出目錄指向 Skill 內建模板目錄。");
  }

  if (join(resolvedOutput, "kickoff.json") === resolvedInput) {
    throw new Error("輸出目錄內的 kickoff.json 會覆蓋原始輸入檔案，請指定其他輸出目錄。");
  }
}

function assertDestinationNotSymlink(filePath: string): void {
  if (existsSync(filePath) && lstatSync(filePath).isSymbolicLink()) {
    throw new Error(`目標檔案是符號連結（symlink），已拒絕覆寫：${filePath}`);
  }
}

export function buildKickoffSite(options: BuildSiteOptions): BuildSiteResult {
  const outputDir = resolve(options.outputDir);
  assertSafeOutputTarget(options.inputPath, outputDir);

  const validation = validateKickoffFile(options.inputPath, {
    allowDraft: options.allowDraft,
  });

  if (!validation.ok || !validation.bundle) {
    return {
      validation,
      outputDir,
      files: [],
    };
  }

  mkdirSync(outputDir, { recursive: true });
  assertNoSymlinkAncestors(outputDir);

  const bundleToWrite = options.allowDraft
    ? {
        ...validation.bundle,
        meta: { ...validation.bundle.meta, draft: true },
      }
    : validation.bundle;

  const writtenFiles: string[] = [];
  const dataPath = join(outputDir, "kickoff.json");
  assertDestinationNotSymlink(dataPath);
  writeFileSync(dataPath, `${JSON.stringify(bundleToWrite, null, 2)}\n`, "utf8");
  writtenFiles.push(dataPath);

  for (const asset of SITE_ASSETS) {
    const src = join(SITE_TEMPLATE_DIR, asset);
    const dest = join(outputDir, asset);
    assertDestinationNotSymlink(dest);
    copyFileSync(src, dest);
    writtenFiles.push(dest);
  }

  return {
    validation,
    outputDir,
    files: writtenFiles,
  };
}

function runCli(): void {
  const args = process.argv.slice(2);
  const allowDraft = args.includes("--allow-draft");
  const positional = args.filter((arg) => !arg.startsWith("--"));

  if (positional.length < 2) {
    console.error("用法：npx tsx build-site.ts <kickoff.json> <output-dir> [--allow-draft]");
    process.exit(1);
  }

  const [inputPath, outputDir] = positional;
  let result: BuildSiteResult;
  try {
    result = buildKickoffSite({ inputPath, outputDir, allowDraft });
  } catch (error) {
    console.error(`安全檢查未通過：${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }

  if (!result.validation.ok) {
    for (const finding of result.validation.secrets) {
      console.error(`  - [${finding.rule}] ${finding.path}: ${finding.message}`);
    }
    for (const issue of result.validation.issues) {
      console.error(`  - [${issue.code}] ${issue.path}: ${issue.message}`);
    }
    process.exit(1);
  }

  console.log(`已產出 Kickoff 靜態網站至：${result.outputDir}`);
  for (const file of result.files) {
    console.log(`  - ${file}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
