import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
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

export function buildKickoffSite(options: BuildSiteOptions): BuildSiteResult {
  const validation = validateKickoffFile(options.inputPath, {
    allowDraft: options.allowDraft,
  });

  if (!validation.ok || !validation.bundle) {
    return {
      validation,
      outputDir: resolve(options.outputDir),
      files: [],
    };
  }

  const outputDir = resolve(options.outputDir);
  mkdirSync(outputDir, { recursive: true });

  const writtenFiles: string[] = [];
  const dataPath = join(outputDir, "kickoff.json");
  writeFileSync(dataPath, `${JSON.stringify(validation.bundle, null, 2)}\n`, "utf8");
  writtenFiles.push(dataPath);

  for (const asset of SITE_ASSETS) {
    const src = join(SITE_TEMPLATE_DIR, asset);
    const dest = join(outputDir, asset);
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
  const result = buildKickoffSite({ inputPath, outputDir, allowDraft });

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
