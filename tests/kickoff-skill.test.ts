import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validateKickoffData, validateKickoffFile } from "../.agents/skills/project-kickoff/scripts/validate-kickoff";
import { buildKickoffSite } from "../.agents/skills/project-kickoff/scripts/build-site";
import { scanForSecrets } from "../.agents/skills/project-kickoff/scripts/secret-scan";

const samplePath = resolve(
  process.cwd(),
  ".agents/skills/project-kickoff/examples/sample-kickoff.json",
);

test("sample-kickoff.json passes strict validation and secret scanning", () => {
  const result = validateKickoffFile(samplePath);
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.secrets, []);
  assert.equal(result.bundle?.meta.projectName, "CV 推論 Demo");
});

test("secret scanner blocks leaked credentials without echoing the secret", () => {
  const sample = JSON.parse(readFileSync(samplePath, "utf8"));
  const fakeKey = "sk-proj-abcdefghijklmnopqrstuvwxyz123456";
  sample.document.technologyDecisions[0].prerequisites.push(`OPENAI_API_KEY=${fakeKey}`);
  sample.meta.repoUrl = "https://admin:supersecret@internal.example.test/repo";

  const findings = scanForSecrets(sample);
  assert.equal(findings.length, 2);
  assert.deepEqual(
    findings.map((finding) => finding.rule).sort(),
    ["OPENAI_API_KEY", "URL_INLINE_CREDENTIALS"],
  );
  for (const finding of findings) {
    assert.equal(finding.message.includes(fakeKey), false);
    assert.equal(finding.message.includes("supersecret"), false);
  }

  const validation = validateKickoffData(sample);
  assert.equal(validation.ok, false);
  assert.equal(validation.secrets.length, 2);
});

test("pending required technology blocks strict publish but allows draft preview", () => {
  const sample = JSON.parse(readFileSync(samplePath, "utf8"));
  sample.document.tasks[0].requiredDecisionIds.push("real-model");

  const strictResult = validateKickoffData(sample);
  assert.equal(strictResult.ok, false);
  assert.ok(strictResult.issues.some((issue) => issue.code === "TECHNOLOGY_PENDING"));

  const draftResult = validateKickoffData(sample, { allowDraft: true });
  assert.equal(draftResult.ok, true);
});

test("buildKickoffSite emits multi-file static assets and blocks invalid bundles", () => {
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
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});
