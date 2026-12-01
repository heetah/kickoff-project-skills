import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import vm from "node:vm";
import { validateKickoffData, validateKickoffFile } from "../.agents/skills/project-kickoff/scripts/validate-kickoff.mjs";
import { buildKickoffSite } from "../.agents/skills/project-kickoff/scripts/build-site.mjs";
import { scanForSecrets } from "../.agents/skills/project-kickoff/scripts/secret-scan.mjs";
import { initKickoffFile } from "../.agents/skills/project-kickoff/scripts/init-kickoff.mjs";
import {
  assertSafeInstallDestination,
  installSkill,
  REPO_ROOT,
  resolveInstallDestinations,
  SOURCE_SKILL_DIR,
} from "../scripts/install-skill.mjs";
import { validateForPublication, type PublicationDocument } from "../src/domain/publication";

const samplePath = resolve(
  process.cwd(),
  ".agents/skills/project-kickoff/examples/sample-kickoff.json",
);
const sampleEnPath = resolve(
  process.cwd(),
  ".agents/skills/project-kickoff/examples/sample-kickoff.en.json",
);
const validateScriptPath = resolve(
  process.cwd(),
  ".agents/skills/project-kickoff/scripts/validate-kickoff.mjs",
);
const buildScriptPath = resolve(
  process.cwd(),
  ".agents/skills/project-kickoff/scripts/build-site.mjs",
);
const initScriptPath = resolve(
  process.cwd(),
  ".agents/skills/project-kickoff/scripts/init-kickoff.mjs",
);
const appJsPath = resolve(
  process.cwd(),
  ".agents/skills/project-kickoff/resources/site/app.js",
);

function loadSample(path = samplePath) {
  return JSON.parse(readFileSync(path, "utf8"));
}

test("sample-kickoff.json passes strict validation and secret scanning", () => {
  const result = validateKickoffFile(samplePath);
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.secrets, []);
  assert.equal(result.bundle?.meta.projectName, "CV 推論 Demo");
});

test("sample-kickoff.en.json passes strict validation and secret scanning", () => {
  const result = validateKickoffFile(sampleEnPath);
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.secrets, []);
  assert.equal(result.bundle?.meta.locale, "en");
  assert.equal(result.bundle?.meta.projectName, "Edge Telemetry Gateway");
});

test("secret scanner blocks leaked credentials (keys, JWT, generic assignment, query secrets) without echoing them", () => {
  const sample = loadSample();
  const fakeOpenAi = "sk-proj-abcdefghijklmnopqrstuvwxyz123456";
  const fakeJwt = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.signature1234567890";
  const fakePassword = "MyRealDbPassword9988";

  sample.document.technologyDecisions[0].prerequisites.push(
    `OPENAI_API_KEY=${fakeOpenAi}`,
    `DB_PASSWORD=${fakePassword}`,
    `Use token ${fakeJwt}`,
  );
  sample.meta.repoUrl = "https://admin:supersecret@internal.example.test/repo";
  sample.document.technologyDecisions[0].sourceRefs.push(
    "https://docs.example.test/guide?api_key=real_secret_value_12345",
  );

  const findings = scanForSecrets(sample);
  const rules = new Set(findings.map((finding: { rule: string }) => finding.rule));
  assert.ok(rules.has("OPENAI_API_KEY"));
  assert.ok(rules.has("JWT_TOKEN"));
  assert.ok(rules.has("GENERIC_SECRET_ASSIGNMENT"));
  assert.ok(rules.has("URL_INLINE_CREDENTIALS"));
  assert.ok(rules.has("URL_QUERY_SECRET"));

  for (const finding of findings) {
    assert.equal(finding.message.includes(fakeOpenAi), false);
    assert.equal(finding.message.includes(fakeJwt), false);
    assert.equal(finding.message.includes(fakePassword), false);
    assert.equal(finding.message.includes("supersecret"), false);
  }

  const validation = validateKickoffData(sample);
  assert.equal(validation.ok, false);
});

test("secret scanner allows safe placeholder assignments", () => {
  const sample = loadSample();
  sample.document.technologyDecisions[0].prerequisites.push(
    "Set OPENAI_API_KEY=YOUR_OPENAI_API_KEY in .env.local",
    "Set DB_PASSWORD=<your-password> before running locally",
  );
  const findings = scanForSecrets(sample);
  assert.deepEqual(findings, []);
});

test("secret scanner excludes benign documentation patterns without false positives", () => {
  const sample = loadSample(sampleEnPath);
  const benignDocsLines = [
    "pwd: /workspace/app",
    "pwd=/app",
    "TOKEN=$(op read op://dev/app/token)",
    "VAULT_SECRET=vault:secret/data/app",
    "DB_SECRET=aws-sm://prod/db",
    "API_KEY=gcp-sm://proj/key",
    "password: required",
    "token: configured",
    "secret: provided",
    "api_key: generated",
    "password: optional",
    "token: verification",
    "secret: authentication",
  ];

  sample.document.technologyDecisions[0].prerequisites.push(...benignDocsLines);

  const findings = scanForSecrets(sample);
  assert.deepEqual(findings, []);

  const validation = validateKickoffData(sample);
  assert.equal(validation.ok, true);
});

test("rejects newline/BiDi terminal injection and risky pipe-to-shell commands", () => {
  const sampleWithNewline = loadSample();
  sampleWithNewline.document.scenario.verification = "python -m unittest\nrm -rf /tmp/demo";
  assert.equal(validateKickoffData(sampleWithNewline).ok, false);

  const sampleWithBidi = loadSample();
  sampleWithBidi.document.summary.problem = "Safe text \u202E reversed";
  assert.equal(validateKickoffData(sampleWithBidi).ok, false);

  const sampleWithCurlPipe = loadSample();
  sampleWithCurlPipe.document.scenario.verification = "curl -fsSL https://example.test/install.sh | sh";
  assert.equal(validateKickoffData(sampleWithCurlPipe).ok, false);
});

test("rejects unsafe refs (javascript:, path traversal) and invalid updatedAt", () => {
  const sample = loadSample();
  sample.document.technologyDecisions[0].sourceRefs.push("javascript:alert(1)");
  sample.document.technologyDecisions[0].setupRef = "../../etc/passwd";
  sample.meta.updatedAt = "not-a-date";

  const result = validateKickoffData(sample);
  assert.equal(result.ok, false);
  assert.ok(result.issues.length >= 1);
});

test("rejects prototype-pollution JSON keys in validateKickoffFile", () => {
  const tempRoot = mkdtempSync(join(tmpdir(), "kickoff-proto-test-"));
  try {
    const badPath = join(tempRoot, "bad.json");
    writeFileSync(badPath, '{"__proto__": {"polluted": true}}', "utf8");
    const result = validateKickoffFile(badPath);
    assert.equal(result.ok, false);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test("optional schema fields default cleanly and new meta fields are validated", () => {
  const minimal = {
    meta: {
      projectName: "Minimal Service",
      version: "v0.1.0",
      updatedAt: "2026-12-01",
      lead: "Lead Engineer",
    },
    document: {
      summary: {
        problem: "Need a minimal reproducible smoke path.",
        targetUsers: "Core devs",
        mvpScope: "Single CLI command passes.",
      },
      scenario: {
        scenarioId: "smoke-v1",
        input: "Synthetic fixture",
        expectedOutcome: "Exits 0 with valid JSON",
        verification: "npm test",
      },
      architecture: {
        nodes: [{ id: "app", name: "App", description: "Main node" }],
        edges: [],
        primaryFlow: [],
      },
      workRoles: [{ id: "dev", name: "Developer", responsibility: "Build and test." }],
      technologyDecisions: [
        {
          id: "node-20",
          name: "Node 20",
          status: "accepted",
          ownerRoleId: "dev",
          rationale: "Built-in test runner.",
          setupRef: "README.md",
        },
        {
          id: "legacy-cli",
          name: "Legacy CLI",
          status: "superseded",
          ownerRoleId: "dev",
          rationale: "Replaced by unified script.",
        },
      ],
      tasks: [
        {
          id: "t1",
          title: "Run smoke check",
          ownerRoleId: "dev",
          nodeId: "app",
          acceptance: "Smoke check exits 0.",
        },
      ],
    },
    concepts: [
      {
        conceptKey: "smoke-concept",
        title: "Smoke Concept",
        decisionId: "node-20",
        explanation: "Verify early.",
        exercise: "Run npm test.",
      },
    ],
  };

  const minimalResult = validateKickoffData(minimal);
  assert.equal(minimalResult.ok, true);
  assert.deepEqual(minimalResult.issues, []);
  assert.equal(minimalResult.bundle?.meta.locale, "en");
  assert.equal(minimalResult.bundle?.meta.repoBranch, "main");
  assert.equal(minimalResult.bundle?.meta.workflow, "");
  assert.deepEqual(minimalResult.bundle?.meta.channels, []);
  assert.deepEqual(minimalResult.bundle?.meta.changelog, []);
  assert.equal(minimalResult.bundle?.meta.tagline, "");
  assert.equal(minimalResult.bundle?.meta.repoUrl, "");
  assert.equal(minimalResult.bundle?.meta.feedbackUrl, "");
  assert.equal(minimalResult.bundle?.document.summary.constraints, "");
  assert.equal(minimalResult.bundle?.document.summary.outOfScope, "");
  assert.equal(minimalResult.bundle?.document.template, null);

  const acceptedDecision = minimalResult.bundle?.document.technologyDecisions[0];
  const supersededDecision = minimalResult.bundle?.document.technologyDecisions[1];
  assert.equal(acceptedDecision?.openQuestion, "");
  assert.deepEqual(acceptedDecision?.sourceRefs, []);
  assert.deepEqual(acceptedDecision?.prerequisites, []);
  assert.equal(supersededDecision?.setupRef, "");

  assert.deepEqual(minimalResult.bundle?.document.tasks[0].dependsOnIds, []);
  assert.deepEqual(minimalResult.bundle?.document.tasks[0].requiredDecisionIds, []);
  assert.equal(minimalResult.bundle?.concepts[0].reference, "");

  // Validate new meta fields: locale ("en" / "zh-TW" pass, invalid fails), channels, changelog, workflow
  const withZhTw = structuredClone(minimal) as typeof minimal & {
    meta: typeof minimal.meta & Record<string, unknown>;
  };
  withZhTw.meta.locale = "zh-TW";
  withZhTw.meta.repoBranch = "develop";
  withZhTw.meta.workflow = "Branch feature/* from develop and open PR.";
  withZhTw.meta.channels = [{ label: "Docs", url: "https://example.test/docs" }];
  withZhTw.meta.changelog = [{ version: "v0.1.0", date: "2026-12-01", summary: "Initial baseline" }];
  assert.equal(validateKickoffData(withZhTw).ok, true);

  const badLocale = structuredClone(withZhTw);
  badLocale.meta.locale = "fr";
  const badLocaleResult = validateKickoffData(badLocale);
  assert.equal(badLocaleResult.ok, false);
  assert.ok(badLocaleResult.issues.some((i: { path: string }) => i.path === "kickoff.meta.locale"));

  const badChannel = structuredClone(withZhTw);
  badChannel.meta.channels = [{ label: "XSS", url: "javascript:alert(1)" }];
  const badChannelResult = validateKickoffData(badChannel);
  assert.equal(badChannelResult.ok, false);
  assert.ok(
    badChannelResult.issues.some((i: { path: string }) => i.path === "kickoff.meta.channels[0].url"),
  );

  const badChangelog = structuredClone(withZhTw);
  badChangelog.meta.changelog = [{ version: "", date: "2026-12-01", summary: "Missing version" }];
  assert.equal(validateKickoffData(badChangelog).ok, false);

  const badWorkflow = structuredClone(withZhTw);
  badWorkflow.meta.workflow = { invalid: true };
  assert.equal(validateKickoffData(badWorkflow).ok, false);

  // Verify meta.draft === true fails strict mode with DRAFT_NOT_ALLOWED and succeeds with allowDraft
  const draftPayload = structuredClone(minimal) as typeof minimal & {
    meta: typeof minimal.meta & { draft?: boolean };
  };
  draftPayload.meta.draft = true;
  const strictDraftResult = validateKickoffData(draftPayload);
  assert.equal(strictDraftResult.ok, false);
  assert.ok(
    strictDraftResult.issues.some((i: { code: string }) => i.code === "DRAFT_NOT_ALLOWED"),
  );

  const allowedDraftResult = validateKickoffData(draftPayload, { allowDraft: true });
  assert.equal(allowedDraftResult.ok, true);
});

test("pending required technology blocks strict publish but allows draft preview with watermark flag", () => {
  const sample = loadSample();
  sample.document.tasks[0].requiredDecisionIds.push("real-model");

  const strictResult = validateKickoffData(sample);
  assert.equal(strictResult.ok, false);
  assert.ok(strictResult.issues.some((issue: { code: string }) => issue.code === "TECHNOLOGY_PENDING"));

  const draftResult = validateKickoffData(sample, { allowDraft: true });
  assert.equal(draftResult.ok, true);

  const tempRoot = mkdtempSync(join(tmpdir(), "kickoff-draft-test-"));
  try {
    const draftInput = join(tempRoot, "draft.json");
    writeFileSync(draftInput, JSON.stringify(sample), "utf8");
    const outDir = join(tempRoot, "site");
    const built = buildKickoffSite({ inputPath: draftInput, outputDir: outDir, allowDraft: true });
    assert.equal(built.validation.ok, true);
    const written = JSON.parse(readFileSync(join(outDir, "kickoff.json"), "utf8"));
    assert.equal(written.meta.draft, true);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test("validateKickoffFile and CLIs handle missing files and errors cleanly without stack traces", () => {
  const tempRoot = mkdtempSync(join(tmpdir(), "kickoff-io-test-"));
  try {
    const missingPath = join(tempRoot, "does-not-exist.json");
    const result = validateKickoffFile(missingPath);
    assert.equal(result.ok, false);
    assert.equal(result.issues.length, 1);
    assert.equal(result.issues[0].code, "FILE_READ_ERROR");

    const validateCli = spawnSync(process.execPath, [validateScriptPath, missingPath], {
      encoding: "utf8",
    });
    assert.notEqual(validateCli.status, 0);
    assert.match(validateCli.stderr, /FILE_READ_ERROR/);
    assert.doesNotMatch(validateCli.stderr, /\n\s+at\s+/);

    const buildCliMissing = spawnSync(
      process.execPath,
      [buildScriptPath, missingPath, join(tempRoot, "out")],
      { encoding: "utf8" },
    );
    assert.notEqual(buildCliMissing.status, 0);
    assert.match(buildCliMissing.stderr, /FILE_READ_ERROR/);
    assert.doesNotMatch(buildCliMissing.stderr, /\n\s+at\s+/);

    const buildCliGit = spawnSync(
      process.execPath,
      [buildScriptPath, samplePath, join(tempRoot, ".git", "site")],
      { encoding: "utf8" },
    );
    assert.notEqual(buildCliGit.status, 0);
    assert.match(buildCliGit.stderr, /\.git/);
    assert.doesNotMatch(buildCliGit.stderr, /\n\s+at\s+/);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test("buildKickoffSite emits multi-file static assets and blocks unsafe output targets", () => {
  const tempRoot = mkdtempSync(join(tmpdir(), "kickoff-skill-test-"));
  try {
    const outDir = join(tempRoot, "site");
    const built = buildKickoffSite({ inputPath: samplePath, outputDir: outDir });
    assert.equal(built.validation.ok, true);
    assert.equal(built.files.length, 5);

    for (const filename of ["kickoff.json", "kickoff-data.js", "index.html", "style.css", "app.js"]) {
      assert.equal(existsSync(join(outDir, filename)), true, `missing ${filename}`);
    }

    const writtenData = JSON.parse(readFileSync(join(outDir, "kickoff.json"), "utf8"));
    assert.equal(writtenData.meta.projectName, "CV 推論 Demo");
    assert.equal(writtenData.meta.draft, undefined);

    const indexHtml = readFileSync(join(outDir, "index.html"), "utf8");
    assert.equal(indexHtml.includes('type="module"'), false);
    assert.match(indexHtml, /<script\s+defer\s+src="\.\/kickoff-data\.js"><\/script>/);
    assert.match(indexHtml, /<script\s+defer\s+src="\.\/app\.js"><\/script>/);

    assert.throws(
      () => buildKickoffSite({ inputPath: samplePath, outputDir: join(tempRoot, ".git", "hooks") }),
      /\.git/,
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test("multi-file kickoff-data.js escapes XSS sequences and single-file build enforces SHA-256 CSP", () => {
  const tempRoot = mkdtempSync(join(tmpdir(), "kickoff-csp-xss-"));
  try {
    const xssPayload = loadSample(sampleEnPath);
    const maliciousText = "Breakout </script><script>alert(1)</script> line\u2028sep\u2029end";
    xssPayload.document.summary.problem = maliciousText;

    const inputPath = join(tempRoot, "xss.json");
    writeFileSync(inputPath, JSON.stringify(xssPayload), "utf8");

    // Multi-file check
    const multiDir = join(tempRoot, "multi");
    const multiBuilt = buildKickoffSite({ inputPath, outputDir: multiDir });
    assert.equal(multiBuilt.validation.ok, true);

    const dataJs = readFileSync(join(multiDir, "kickoff-data.js"), "utf8");
    assert.match(dataJs, /^window\.__KICKOFF_DATA__\s*=/);
    assert.equal(dataJs.includes("</script>"), false);
    assert.equal(dataJs.includes("\u2028"), false);
    assert.equal(dataJs.includes("\u2029"), false);
    assert.equal(dataJs.includes("\\u003c/script>"), true);
    assert.equal(dataJs.includes("\\u2028"), true);
    assert.equal(dataJs.includes("\\u2029"), true);

    const sandbox: { window: { __KICKOFF_DATA__?: typeof xssPayload } } = { window: {} };
    vm.runInNewContext(dataJs, sandbox);
    assert.equal(sandbox.window.__KICKOFF_DATA__?.document.summary.problem, maliciousText);

    // Single-file check
    const singleDir = join(tempRoot, "single");
    const singleBuilt = buildKickoffSite({ inputPath, outputDir: singleDir, singleFile: true });
    assert.equal(singleBuilt.validation.ok, true);
    assert.equal(singleBuilt.files.length, 1);
    assert.equal(singleBuilt.files[0], join(singleDir, "index.html"));
    assert.equal(existsSync(join(singleDir, "kickoff-data.js")), false);
    assert.equal(existsSync(join(singleDir, "app.js")), false);

    const singleHtml = readFileSync(join(singleDir, "index.html"), "utf8");
    assert.equal(singleHtml.includes("'unsafe-inline'"), false);

    const cspMatch = singleHtml.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i);
    assert.ok(cspMatch, "CSP meta tag missing");
    const cspContent = cspMatch[1];

    const styleMatch = singleHtml.match(/<style>([\s\S]*?)<\/style>/);
    assert.ok(styleMatch, "inlined <style> missing");
    const expectedStyleHash = createHash("sha256").update(styleMatch[1], "utf8").digest("base64");
    assert.equal(cspContent.includes(`style-src 'sha256-${expectedStyleHash}'`), true);

    const jsonScriptMatch = singleHtml.match(
      /<script id="kickoff-data" type="application\/json">([\s\S]*?)<\/script>/,
    );
    assert.ok(jsonScriptMatch, "inlined #kickoff-data script missing");
    assert.equal(jsonScriptMatch[1].includes("</script>"), false);
    assert.equal(JSON.parse(jsonScriptMatch[1]).document.summary.problem, maliciousText);

    const execScriptMatches = [...singleHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(execScriptMatches.length, 1, "expected exactly one executable inline <script>");
    const expectedScriptHash = createHash("sha256")
      .update(execScriptMatches[0][1], "utf8")
      .digest("base64");
    assert.equal(cspContent.includes(`script-src 'sha256-${expectedScriptHash}'`), true);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test("init-kickoff.mjs scaffolds valid en and zh-TW files and guards against overwriting", () => {
  const tempRoot = mkdtempSync(join(tmpdir(), "kickoff-init-test-"));
  try {
    const enPath = join(tempRoot, "starter.en.json");
    const zhPath = join(tempRoot, "starter.zh.json");

    const enBuilt = initKickoffFile({ outputPath: enPath, locale: "en", projectName: "Starter EN" });
    assert.equal(enBuilt.bundle?.meta.locale, "en");
    assert.equal(enBuilt.bundle?.meta.projectName, "Starter EN");
    assert.equal(validateKickoffFile(enPath, { allowDraft: false }).ok, true);

    const zhBuilt = initKickoffFile({ outputPath: zhPath, locale: "zh-TW", projectName: "中文專案" });
    assert.equal(zhBuilt.bundle?.meta.locale, "zh-TW");
    assert.equal(zhBuilt.bundle?.meta.projectName, "中文專案");
    assert.equal(validateKickoffFile(zhPath, { allowDraft: false }).ok, true);

    assert.throws(() => initKickoffFile({ outputPath: enPath, locale: "en" }), /--force/);

    const cliNoForce = spawnSync(
      process.execPath,
      [initScriptPath, enPath, "--locale", "en", "--project", "Overwrite Attempt"],
      { encoding: "utf8" },
    );
    assert.notEqual(cliNoForce.status, 0);
    assert.match(cliNoForce.stderr, /--force/);
    assert.equal(JSON.parse(readFileSync(enPath, "utf8")).meta.projectName, "Starter EN");

    const cliForce = spawnSync(
      process.execPath,
      [initScriptPath, enPath, "--locale", "en", "--project", "Overwritten EN", "--force"],
      { encoding: "utf8" },
    );
    assert.equal(cliForce.status, 0);
    assert.equal(JSON.parse(readFileSync(enPath, "utf8")).meta.projectName, "Overwritten EN");
    assert.equal(validateKickoffFile(enPath, { allowDraft: false }).ok, true);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test("installSkill deploys standalone zero-dependency skill for Claude, Codex, Antigravity, and Cursor", async () => {
  const tempProject = mkdtempSync(join(tmpdir(), "kickoff-portable-project-"));
  const tempHome = mkdtempSync(join(tmpdir(), "kickoff-portable-home-"));
  try {
    // Verify destination resolution across mainstream agent environments
    assert.equal(
      resolveInstallDestinations({ target: "claude", scope: "project", projectDir: tempProject })[0],
      join(tempProject, ".claude", "skills", "project-kickoff"),
    );
    assert.equal(
      resolveInstallDestinations({ target: "cursor", scope: "project", projectDir: tempProject })[0],
      join(tempProject, ".cursor", "skills", "project-kickoff"),
    );
    assert.equal(
      resolveInstallDestinations({ target: "antigravity", scope: "global", homeDir: tempHome })[0],
      join(tempHome, ".gemini", "config", "skills", "project-kickoff"),
    );
    assert.equal(
      resolveInstallDestinations({ target: "codex", scope: "global", homeDir: tempHome })[0],
      join(tempHome, ".codex", "skills", "project-kickoff"),
    );

    // Install into an isolated directory with NO node_modules and NO src/domain/
    const installed = await installSkill({ target: "all", scope: "project", projectDir: tempProject });
    assert.equal(installed.length, 3);

    const claudeSkillDir = join(tempProject, ".claude", "skills", "project-kickoff");
    const outSiteDir = join(tempProject, "generated-kickoff-site");

    // Execute with plain `node` (zero npm install, zero external imports)
    const validateOut = execFileSync(
      process.execPath,
      [
        join(claudeSkillDir, "scripts", "validate-kickoff.mjs"),
        join(claudeSkillDir, "examples", "sample-kickoff.json"),
      ],
      { cwd: tempProject, encoding: "utf8" },
    );
    assert.match(validateOut, /CV 推論 Demo/);

    execFileSync(
      process.execPath,
      [
        join(claudeSkillDir, "scripts", "build-site.mjs"),
        join(claudeSkillDir, "examples", "sample-kickoff.json"),
        outSiteDir,
      ],
      { cwd: tempProject, encoding: "utf8" },
    );
    for (const filename of ["kickoff.json", "kickoff-data.js", "index.html", "style.css", "app.js"]) {
      assert.equal(existsSync(join(outSiteDir, filename)), true, `standalone build missing ${filename}`);
    }
  } finally {
    rmSync(tempProject, { recursive: true, force: true });
    rmSync(tempHome, { recursive: true, force: true });
  }
});

test("install-skill.mjs --dest safety guardrails protect unrelated, git, package, and source dirs", async () => {
  const tempRoot = mkdtempSync(join(tmpdir(), "kickoff-install-guard-"));
  try {
    // Non-empty unrelated directory blocked without --force, allowed with --force
    const unrelatedDir = join(tempRoot, "unrelated");
    mkdirSync(unrelatedDir, { recursive: true });
    writeFileSync(join(unrelatedDir, "notes.txt"), "keep me", "utf8");

    await assert.rejects(
      () => installSkill({ dest: unrelatedDir }),
      /without --force/,
    );
    assert.equal(existsSync(join(unrelatedDir, "notes.txt")), true);

    const forced = await installSkill({ dest: unrelatedDir, force: true });
    assert.deepEqual(forced, [unrelatedDir]);
    assert.equal(existsSync(join(unrelatedDir, "SKILL.md")), true);

    // Re-installing over an existing project-kickoff skill dir succeeds without --force
    const reinstalled = await installSkill({ dest: unrelatedDir });
    assert.deepEqual(reinstalled, [unrelatedDir]);

    // Unconditionally blocked even with force: true
    const gitParentDir = join(tempRoot, "with-git");
    mkdirSync(join(gitParentDir, ".git"), { recursive: true });
    assert.throws(
      () => assertSafeInstallDestination(gitParentDir, { force: true }),
      /\.git or package\.json/,
    );
    assert.throws(
      () => assertSafeInstallDestination(join(gitParentDir, ".git", "sub"), { force: true }),
      /\.git/,
    );

    const pkgDir = join(tempRoot, "with-package-json");
    mkdirSync(pkgDir, { recursive: true });
    writeFileSync(join(pkgDir, "package.json"), '{"name":"app"}\n', "utf8");
    assert.throws(
      () => assertSafeInstallDestination(pkgDir, { force: true }),
      /\.git or package\.json/,
    );

    assert.throws(
      () => assertSafeInstallDestination(REPO_ROOT, { force: true }),
      /source skill directory|repository root|ancestor/i,
    );
    assert.throws(
      () => assertSafeInstallDestination(SOURCE_SKILL_DIR, { force: true }),
      /source skill directory|repository root|ancestor/i,
    );
    assert.throws(
      () => assertSafeInstallDestination(dirname(SOURCE_SKILL_DIR), { force: true }),
      /source skill directory|repository root|ancestor/i,
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

interface MockNode {
  textContent: string;
}

class MockTextNode implements MockNode {
  constructor(public textContent: string) {}
}

class MockElement implements MockNode {
  attributes: Record<string, string> = {};
  children: MockNode[] = [];
  listeners: Record<string, Array<(event: unknown) => void>> = {};
  hidden = false;
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  id = "";

  constructor(public tagName: string) {}

  get className(): string {
    return this.attributes.class ?? "";
  }

  set className(value: string) {
    this.attributes.class = value;
  }

  get textContent(): string {
    return this.children.map((child) => child.textContent).join("");
  }

  set textContent(value: string) {
    this.children = value === "" ? [] : [new MockTextNode(String(value))];
  }

  setAttribute(key: string, value: string): void {
    const str = String(value);
    this.attributes[key] = str;
    if (key === "id") this.id = str;
  }

  getAttribute(key: string): string | null {
    return Object.hasOwn(this.attributes, key) ? this.attributes[key] : null;
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(listener);
  }

  append(...nodes: Array<MockNode | string>): void {
    for (const node of nodes) {
      this.children.push(typeof node === "string" ? new MockTextNode(node) : node);
    }
  }

  replaceChildren(...nodes: Array<MockNode | string>): void {
    this.children = [];
    this.append(...nodes);
  }
}

function findElements(root: MockElement, predicate: (el: MockElement) => boolean): MockElement[] {
  const matches: MockElement[] = [];
  if (predicate(root)) matches.push(root);
  for (const child of root.children) {
    if (child instanceof MockElement) {
      matches.push(...findElements(child, predicate));
    }
  }
  return matches;
}

async function runAppJsInMockDom({
  globalData,
  inlineJson,
  throwingStorageAndHistory = false,
}: {
  globalData?: unknown;
  inlineJson?: string;
  throwingStorageAndHistory?: boolean;
}) {
  const appCode = readFileSync(appJsPath, "utf8");
  const elementsById = new Map<string, MockElement>();
  const i18nElements: MockElement[] = [];

  const requiredIds = [
    "skip-link",
    "brand-title",
    "site-nav",
    "project-name",
    "project-tagline",
    "meta-badges",
    "hero-actions",
    "role-bar",
    "role-bar-heading",
    "role-hint",
    "role-pills",
    "draft-banner",
    "error-banner",
    "content-grid",
    "overview-body",
    "guide-body",
    "checklist-progress",
    "architecture-body",
    "technology-body",
    "tasks-body",
    "workspace-aside",
    "aside-meta",
    "aside-actions",
    "aside-channels-panel",
    "aside-channels",
  ];
  for (const id of requiredIds) {
    const el = new MockElement("div");
    el.setAttribute("id", id);
    elementsById.set(id, el);
  }
  elementsById.get("draft-banner")!.hidden = true;
  elementsById.get("error-banner")!.hidden = true;
  elementsById.get("content-grid")!.hidden = true;

  const skipLink = elementsById.get("skip-link")!;
  skipLink.setAttribute("data-i18n", "skipLink");
  i18nElements.push(skipLink);

  if (inlineJson !== undefined) {
    const inlineScript = new MockElement("script");
    inlineScript.setAttribute("id", "kickoff-data");
    inlineScript.textContent = inlineJson;
    elementsById.set("kickoff-data", inlineScript);
  }

  const documentMock = {
    documentElement: { lang: "en" },
    title: "",
    readyState: "complete",
    body: new MockElement("body"),
    querySelectorAll: (selector: string) => (selector === "[data-i18n]" ? i18nElements : []),
    getElementById: (id: string) => elementsById.get(id) ?? null,
    createElement: (tag: string) => new MockElement(tag),
    createTextNode: (text: string) => new MockTextNode(String(text)),
    addEventListener: () => {},
  };

  const storageMap = new Map<string, string>();
  const localStorageMock = throwingStorageAndHistory
    ? {
        getItem: () => {
          throw new Error("localStorage getItem blocked");
        },
        setItem: () => {
          throw new Error("localStorage setItem blocked");
        },
      }
    : {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storageMap.set(k, String(v));
        },
      };

  const historyMock = {
    replaceState: () => {
      if (throwingStorageAndHistory) {
        throw new Error("history.replaceState blocked");
      }
    },
  };

  const windowMock: Record<string, unknown> = {
    location: {
      pathname: "/kickoff/index.html",
      href: "https://example.test/kickoff/index.html",
      search: "",
      protocol: "https:",
    },
    localStorage: localStorageMock,
    history: historyMock,
  };
  if (globalData !== undefined) {
    windowMock.__KICKOFF_DATA__ = globalData;
  }

  const sandbox = {
    window: windowMock,
    document: documentMock,
    navigator: { language: "en-US" },
    URL,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    fetch: async () => {
      throw new Error("unexpected fetch fallback");
    },
  };

  vm.runInNewContext(appCode, sandbox);
  await new Promise((resolvePromise) => setImmediate(resolvePromise));

  return { documentMock, elementsById };
}

test("app.js passes node --check and renders en/zh-TW, multiple concepts, branching edges, and resilient storage/history", async () => {
  execFileSync(process.execPath, ["--check", appJsPath], { encoding: "utf8" });

  // 1. Boot from window.__KICKOFF_DATA__ (en), verify branching edges & multiple concepts & throwing storage/history
  const enBundle = loadSample(sampleEnPath);
  const targetRoleId = enBundle.document.workRoles[0].id;
  const targetTask = enBundle.document.tasks.find((t: { ownerRoleId: string }) => t.ownerRoleId === targetRoleId);
  const decisionId = targetTask.requiredDecisionIds[0];
  enBundle.concepts = [
    {
      conceptKey: "concept-alpha",
      title: "Alpha Envelope Concept",
      decisionId,
      explanation: "First concept for the role.",
      exercise: "Run alpha check.",
      reference: "https://example.test/alpha",
    },
    {
      conceptKey: "concept-beta",
      title: "Beta Replay Concept",
      decisionId,
      explanation: "Second concept for the same role.",
      exercise: "Run beta check.",
      reference: "https://example.test/beta",
    },
  ];

  const enRun = await runAppJsInMockDom({
    globalData: enBundle,
    throwingStorageAndHistory: true,
  });
  assert.equal(enRun.documentMock.documentElement.lang, "en");
  assert.equal(enRun.elementsById.get("content-grid")!.hidden, false);
  assert.equal(enRun.elementsById.get("error-banner")!.hidden, true);
  assert.equal(enRun.elementsById.get("skip-link")!.textContent, "Skip to main content");

  // Click role pill for targetRoleId (triggers saveRole & history.replaceState which both throw)
  const roleButtons = findElements(
    enRun.elementsById.get("role-pills")!,
    (el) => el.tagName === "button",
  );
  const targetRoleButton = roleButtons.find(
    (btn) => btn.textContent === enBundle.document.workRoles[0].name,
  );
  assert.ok(targetRoleButton, "expected role pill button");
  for (const handler of targetRoleButton.listeners.click ?? []) {
    handler({});
  }

  const guideText = enRun.elementsById.get("guide-body")!.textContent;
  assert.equal(guideText.includes("Alpha Envelope Concept"), true);
  assert.equal(guideText.includes("Beta Replay Concept"), true);

  // sample-kickoff.en.json includes secondary/branching edges not in primaryFlow
  const archText = enRun.elementsById.get("architecture-body")!.textContent;
  assert.equal(archText.includes("Secondary / Branching Connections"), true);
  assert.equal(archText.includes("Malformed payloads (branch)"), true);
  assert.equal(archText.includes("Rejection counters (branch)"), true);

  // 2. Boot from <script id="kickoff-data"> (zh-TW)
  const zhBundle = loadSample(samplePath);
  const zhRun = await runAppJsInMockDom({
    inlineJson: JSON.stringify(zhBundle),
  });
  assert.equal(zhRun.documentMock.documentElement.lang, "zh-Hant");
  assert.equal(zhRun.elementsById.get("content-grid")!.hidden, false);
  assert.equal(zhRun.elementsById.get("error-banner")!.hidden, true);
  assert.equal(zhRun.elementsById.get("skip-link")!.textContent, "跳至主要內容");
});

test("src/domain/publication.ts validateForPublication validates documents without template", () => {
  const sample = loadSample(sampleEnPath);
  const { template: _omitted, ...docWithoutTemplate } = sample.document;
  const issues = validateForPublication(docWithoutTemplate as PublicationDocument);
  assert.deepEqual(issues, []);
});
