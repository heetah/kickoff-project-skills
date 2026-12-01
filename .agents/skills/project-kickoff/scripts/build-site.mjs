import { createHash } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, parse, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateKickoffFile } from "./validate-kickoff.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SITE_TEMPLATE_DIR = resolve(__dirname, "..", "resources", "site");
const SITE_ASSETS = ["index.html", "style.css", "app.js"];

export class SecurityError extends Error {
  constructor(message) {
    super(message);
    this.name = "SecurityError";
  }
}

export function serializeForInlineScript(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function assertNoSymlinkAncestors(targetPath) {
  const { root } = parse(targetPath);
  const rel = relative(root, targetPath);
  const parts = rel ? rel.split(sep).filter(Boolean) : [];
  let current = root;

  for (const part of parts) {
    current = join(current, part);
    if (!existsSync(current)) break;
    if (lstatSync(current).isSymbolicLink()) {
      throw new SecurityError(`輸出路徑包含符號連結（symlink），已拒絕寫入：${current}`);
    }
  }
}

function assertSafeOutputTarget(inputPath, outputDir) {
  const resolvedInput = resolve(inputPath);
  const resolvedOutput = resolve(outputDir);
  const segments = resolvedOutput.split(sep).filter(Boolean);

  if (segments.includes(".git")) {
    throw new SecurityError("禁止將靜態網站輸出到 .git 目錄內。");
  }

  assertNoSymlinkAncestors(resolvedOutput);

  const realTemplateDir = realpathSync(SITE_TEMPLATE_DIR);
  if (resolvedOutput === realTemplateDir || resolvedOutput === SITE_TEMPLATE_DIR) {
    throw new SecurityError("禁止將輸出目錄指向 Skill 內建模板目錄。");
  }

  if (
    join(resolvedOutput, "kickoff.json") === resolvedInput ||
    join(resolvedOutput, "index.html") === resolvedInput ||
    join(resolvedOutput, "kickoff-data.js") === resolvedInput
  ) {
    throw new SecurityError("輸出目錄內的檔案會覆蓋原始輸入檔案，請指定其他輸出目錄。");
  }
}

function assertDestinationNotSymlink(filePath) {
  try {
    if (lstatSync(filePath).isSymbolicLink()) {
      throw new SecurityError(`目標檔案是符號連結（symlink），已拒絕覆寫：${filePath}`);
    }
  } catch (error) {
    if (error instanceof SecurityError) throw error;
    if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) {
      throw error;
    }
  }
}

function buildSingleFileHtml(bundle) {
  let html = readFileSync(join(SITE_TEMPLATE_DIR, "index.html"), "utf8");
  const styleCss = readFileSync(join(SITE_TEMPLATE_DIR, "style.css"), "utf8");
  const appJs = readFileSync(join(SITE_TEMPLATE_DIR, "app.js"), "utf8");

  const safeCss = styleCss.replace(/<\/style/gi, "<\\/style");
  const safeJson = serializeForInlineScript(bundle);
  const safeAppJs = appJs.replace(/<\/script/gi, "<\\/script");

  const styleHash = createHash("sha256").update(safeCss, "utf8").digest("base64");
  const scriptHash = createHash("sha256").update(safeAppJs, "utf8").digest("base64");
  const cspContent =
    `default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'sha256-${styleHash}'; ` +
    `connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none';`;

  const cssLinkPattern = /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']\.\/style\.css["'][^>]*>/i;
  if (!cssLinkPattern.test(html)) {
    throw new Error("模板 index.html 缺少 ./style.css 樣式連結。");
  }
  html = html.replace(cssLinkPattern, () => `<style>${safeCss}</style>`);

  html = html.replace(
    /[ \t]*<script\b[^>]*src=["']\.\/kickoff-data\.js["'][^>]*><\/script>\r?\n?/i,
    "",
  );

  const appScriptPattern = /<script\b[^>]*src=["']\.\/app\.js["'][^>]*><\/script>/i;
  if (!appScriptPattern.test(html)) {
    throw new Error("模板 index.html 缺少 ./app.js 腳本標籤。");
  }
  html = html.replace(
    appScriptPattern,
    () =>
      `<script id="kickoff-data" type="application/json">${safeJson}</script>\n  <script>${safeAppJs}</script>`,
  );

  const cspMetaPattern = /<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/i;
  if (!cspMetaPattern.test(html)) {
    throw new Error("模板 index.html 缺少 Content-Security-Policy meta 標籤。");
  }
  html = html.replace(
    cspMetaPattern,
    () => `<meta http-equiv="Content-Security-Policy" content="${cspContent}">`,
  );

  return html;
}

export function buildKickoffSite(options) {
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

  const writtenFiles = [];

  if (options.singleFile) {
    const indexPath = join(outputDir, "index.html");
    assertDestinationNotSymlink(indexPath);
    writeFileSync(indexPath, buildSingleFileHtml(bundleToWrite), "utf8");
    writtenFiles.push(indexPath);
    return {
      validation,
      outputDir,
      files: writtenFiles,
    };
  }

  const dataPath = join(outputDir, "kickoff.json");
  assertDestinationNotSymlink(dataPath);
  writeFileSync(dataPath, `${JSON.stringify(bundleToWrite, null, 2)}\n`, "utf8");
  writtenFiles.push(dataPath);

  const dataScriptPath = join(outputDir, "kickoff-data.js");
  assertDestinationNotSymlink(dataScriptPath);
  writeFileSync(dataScriptPath, `window.__KICKOFF_DATA__ = ${serializeForInlineScript(bundleToWrite)};\n`, "utf8");
  writtenFiles.push(dataScriptPath);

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

function runCli() {
  const args = process.argv.slice(2);
  const allowDraft = args.includes("--allow-draft");
  const singleFile = args.includes("--single-file");
  const positional = args.filter((arg) => !arg.startsWith("--"));

  if (positional.length < 2) {
    console.error("Usage: node build-site.mjs <kickoff.json> <output-dir> [--allow-draft] [--single-file]");
    process.exit(1);
  }

  const [inputPath, outputDir] = positional;
  let result;
  try {
    result = buildKickoffSite({ inputPath, outputDir, allowDraft, singleFile });
  } catch (error) {
    const label = error instanceof SecurityError ? "安全檢查未通過" : "建置過程發生 I/O 或系統錯誤";
    console.error(`${label}：${error instanceof Error ? error.message : String(error)}`);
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
