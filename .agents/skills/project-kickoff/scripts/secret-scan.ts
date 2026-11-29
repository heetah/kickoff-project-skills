export interface SecretFinding {
  path: string;
  rule: string;
  message: string;
}

interface SecretRule {
  rule: string;
  pattern: RegExp;
  message: string;
}

const SECRET_RULES: readonly SecretRule[] = [
  {
    rule: "PRIVATE_KEY_BLOCK",
    pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/,
    message: "偵測到私鑰 PEM 區塊，請移除私鑰內容。",
  },
  {
    rule: "OPENAI_API_KEY",
    pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/,
    message: "偵測到疑似 OpenAI API Key，請改用佔位字元（例如 YOUR_OPENAI_API_KEY）。",
  },
  {
    rule: "GITHUB_TOKEN",
    pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
    message: "偵測到疑似 GitHub Token，請移除並改用環境變數說明。",
  },
  {
    rule: "AWS_ACCESS_KEY",
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
    message: "偵測到疑似 AWS Access Key ID，請移除憑證。",
  },
  {
    rule: "SLACK_TOKEN",
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/,
    message: "偵測到疑似 Slack Token，請移除憑證。",
  },
  {
    rule: "GOOGLE_API_KEY",
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/,
    message: "偵測到疑似 Google API Key，請移除憑證。",
  },
  {
    rule: "URL_INLINE_CREDENTIALS",
    pattern: /\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@[^/\s]+/i,
    message: "偵測到網址內含帳號與密碼（user:pass@host），請改用不含密碼的範例網址。",
  },
  {
    rule: "BEARER_TOKEN",
    pattern: /\bBearer\s+[A-Za-z0-9._-]{24,}\b/,
    message: "偵測到疑似 Bearer Token，請改用佔位範例。",
  },
];

function walkValue(value: unknown, currentPath: string, findings: SecretFinding[]): void {
  if (typeof value === "string") {
    for (const { rule, pattern, message } of SECRET_RULES) {
      if (pattern.test(value)) {
        findings.push({ path: currentPath, rule, message });
      }
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => walkValue(item, `${currentPath}[${index}]`, findings));
    return;
  }

  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      walkValue(nested, `${currentPath}.${key}`, findings);
    }
  }
}

export function scanForSecrets(input: unknown): SecretFinding[] {
  const findings: SecretFinding[] = [];
  walkValue(input, "kickoff", findings);
  return findings;
}
