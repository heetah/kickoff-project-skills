import { cpSync, existsSync, lstatSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, parse, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const SKILL_NAME = "project-kickoff";
export const SOURCE_SKILL_DIR = resolve(__dirname, "..", ".agents", "skills", SKILL_NAME);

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

export async function installSkill(options = {}) {
  if (!existsSync(join(SOURCE_SKILL_DIR, "SKILL.md"))) {
    throw new Error(`Source skill directory not found: ${SOURCE_SKILL_DIR}`);
  }

  const destinations = resolveInstallDestinations(options);
  const installed = [];

  for (const destDir of destinations) {
    const segments = destDir.split(sep).filter(Boolean);
    if (segments.includes(".git")) {
      throw new Error(`Refusing to install inside .git directory: ${destDir}`);
    }
    if (destDir === SOURCE_SKILL_DIR) {
      throw new Error(`Destination matches source skill directory: ${destDir}`);
    }

    assertNoSymlinkAncestors(destDir);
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
  const opts = { target: "agents", scope: "project", projectDir: process.cwd(), dest: "" };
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
