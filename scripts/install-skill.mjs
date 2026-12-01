import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, parse, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const SKILL_NAME = "project-kickoff";
export const REPO_ROOT = resolve(__dirname, "..");
export const SOURCE_SKILL_DIR = resolve(REPO_ROOT, ".agents", "skills", SKILL_NAME);

export const AGENT_TARGETS = {
  agents: {
    project: (projectDir) => join(projectDir, ".agents", "skills", SKILL_NAME),
    global: (home) => join(home, ".agents", "skills", SKILL_NAME),
  },
  antigravity: {
    project: (projectDir) => join(projectDir, ".agents", "skills", SKILL_NAME),
    global: (home) => join(home, ".gemini", "config", "skills", SKILL_NAME),
  },
  claude: {
    project: (projectDir) => join(projectDir, ".claude", "skills", SKILL_NAME),
    global: (home) => join(home, ".claude", "skills", SKILL_NAME),
  },
  codex: {
    project: (projectDir) => join(projectDir, ".agents", "skills", SKILL_NAME),
    global: (home) => join(home, ".codex", "skills", SKILL_NAME),
  },
  cursor: {
    project: (projectDir) => join(projectDir, ".cursor", "skills", SKILL_NAME),
    global: (home) => join(home, ".cursor", "skills", SKILL_NAME),
  },
};

function assertNoSymlinkAncestors(targetPath) {
  const { root } = parse(targetPath);
  const rel = relative(root, targetPath);
  const parts = rel ? rel.split(sep).filter(Boolean) : [];
  let current = root;
  for (const part of parts) {
    current = join(current, part);
    if (!existsSync(current)) break;
    if (lstatSync(current).isSymbolicLink()) {
      throw new Error(`Refusing to install through symlink: ${current}`);
    }
  }
}

export function resolveInstallDestinations({
  target = "agents",
  scope = "project",
  projectDir = process.cwd(),
  homeDir = homedir(),
  dest = "",
} = {}) {
  if (dest) {
    return [resolve(dest)];
  }

  if (scope !== "project" && scope !== "global") {
    throw new Error(`Invalid scope "${scope}". Expected "project" or "global".`);
  }

  if (target === "all") {
    const names = scope === "project" ? ["agents", "claude", "cursor"] : ["antigravity", "claude", "codex", "cursor"];
    const unique = new Set(
      names.map((name) => resolve(AGENT_TARGETS[name][scope](scope === "project" ? resolve(projectDir) : resolve(homeDir)))),
    );
    return [...unique];
  }

  const spec = AGENT_TARGETS[target];
  if (!spec) {
    throw new Error(
      `Unknown target "${target}". Supported targets: ${Object.keys(AGENT_TARGETS).join(", ")}, all`,
    );
  }

  const base = scope === "project" ? resolve(projectDir) : resolve(homeDir);
  return [resolve(spec[scope](base))];
}

function entryExists(targetPath) {
  try {
    lstatSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

function normalizeForCompare(targetPath) {
  const resolved = resolve(targetPath);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isSameOrAncestor(candidateDir, targetDir) {
  const normCandidate = normalizeForCompare(candidateDir);
  const normTarget = normalizeForCompare(targetDir);
  const rel = relative(normCandidate, normTarget);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

export function isProjectKickoffSkillDir(dirPath) {
  const skillMdPath = join(dirPath, "SKILL.md");
  if (!existsSync(skillMdPath)) return false;
  const stat = lstatSync(skillMdPath);
  if (stat.isSymbolicLink() || !stat.isFile()) return false;
  const content = readFileSync(skillMdPath, "utf8");
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatterMatch) return false;
  return new RegExp(`^name:\\s*["']?${SKILL_NAME}["']?\\s*$`, "m").test(frontmatterMatch[1]);
}

export function assertSafeInstallDestination(destDir, { force = false } = {}) {
  const resolvedDest = resolve(destDir);
  const segments = resolvedDest.split(sep).filter(Boolean);

  if (segments.includes(".git")) {
    throw new Error(`Refusing to install inside .git directory: ${resolvedDest}`);
  }

  if (isSameOrAncestor(resolvedDest, SOURCE_SKILL_DIR) || isSameOrAncestor(resolvedDest, REPO_ROOT)) {
    throw new Error(
      `Refusing to install to source skill directory, repository root, or ancestor path: ${resolvedDest}`,
    );
  }

  assertNoSymlinkAncestors(resolvedDest);

  if (entryExists(resolvedDest)) {
    const destStat = lstatSync(resolvedDest);
    if (!destStat.isDirectory()) {
      throw new Error(`Refusing to overwrite non-directory destination: ${resolvedDest}`);
    }

    if (entryExists(join(resolvedDest, ".git")) || entryExists(join(resolvedDest, "package.json"))) {
      throw new Error(
        `Refusing to overwrite directory containing .git or package.json: ${resolvedDest}`,
      );
    }

    const entries = readdirSync(resolvedDest);
    if (entries.length > 0 && !isProjectKickoffSkillDir(resolvedDest) && !force) {
      throw new Error(
        `Refusing to overwrite non-empty directory without --force (not an existing ${SKILL_NAME} skill): ${resolvedDest}`,
      );
    }
  }

  return resolvedDest;
}

export async function installSkill(options = {}) {
  if (!existsSync(join(SOURCE_SKILL_DIR, "SKILL.md"))) {
    throw new Error(`Source skill directory not found: ${SOURCE_SKILL_DIR}`);
  }

  const force = Boolean(options.force);
  const destinations = resolveInstallDestinations(options).map((destDir) =>
    assertSafeInstallDestination(destDir, { force }),
  );
  const installed = [];

  for (const destDir of destinations) {
    mkdirSync(dirname(destDir), { recursive: true });
    if (existsSync(destDir)) {
      rmSync(destDir, { recursive: true, force: true });
    }
    cpSync(SOURCE_SKILL_DIR, destDir, { recursive: true });

    // Self-verify the installed copy works completely standalone (zero external imports).
    const validatorUrl = pathToFileURL(join(destDir, "scripts", "validate-kickoff.mjs")).href;
    const { validateKickoffFile } = await import(validatorUrl);
    const samplePath = join(destDir, "examples", "sample-kickoff.json");
    const check = validateKickoffFile(samplePath);
    if (!check.ok) {
      throw new Error(`Installed skill failed self-check at ${destDir}`);
    }

    installed.push(destDir);
  }

  return installed;
}

function parseArgs(argv) {
  const opts = { target: "agents", scope: "project", projectDir: process.cwd(), dest: "", force: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--target" && argv[i + 1]) {
      opts.target = argv[++i];
    } else if (arg === "--scope" && argv[i + 1]) {
      opts.scope = argv[++i];
    } else if (arg === "--project-dir" && argv[i + 1]) {
      opts.projectDir = argv[++i];
    } else if (arg === "--dest" && argv[i + 1]) {
      opts.dest = argv[++i];
    } else if (arg === "--global") {
      opts.scope = "global";
    } else if (arg === "--force") {
      opts.force = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        [
          "Install the self-contained project-kickoff skill into any AI agent environment.",
          "",
          "Usage:",
          "  node scripts/install-skill.mjs [options]",
          "",
          "Options:",
          "  --target <agents|antigravity|claude|codex|cursor|all>  Target agent (default: agents)",
          "  --scope <project|global>                               Install scope (default: project)",
          "  --global                                               Shorthand for --scope global",
          "  --project-dir <path>                                   Target project directory (default: cwd)",
          "  --dest <path>                                          Exact destination directory",
          "  --force                                                Allow overwriting non-empty non-skill directory (still blocks .git, package.json, and source/repo ancestors)",
        ].join("\n"),
      );
      process.exit(0);
    }
  }
  return opts;
}

async function runCli() {
  const opts = parseArgs(process.argv.slice(2));
  const installed = await installSkill(opts);
  console.log("Installed project-kickoff skill (zero dependencies, self-check passed):");
  for (const dir of installed) {
    console.log(`  - ${dir}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch((error) => {
    console.error(`Install failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
