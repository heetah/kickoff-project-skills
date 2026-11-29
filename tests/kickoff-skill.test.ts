import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validateKickoffData, validateKickoffFile } from "../.agents/skills/project-kickoff/scripts/validate-kickoff";
import { buildKickoffSite } from "../.agents/skills/project-kickoff/scripts/build-site";
import { scanForSecrets } from "../.agents/skills/project-kickoff/scripts/secret-scan";

const samplePath = resolve(
  process.cwd(),
  ".agents/skills/project-kickoff/examples/sample-kickoff.json",
);

function loadSample() {
  return JSON.parse(readFileSync(samplePath, "utf8"));
}

test("sample-kickoff.json passes strict validation and secret scanning", () => {
  const result = validateKickoffFile(samplePath);
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.secrets, []);
  assert.equal(result.bundle?.meta.projectName, "CV 推論 Demo");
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
  const rules = new Set(findings.map((finding) => finding.rule));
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

test("pending required technology blocks strict publish but allows draft preview with watermark flag", () => {
  const sample = loadSample();
  sample.document.tasks[0].requiredDecisionIds.push("real-model");

  const strictResult = validateKickoffData(sample);
  assert.equal(strictResult.ok, false);
  assert.ok(strictResult.issues.some((issue) => issue.code === "TECHNOLOGY_PENDING"));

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

test("buildKickoffSite emits multi-file static assets and blocks unsafe output targets", () => {
  const tempRoot = mkdtempSync(join(tmpdir(), "kickoff-skill-test-"));
  try {
    const outDir = join(tempRoot, "site");
    const built = buildKickoffSite({ inputPath: samplePath, outputDir: outDir });
    assert.equal(built.validation.ok, true);
    assert.equal(built.files.length, 4);

    for (const filename of ["kickoff.json", "index.html", "style.css", "app.js"]) {
      assert.equal(existsSync(join(outDir, filename)), true, `missing ${filename}`);
    }

    const writtenData = JSON.parse(readFileSync(join(outDir, "kickoff.json"), "utf8"));
    assert.equal(writtenData.meta.projectName, "CV 推論 Demo");
    assert.equal(writtenData.meta.draft, undefined);

    assert.throws(
      () => buildKickoffSite({ inputPath: samplePath, outputDir: join(tempRoot, ".git", "hooks") }),
      /\.git/,
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});
