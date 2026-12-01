const MAX_SCAN_DEPTH = 32;

const PLACEHOLDER_VALUE =
  /^(?:your[_-]?|example[_-]?|sample[_-]?|dummy[_-]?|fake[_-]?|test[_-]?|placeholder|changeme|change[_-]me|replace[_-]me|<[^>]+>|\$\{[^}]+\}|\*+|x{4,})/i;

const GENERIC_ASSIGNMENT_REGEX =
  /(?:^|[\s,;'"])([a-z0-9_.-]*(?:api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|secret[_-]?key|db[_-]?password|database[_-]?password|password|passwd|pwd|secret|token))\s*[:=]\s*["']?([^\s"',;]{8,})["']?/gi;

const FILESYSTEM_PATH_VALUE = /^(?:\/|\.\.?[\\/]|~[\\/]|[a-zA-Z]:[\\/])/;
const SECRET_MANAGER_URI_VALUE = /^(?:op:\/\/|vault:|aws-sm:\/\/|gcp-sm:\/\/)/i;
const BENIGN_PROSE_WORDS = new Set([
  "required",
  "configured",
  "provided",
  "generated",
  "optional",
  "verification",
  "authentication",
]);

function isBenignAssignment(key, candidate) {
  if (PLACEHOLDER_VALUE.test(candidate)) return true;
  if (key.toLowerCase() === "pwd" && FILESYSTEM_PATH_VALUE.test(candidate)) return true;
  if (candidate.startsWith("$(")) return true;
  if (SECRET_MANAGER_URI_VALUE.test(candidate)) return true;
  const normalizedWord = candidate.replace(/[.)]+$/, "").toLowerCase();
  return BENIGN_PROSE_WORDS.has(normalizedWord);
}

const SENSITIVE_QUERY_PARAM_REGEX =
  /[?&](?:api[_-]?key|access[_-]?token|auth[_-]?token|token|password|passwd|secret|sig)=([^&#\s]{8,})/gi;

const SECRET_RULES = [
  {
    rule: "PRIVATE_KEY_BLOCK",
    precheck: (value) =>
      value.includes("-----BEGIN ") ||
      value.includes("PuTTY-User-Key-File-") ||
      value.includes("AGE-SECRET-KEY-1"),
    pattern:
      /-----BEGIN [A-Z0-9 -]{0,40}PRIVATE KEY(?: BLOCK)?-----|PuTTY-User-Key-File-[23]:|AGE-SECRET-KEY-1[QPZRY9X8GF2TVDW0S3JN54KHCE6MUA7L]{58}/,
    message: "偵測到私鑰內容（PEM / PGP / PuTTY / Age），請移除私鑰。",
  },
  {
    rule: "ANTHROPIC_API_KEY",
    precheck: (value) => value.includes("sk-ant-"),
    pattern: /(?<![A-Za-z0-9])sk-ant-[A-Za-z0-9_-]{20,}(?![A-Za-z0-9_-])/,
    message: "偵測到疑似 Anthropic API Key，請改用佔位字元（例如 YOUR_ANTHROPIC_API_KEY）。",
  },
  {
    rule: "OPENAI_API_KEY",
    precheck: (value) => value.includes("sk-"),
    pattern: /(?<![A-Za-z0-9])sk-(?:proj-|svcacct-)?(?!ant-)[A-Za-z0-9_-]{20,}(?![A-Za-z0-9_-])/,
    message: "偵測到疑似 OpenAI API Key，請改用佔位字元（例如 YOUR_OPENAI_API_KEY）。",
  },
  {
    rule: "SUPABASE_KEY",
    precheck: (value) => value.includes("sbp_") || value.includes("sb_secret_"),
    pattern: /(?<![A-Za-z0-9])(?:sbp_[a-f0-9]{20,}|sb_secret_[A-Za-z0-9_-]{20,})(?![A-Za-z0-9_-])/,
    message: "偵測到疑似 Supabase 金鑰，請移除並改用環境變數說明。",
  },
  {
    rule: "JWT_TOKEN",
    precheck: (value) => value.includes("eyJ"),
    pattern: /(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{16,}(?![A-Za-z0-9_-])/,
    message: "偵測到疑似 JWT（例如 Supabase service_role 或簽章權杖），請移除。",
  },
  {
    rule: "GITHUB_TOKEN",
    precheck: (value) => value.includes("gh") || value.includes("github_pat_"),
    pattern: /(?<![A-Za-z0-9])(?:(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})(?![A-Za-z0-9_])/,
    message: "偵測到疑似 GitHub Token，請移除並改用環境變數說明。",
  },
  {
    rule: "GITLAB_TOKEN",
    precheck: (value) => value.includes("glpat-"),
    pattern: /(?<![A-Za-z0-9])glpat-[A-Za-z0-9_-]{20,}(?![A-Za-z0-9_-])/,
    message: "偵測到疑似 GitLab Token，請移除憑證。",
  },
  {
    rule: "STRIPE_KEY",
    precheck: (value) => value.includes("_live_") || value.includes("whsec_"),
    pattern: /(?<![A-Za-z0-9])(?:(?:sk|rk)_live_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{20,})(?![A-Za-z0-9])/,
    message: "偵測到疑似 Stripe 金鑰或 Webhook Secret，請移除憑證。",
  },
  {
    rule: "AWS_ACCESS_KEY",
    precheck: (value) => value.includes("AKIA") || value.includes("ASIA") || value.includes("AROA"),
    pattern: /(?<![A-Za-z0-9])(?:AKIA|ASIA|AROA)[0-9A-Z]{16}(?![A-Za-z0-9])/,
    message: "偵測到疑似 AWS Access Key ID，請移除憑證。",
  },
  {
    rule: "PACKAGE_OR_AI_TOKEN",
    precheck: (value) =>
      value.includes("npm_") ||
      value.includes("pypi-") ||
      value.includes("hf_") ||
      value.includes("SG."),
    pattern:
      /(?<![A-Za-z0-9])(?:npm_[A-Za-z0-9]{24,}|pypi-[A-Za-z0-9_-]{24,}|hf_[A-Za-z0-9]{24,}|SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,})(?![A-Za-z0-9_-])/,
    message: "偵測到疑似 npm / PyPI / Hugging Face / SendGrid Token，請移除憑證。",
  },
  {
    rule: "SLACK_OR_DISCORD_CREDENTIAL",
    precheck: (value) =>
      value.includes("xox") ||
      value.includes("hooks.slack.com") ||
      value.includes("discord.com/api/webhooks"),
    pattern:
      /(?<![A-Za-z0-9])xox[baprs]-[A-Za-z0-9-]{16,}(?![A-Za-z0-9-])|https?:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]{20,}|https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_-]{20,}/i,
    message: "偵測到疑似 Slack / Discord Token 或 Webhook URL，請移除憑證。",
  },
  {
    rule: "GOOGLE_API_KEY",
    precheck: (value) => value.includes("AIza"),
    pattern: /(?<![A-Za-z0-9])AIza[0-9A-Za-z_-]{35}(?![A-Za-z0-9_-])/,
    message: "偵測到疑似 Google API Key，請移除憑證。",
  },
  {
    rule: "URL_INLINE_CREDENTIALS",
    precheck: (value) => value.includes("://") && value.includes("@"),
    pattern: /(?<![A-Za-z0-9+.-])[a-z][a-z0-9+.-]{0,31}:\/\/[^\s/@]{1,128}@[^\s/]+/i,
    message: "偵測到網址內含認證資訊（user:pass@host 或 token@host），請改用不含憑證的網址。",
  },
  {
    rule: "AUTH_HEADER_TOKEN",
    precheck: (value) => /bearer|basic/i.test(value),
    pattern: /(?<![A-Za-z0-9])(?:Bearer|Basic)\s+[A-Za-z0-9+/=._-]{16,}(?![A-Za-z0-9+/=._-])/i,
    message: "偵測到疑似 Bearer / Basic 認證標頭，請改用佔位範例。",
  },
];

function scanString(value, currentPath, findings) {
  for (const { rule, precheck, pattern, message } of SECRET_RULES) {
    if (precheck && !precheck(value)) continue;
    if (pattern.test(value)) {
      findings.push({ path: currentPath, rule, message });
    }
  }

  if (/[=:]/.test(value)) {
    GENERIC_ASSIGNMENT_REGEX.lastIndex = 0;
    let match;
    while ((match = GENERIC_ASSIGNMENT_REGEX.exec(value)) !== null) {
      const key = match[1] ?? "";
      const candidate = match[2] ?? "";
      if (!isBenignAssignment(key, candidate)) {
        findings.push({
          path: currentPath,
          rule: "GENERIC_SECRET_ASSIGNMENT",
          message: "偵測到疑似明文密鑰／密碼指派（如 API_KEY=... 或 PASSWORD=...），請改用佔位字元（例如 YOUR_API_KEY）。",
        });
        break;
      }
    }
  }

  if (value.includes("?") || value.includes("&")) {
    SENSITIVE_QUERY_PARAM_REGEX.lastIndex = 0;
    let match;
    while ((match = SENSITIVE_QUERY_PARAM_REGEX.exec(value)) !== null) {
      const candidate = match[1] ?? "";
      if (!PLACEHOLDER_VALUE.test(candidate)) {
        findings.push({
          path: currentPath,
          rule: "URL_QUERY_SECRET",
          message: "偵測到網址查詢參數內含疑似憑證或簽章（api_key / token / password / sig），請移除。",
        });
        break;
      }
    }
  }
}

function walkValue(value, currentPath, findings, depth) {
  if (depth > MAX_SCAN_DEPTH) {
    findings.push({
      path: currentPath,
      rule: "MAX_DEPTH_EXCEEDED",
      message: `資料巢狀深度超過安全上限（${MAX_SCAN_DEPTH} 層）。`,
    });
    return;
  }

  if (typeof value === "string") {
    scanString(value, currentPath, findings);
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => walkValue(item, `${currentPath}[${index}]`, findings, depth + 1));
    return;
  }

  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      const keyFindings = [];
      scanString(key, `${currentPath}.<key>`, keyFindings);
      findings.push(...keyFindings);
      const safeKeyPath = keyFindings.length > 0 ? `${currentPath}.<redacted-key>` : `${currentPath}.${key}`;
      walkValue(nested, safeKeyPath, findings, depth + 1);
    }
  }
}

export function scanForSecrets(input) {
  const findings = [];
  walkValue(input, "kickoff", findings, 0);
  return findings;
}
