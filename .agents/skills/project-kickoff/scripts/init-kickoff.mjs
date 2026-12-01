import { existsSync, lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, parse, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { validateKickoffData } from "./validate-kickoff.mjs";

const VALID_LOCALES = new Set(["en", "zh-TW"]);

function assertNoSymlinkAncestors(targetPath) {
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

export function createStarterKickoff({ locale = "en", projectName } = {}) {
  if (!VALID_LOCALES.has(locale)) {
    throw new Error(`不支援的語言代碼「${locale}」，僅接受 "en" 或 "zh-TW"。`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const trimmedName = typeof projectName === "string" ? projectName.trim() : "";

  if (locale === "zh-TW") {
    return {
      meta: {
        projectName: trimmedName || "新專案 Kickoff",
        tagline: "讓每位組員在第一天就對齊目標、首次 Demo 驗收條件、環境前置與初始分工。",
        version: "v0.1.0",
        updatedAt: today,
        lead: "專案負責人",
        repoUrl: "https://github.com/example/my-project",
        feedbackUrl: "https://github.com/example/my-project/issues/new",
        locale: "zh-TW",
        repoBranch: "main",
        workflow: "從 main 建立 feature/<主題> 分支開發，完成驗證後送出 Pull Request 審閱。",
        channels: [
          {
            label: "GitHub Issues",
            url: "https://github.com/example/my-project/issues",
          },
        ],
        changelog: [
          {
            version: "v0.1.0",
            date: today,
            summary: "建立專案 Kickoff 基線文件與首次 Demo 驗收規格。",
          },
        ],
      },
      document: {
        summary: {
          problem: "團隊需要可重現的最小可驗證路徑，在功能各自擴展前先對齊介面契約與驗收方式。",
          targetUsers: "核心開發、整合與驗證組員",
          constraints: "使用無依賴或已固定版本的開發環境與合成測試資料，不把真實憑證寫入儲存庫。",
          mvpScope: "建立最小可執行流程，輸入合成範例資料並通過單行自動化驗收指令。",
          outOfScope: "正式環境部署、效能壓測與非 MVP 進階整合。",
        },
        scenario: {
          scenarioId: "smoke-demo-v1",
          input: "tests/fixtures/sample-input.json 中的合成範例輸入",
          expectedOutcome: "輸出符合契約結構的 JSON 結果，且所有自動化煙霧測試全數通過。",
          verification: "npm test",
        },
        architecture: {
          nodes: [
            {
              id: "input",
              name: "輸入驗證",
              description: "讀取並驗證輸入資料與環境設定。",
            },
            {
              id: "core",
              name: "核心處理",
              description: "執行主要領域邏輯並產生結構化結果。",
            },
            {
              id: "output",
              name: "結果驗收",
              description: "輸出結構化結果並以驗收測試確認契約。",
            },
          ],
          edges: [
            {
              id: "input-to-core",
              fromNodeId: "input",
              toNodeId: "core",
              label: "已驗證的輸入物件",
            },
            {
              id: "core-to-output",
              fromNodeId: "core",
              toNodeId: "output",
              label: "結構化輸出結果",
            },
          ],
          primaryFlow: ["input-to-core", "core-to-output"],
        },
        workRoles: [
          {
            id: "core-dev",
            name: "核心開發",
            responsibility: "實作核心模組、定義輸出資料契約並維護快速啟動說明。",
          },
          {
            id: "verifier",
            name: "整合與驗證",
            responsibility: "在乾淨環境重現首次 Demo、檢查邊界案例並回報環境前置落差。",
          },
        ],
        technologyDecisions: [
          {
            id: "node-runtime",
            name: "Node.js >= 20 執行環境",
            status: "accepted",
            ownerRoleId: "core-dev",
            rationale: "提供一致的跨平台 ESM 腳本與內建測試執行器，減少環境差異。",
            sourceRefs: ["https://nodejs.org/en/docs"],
            openQuestion: "",
            prerequisites: [
              "確認本機已安裝 Node.js 20 以上版本（執行 node --version）",
              "複製專案後在根目錄檢視 README.md 並執行驗收指令",
            ],
            setupRef: "README.md",
          },
        ],
        tasks: [
          {
            id: "implement-smoke-path",
            title: "完成最小煙霧測試路徑與資料契約",
            ownerRoleId: "core-dev",
            nodeId: "core",
            dependsOnIds: [],
            requiredDecisionIds: ["node-runtime"],
            acceptance: "核心流程可處理合成範例資料並產出預期輸出欄位。",
          },
          {
            id: "verify-clean-env",
            title: "在乾淨環境跑通首次 Demo 驗收",
            ownerRoleId: "verifier",
            nodeId: "output",
            dependsOnIds: ["implement-smoke-path"],
            requiredDecisionIds: ["node-runtime"],
            acceptance: "依 README.md 執行 npm test，確認驗收情境通過且無環境前置遺漏。",
          },
        ],
        template: null,
      },
      concepts: [
        {
          conceptKey: "contract-first-smoke-test",
          title: "契約優先與可重現煙霧測試",
          decisionId: "node-runtime",
          explanation: "在實作細節展開前先固定最小輸入與輸出契約，讓開發與驗證組員可以平行推進。",
          exercise: "修改一筆合成輸入欄位並執行驗收測試，確認驗證腳本能明確回報欄位差異。",
          reference: "https://nodejs.org/en/docs",
        },
      ],
    };
  }

  return {
    meta: {
      projectName: trimmedName || "New Project Kickoff",
      tagline: "Align every teammate on project goals, first demo verification, setup prerequisites, and initial tasks on day one.",
      version: "v0.1.0",
      updatedAt: today,
      lead: "Project Lead",
      repoUrl: "https://github.com/example/my-project",
      feedbackUrl: "https://github.com/example/my-project/issues/new",
      locale: "en",
      repoBranch: "main",
      workflow: "Branch feature/<topic> from main, run verification locally, and open a pull request for review.",
      channels: [
        {
          label: "GitHub Issues",
          url: "https://github.com/example/my-project/issues",
        },
      ],
      changelog: [
        {
          version: "v0.1.0",
          date: today,
          summary: "Initial project kickoff baseline and first demo acceptance criteria.",
        },
      ],
    },
    document: {
      summary: {
        problem: "Teammates need a minimal, reproducible end-to-end baseline before parallelizing feature work.",
        targetUsers: "Core developers, integrators, and verification engineers",
        constraints: "Use pinned tool versions and synthetic sample fixtures; never commit real credentials.",
        mvpScope: "Run a single-command smoke scenario on synthetic input and verify the structured output contract.",
        outOfScope: "Production deployment, load testing, and non-MVP integrations.",
      },
      scenario: {
        scenarioId: "smoke-demo-v1",
        input: "Synthetic sample fixture from tests/fixtures/sample-input.json",
        expectedOutcome: "Structured output matching the agreed schema with all automated smoke checks passing.",
        verification: "npm test",
      },
      architecture: {
        nodes: [
          {
            id: "input",
            name: "Input Validation",
            description: "Load and validate synthetic input data and runtime configuration.",
          },
          {
            id: "core",
            name: "Core Processor",
            description: "Execute core domain logic and produce structured output.",
          },
          {
            id: "output",
            name: "Verification Gate",
            description: "Emit structured output and verify contract assertions.",
          },
        ],
        edges: [
          {
            id: "input-to-core",
            fromNodeId: "input",
            toNodeId: "core",
            label: "Validated input payload",
          },
          {
            id: "core-to-output",
            fromNodeId: "core",
            toNodeId: "output",
            label: "Structured result",
          },
        ],
        primaryFlow: ["input-to-core", "core-to-output"],
      },
      workRoles: [
        {
          id: "core-dev",
          name: "Core Developer",
          responsibility: "Implement the core module, maintain the data contract, and document setup steps.",
        },
        {
          id: "verifier",
          name: "Integration & QA",
          responsibility: "Reproduce the first demo in a clean environment and report any setup gaps.",
        },
      ],
      technologyDecisions: [
        {
          id: "node-runtime",
          name: "Node.js >= 20 Runtime",
          status: "accepted",
          ownerRoleId: "core-dev",
          rationale: "Provides consistent cross-platform ESM scripts and built-in test runner support.",
          sourceRefs: ["https://nodejs.org/en/docs"],
          openQuestion: "",
          prerequisites: [
            "Verify Node.js 20 or newer is installed (node --version)",
            "Check out the repository and review README.md before running verification",
          ],
          setupRef: "README.md",
        },
      ],
      tasks: [
        {
          id: "implement-smoke-path",
          title: "Implement minimal smoke path and output contract",
          ownerRoleId: "core-dev",
          nodeId: "core",
          dependsOnIds: [],
          requiredDecisionIds: ["node-runtime"],
          acceptance: "Core pipeline processes synthetic input and emits all required contract fields.",
        },
        {
          id: "verify-clean-env",
          title: "Reproduce first demo in a clean environment",
          ownerRoleId: "verifier",
          nodeId: "output",
          dependsOnIds: ["implement-smoke-path"],
          requiredDecisionIds: ["node-runtime"],
          acceptance: "Run npm test per README.md and confirm all checks pass without undocumented setup steps.",
        },
      ],
      template: null,
    },
    concepts: [
      {
        conceptKey: "contract-first-smoke-test",
        title: "Contract-First Smoke Testing",
        decisionId: "node-runtime",
        explanation: "Locking down a minimal input/output contract early allows engineering and QA tracks to proceed in parallel.",
        exercise: "Modify one field in the synthetic input fixture and re-run verification to confirm the contract check catches it.",
        reference: "https://nodejs.org/en/docs",
      },
    ],
  };
}

export function initKickoffFile(options) {
  if (!options || typeof options.outputPath !== "string" || !options.outputPath.trim()) {
    throw new Error("必須提供有效的 outputPath。");
  }

  const locale = options.locale ?? "en";
  const projectName = options.projectName ?? options.project;
  const force = Boolean(options.force);
  const resolvedPath = resolve(options.outputPath);

  if (resolvedPath.split(sep).filter(Boolean).includes(".git")) {
    throw new Error("禁止將 kickoff.json 寫入 .git 目錄內。");
  }

  assertNoSymlinkAncestors(resolvedPath);

  let existingStat = null;
  try {
    existingStat = lstatSync(resolvedPath);
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) {
      throw error;
    }
  }

  if (existingStat) {
    if (existingStat.isSymbolicLink()) {
      throw new Error(`目標檔案是符號連結（symlink），已拒絕寫入：${resolvedPath}`);
    }
    if (existingStat.isDirectory()) {
      throw new Error(`目標路徑為目錄，無法寫入檔案：${resolvedPath}`);
    }
    if (!force) {
      throw new Error(`目標檔案已存在，若要覆寫請加上 --force：${resolvedPath}`);
    }
  }

  const starter = createStarterKickoff({ locale, projectName });
  const validation = validateKickoffData(starter, { allowDraft: false });
  if (!validation.ok) {
    const details = [
      ...validation.secrets.map((s) => `[${s.rule}] ${s.path}: ${s.message}`),
      ...validation.issues.map((i) => `[${i.code}] ${i.path}: ${i.message}`),
    ].join("; ");
    throw new Error(`產生的初始 kickoff.json 未通過嚴格驗證：${details}`);
  }

  mkdirSync(dirname(resolvedPath), { recursive: true });
  assertNoSymlinkAncestors(resolvedPath);
  writeFileSync(resolvedPath, `${JSON.stringify(starter, null, 2)}\n`, "utf8");

  return {
    outputPath: resolvedPath,
    bundle: validation.bundle,
    validation,
  };
}

function parseCliArgs(args) {
  let outputPath = null;
  let locale = "en";
  let projectName;
  let force = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--force") {
      force = true;
    } else if (arg === "--locale") {
      if (i + 1 >= args.length) {
        throw new Error("--locale 需要指定 en 或 zh-TW。");
      }
      locale = args[++i];
    } else if (arg.startsWith("--locale=")) {
      locale = arg.slice("--locale=".length);
    } else if (arg === "--project") {
      if (i + 1 >= args.length) {
        throw new Error("--project 需要指定專案名稱。");
      }
      projectName = args[++i];
    } else if (arg.startsWith("--project=")) {
      projectName = arg.slice("--project=".length);
    } else if (arg.startsWith("--")) {
      throw new Error(`不支援的選項：${arg}`);
    } else if (outputPath === null) {
      outputPath = arg;
    } else {
      throw new Error(`多餘的位置參數：${arg}`);
    }
  }

  return { outputPath, locale, projectName, force };
}

function runCli() {
  let parsed;
  try {
    parsed = parseCliArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`參數錯誤：${error instanceof Error ? error.message : String(error)}`);
    console.error('Usage: node init-kickoff.mjs <output-path> [--locale en|zh-TW] [--project "Name"] [--force]');
    process.exit(1);
  }

  if (!parsed.outputPath) {
    console.error('Usage: node init-kickoff.mjs <output-path> [--locale en|zh-TW] [--project "Name"] [--force]');
    process.exit(1);
  }

  try {
    const result = initKickoffFile(parsed);
    console.log(
      `已建立初始 kickoff.json（${result.bundle.meta.locale}）：${result.outputPath}`,
    );
  } catch (error) {
    console.error(`建立失敗：${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
