const BIDI_OR_INVISIBLE_REGEX = /[\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF]/;
const SINGLE_LINE_CONTROL_REGEX = /[\x00-\x1F\x7F]|\u001B\[[0-9;]*[A-Za-z]/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;
const VALID_TECH_STATUSES = new Set(["proposed", "accepted", "superseded"]);
const VALID_LOCALES = new Set(["en", "zh-TW"]);

const RISKY_SHELL_PATTERNS = [
  {
    pattern: /\b(?:curl|wget)\b[^\n|]*\|\s*(?:ba|z|da)?sh\b/i,
    reason: "不可包含直接從網路下載並透過管線執行 shell 的指令（如 curl ... | sh）。",
  },
  {
    pattern: /\b(?:powershell|pwsh)\b[^\n]*-(?:e|enc|encodedcommand)\b/i,
    reason: "不可包含經過編碼的 PowerShell 執行參數（-EncodedCommand）。",
  },
  {
    pattern: /\bbase64\b[^\n|]*-d\b[^\n|]*\|\s*(?:ba|z|da)?sh\b/i,
    reason: "不可包含解碼後直接送進 shell 執行的指令。",
  },
];

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkAllowedKeys(obj, allowedKeys, path, issues) {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      issues.push({
        code: "INVALID_DOCUMENT",
        path: `${path}.${key}`,
        message: `不允許的額外欄位「${key}」。`,
      });
    }
  }
}

function isValidOptionalHttpUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > 2048) return false;
  if (SINGLE_LINE_CONTROL_REGEX.test(trimmed) || BIDI_OR_INVISIBLE_REGEX.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (parsed.username || parsed.password) return false;
    return true;
  } catch {
    return false;
  }
}

function isSafeRefOrUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > 2048) return false;
  if (SINGLE_LINE_CONTROL_REGEX.test(trimmed) || BIDI_OR_INVISIBLE_REGEX.test(trimmed)) return false;

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
      if (parsed.username || parsed.password) return false;
      return true;
    } catch {
      return false;
    }
  }

  if (trimmed.startsWith("/") || trimmed.startsWith("\\") || trimmed.includes("\\")) return false;
  return !trimmed.split("/").some((segment) => segment === "..");
}

function expectString(value, path, issues, { maxLen = 4000, required = false } = {}) {
  if (typeof value !== "string") {
    issues.push({ code: "INVALID_DOCUMENT", path, message: "欄位必須是字串。" });
    return "";
  }
  if (required && !value.trim()) {
    issues.push({ code: "REQUIRED_FIELD", path, message: "請填寫此欄位。" });
  }
  if (value.length > maxLen) {
    issues.push({ code: "INVALID_DOCUMENT", path, message: `長度不可超過 ${maxLen} 字元。` });
  }
  return value;
}

function expectStringArray(value, path, issues, { maxItems = 100, maxItemLen = 2000 } = {}) {
  if (!Array.isArray(value)) {
    issues.push({ code: "INVALID_DOCUMENT", path, message: "欄位必須是字串陣列。" });
    return [];
  }
  if (value.length > maxItems) {
    issues.push({ code: "INVALID_DOCUMENT", path, message: `項目數量不可超過 ${maxItems} 筆。` });
  }
  return value.map((item, idx) => expectString(item, `${path}[${idx}]`, issues, { maxLen: maxItemLen }));
}

function cyclicTaskIds(tasks) {
  const outstandingCount = new Map();
  const dependents = new Map();
  const ready = [];

  for (const [id, task] of tasks) {
    const dependencies = new Set(task.dependsOnIds.filter((dep) => tasks.has(dep)));
    outstandingCount.set(id, dependencies.size);
    if (dependencies.size === 0) {
      ready.push(id);
    }
    for (const dep of dependencies) {
      const related = dependents.get(dep) ?? [];
      related.push(id);
      dependents.set(dep, related);
    }
  }

  for (const readyId of ready) {
    outstandingCount.delete(readyId);
    for (const dependentId of dependents.get(readyId) ?? []) {
      const remaining = (outstandingCount.get(dependentId) ?? 0) - 1;
      outstandingCount.set(dependentId, remaining);
      if (remaining === 0) {
        ready.push(dependentId);
      }
    }
  }

  return [...outstandingCount.keys()];
}

function checkStringsForBidi(value, path, issues, depth = 0) {
  if (depth > 32) return;
  if (typeof value === "string") {
    if (BIDI_OR_INVISIBLE_REGEX.test(value)) {
      issues.push({
        code: "INVALID_DOCUMENT",
        path,
        message: "包含隱藏控制字元或 Unicode 雙向覆寫字元（BiDi/zero-width），請移除。",
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => checkStringsForBidi(item, `${path}[${index}]`, issues, depth + 1));
    return;
  }
  if (isPlainObject(value)) {
    for (const [key, nested] of Object.entries(value)) {
      checkStringsForBidi(nested, `${path}.${key}`, issues, depth + 1);
    }
  }
}

function checkCommandField(value, path, issues, singleLine) {
  if (singleLine && SINGLE_LINE_CONTROL_REGEX.test(value)) {
    issues.push({
      code: "INVALID_DOCUMENT",
      path,
      message: "單行指令欄位不可包含換行、ANSI 轉義碼或其他控制字元。",
    });
  }
  for (const { pattern, reason } of RISKY_SHELL_PATTERNS) {
    if (pattern.test(value)) {
      issues.push({ code: "INVALID_DOCUMENT", path, message: reason });
    }
  }
}

export function validateKickoffBundleSchema(input, options = {}) {
  const issues = [];
  const allowDraft = Boolean(options.allowDraft);

  if (!isPlainObject(input)) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff", message: "根節點必須是 JSON 物件。" });
    return { bundle: null, issues };
  }

  checkAllowedKeys(input, ["meta", "document", "concepts"], "kickoff", issues);

  // 1. Validate meta
  if (!isPlainObject(input.meta)) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta", message: "meta 必須是物件。" });
    return { bundle: null, issues };
  }
  checkAllowedKeys(
    input.meta,
    [
      "projectName",
      "tagline",
      "version",
      "updatedAt",
      "lead",
      "repoUrl",
      "feedbackUrl",
      "draft",
      "locale",
      "repoBranch",
      "workflow",
      "channels",
      "changelog",
    ],
    "kickoff.meta",
    issues,
  );

  let locale = "en";
  if (input.meta.locale !== undefined) {
    const rawLocale = expectString(input.meta.locale, "kickoff.meta.locale", issues, { maxLen: 16 });
    if (typeof input.meta.locale === "string" && !VALID_LOCALES.has(rawLocale)) {
      issues.push({
        code: "INVALID_DOCUMENT",
        path: "kickoff.meta.locale",
        message: 'locale 必須是 "en" 或 "zh-TW"。',
      });
    } else if (VALID_LOCALES.has(rawLocale)) {
      locale = rawLocale;
    }
  }

  const repoBranch =
    input.meta.repoBranch === undefined
      ? "main"
      : expectString(input.meta.repoBranch, "kickoff.meta.repoBranch", issues, { maxLen: 120 }).trim();

  const workflow =
    input.meta.workflow === undefined
      ? ""
      : expectString(input.meta.workflow, "kickoff.meta.workflow", issues, { maxLen: 1000 });

  const channels =
    input.meta.channels === undefined
      ? []
      : Array.isArray(input.meta.channels)
        ? input.meta.channels.map((channel, idx) => {
            const p = `kickoff.meta.channels[${idx}]`;
            if (!isPlainObject(channel)) {
              issues.push({ code: "INVALID_DOCUMENT", path: p, message: "channel 必須是物件。" });
              return { label: "", url: "" };
            }
            checkAllowedKeys(channel, ["label", "url"], p, issues);
            const label = expectString(channel.label, `${p}.label`, issues, { maxLen: 80, required: true });
            const url = expectString(channel.url, `${p}.url`, issues, { maxLen: 2048, required: true });
            if (typeof channel.url === "string" && url.trim() && !isValidOptionalHttpUrl(url)) {
              issues.push({
                code: "INVALID_DOCUMENT",
                path: `${p}.url`,
                message: "必須是有效的 http:// 或 https:// 網址（不含帳密與控制字元）。",
              });
            }
            return { label, url };
          })
        : (issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta.channels", message: "channels 必須是陣列。" }), []);
  if (channels.length > 10) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta.channels", message: "channels 數量不可超過 10 筆。" });
  }

  const changelog =
    input.meta.changelog === undefined
      ? []
      : Array.isArray(input.meta.changelog)
        ? input.meta.changelog.map((entry, idx) => {
            const p = `kickoff.meta.changelog[${idx}]`;
            if (!isPlainObject(entry)) {
              issues.push({ code: "INVALID_DOCUMENT", path: p, message: "changelog 項目必須是物件。" });
              return { version: "", date: "", summary: "" };
            }
            checkAllowedKeys(entry, ["version", "date", "summary"], p, issues);
            return {
              version: expectString(entry.version, `${p}.version`, issues, { maxLen: 64, required: true }),
              date: expectString(entry.date, `${p}.date`, issues, { maxLen: 64, required: true }),
              summary: expectString(entry.summary, `${p}.summary`, issues, { maxLen: 1000, required: true }),
            };
          })
        : (issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta.changelog", message: "changelog 必須是陣列。" }), []);
  if (changelog.length > 30) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta.changelog", message: "changelog 數量不可超過 30 筆。" });
  }

  const meta = {
    projectName: expectString(input.meta.projectName, "kickoff.meta.projectName", issues, { maxLen: 200, required: true }),
    tagline: input.meta.tagline === undefined ? "" : expectString(input.meta.tagline, "kickoff.meta.tagline", issues, { maxLen: 400 }),
    version: expectString(input.meta.version, "kickoff.meta.version", issues, { maxLen: 64, required: true }),
    updatedAt: expectString(input.meta.updatedAt, "kickoff.meta.updatedAt", issues, { maxLen: 64, required: true }),
    lead: expectString(input.meta.lead, "kickoff.meta.lead", issues, { maxLen: 200, required: true }),
    repoUrl: input.meta.repoUrl === undefined ? "" : expectString(input.meta.repoUrl, "kickoff.meta.repoUrl", issues, { maxLen: 2048 }),
    feedbackUrl: input.meta.feedbackUrl === undefined ? "" : expectString(input.meta.feedbackUrl, "kickoff.meta.feedbackUrl", issues, { maxLen: 2048 }),
    locale,
    repoBranch,
    workflow,
    channels,
    changelog,
    ...(input.meta.draft !== undefined ? { draft: input.meta.draft } : {}),
  };

  if (meta.updatedAt.trim() && !ISO_DATE_REGEX.test(meta.updatedAt.trim())) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta.updatedAt", message: "日期格式須為 YYYY-MM-DD 或 ISO-8601。" });
  }
  if (!isValidOptionalHttpUrl(meta.repoUrl)) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta.repoUrl", message: "必須是有效的 http:// 或 https:// 網址（不含帳密與控制字元），或留空。" });
  }
  if (!isValidOptionalHttpUrl(meta.feedbackUrl)) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta.feedbackUrl", message: "必須是有效的 http:// 或 https:// 網址（不含帳密與控制字元），或留空。" });
  }
  if (input.meta.draft !== undefined && typeof input.meta.draft !== "boolean") {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.meta.draft", message: "draft 必須是布林值。" });
  }
  if (input.meta.draft === true && !allowDraft) {
    issues.push({
      code: "DRAFT_NOT_ALLOWED",
      path: "kickoff.meta.draft",
      message: "此 kickoff.json 標記為草稿（meta.draft: true），不可在嚴格發布模式發布；請移除 draft 旗標或改用 --allow-draft 預覽。",
    });
  }

  // 2. Validate document structure
  if (!isPlainObject(input.document)) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document", message: "document 必須是物件。" });
    return { bundle: null, issues };
  }
  const rawDoc = input.document;
  checkAllowedKeys(
    rawDoc,
    ["summary", "scenario", "architecture", "workRoles", "technologyDecisions", "tasks", "template"],
    "kickoff.document",
    issues,
  );

  if (!isPlainObject(rawDoc.summary) || !isPlainObject(rawDoc.scenario) || !isPlainObject(rawDoc.architecture)) {
    issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document", message: "summary、scenario 與 architecture 皆須為物件。" });
    return { bundle: null, issues };
  }

  checkAllowedKeys(rawDoc.summary, ["problem", "targetUsers", "constraints", "mvpScope", "outOfScope"], "kickoff.document.summary", issues);
  const summary = {
    problem: expectString(rawDoc.summary.problem, "kickoff.document.summary.problem", issues),
    targetUsers: expectString(rawDoc.summary.targetUsers, "kickoff.document.summary.targetUsers", issues),
    constraints: rawDoc.summary.constraints === undefined ? "" : expectString(rawDoc.summary.constraints, "kickoff.document.summary.constraints", issues),
    mvpScope: expectString(rawDoc.summary.mvpScope, "kickoff.document.summary.mvpScope", issues),
    outOfScope: rawDoc.summary.outOfScope === undefined ? "" : expectString(rawDoc.summary.outOfScope, "kickoff.document.summary.outOfScope", issues),
  };

  checkAllowedKeys(rawDoc.scenario, ["scenarioId", "input", "expectedOutcome", "verification"], "kickoff.document.scenario", issues);
  const scenario = {
    scenarioId: expectString(rawDoc.scenario.scenarioId, "kickoff.document.scenario.scenarioId", issues, { maxLen: 128 }),
    input: expectString(rawDoc.scenario.input, "kickoff.document.scenario.input", issues),
    expectedOutcome: expectString(rawDoc.scenario.expectedOutcome, "kickoff.document.scenario.expectedOutcome", issues),
    verification: expectString(rawDoc.scenario.verification, "kickoff.document.scenario.verification", issues),
  };

  checkAllowedKeys(rawDoc.architecture, ["nodes", "edges", "primaryFlow"], "kickoff.document.architecture", issues);
  const nodes = Array.isArray(rawDoc.architecture.nodes)
    ? rawDoc.architecture.nodes.map((node, idx) => {
        const p = `kickoff.document.architecture.nodes[${idx}]`;
        if (!isPlainObject(node)) {
          issues.push({ code: "INVALID_DOCUMENT", path: p, message: "節點必須是物件。" });
          return { id: "", name: "", description: "" };
        }
        checkAllowedKeys(node, ["id", "name", "description"], p, issues);
        return {
          id: expectString(node.id, `${p}.id`, issues, { maxLen: 64 }),
          name: expectString(node.name, `${p}.name`, issues, { maxLen: 200 }),
          description: expectString(node.description, `${p}.description`, issues, { maxLen: 2000 }),
        };
      })
    : (issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.architecture.nodes", message: "nodes 必須是陣列。" }), []);

  const edges = Array.isArray(rawDoc.architecture.edges)
    ? rawDoc.architecture.edges.map((edge, idx) => {
        const p = `kickoff.document.architecture.edges[${idx}]`;
        if (!isPlainObject(edge)) {
          issues.push({ code: "INVALID_DOCUMENT", path: p, message: "連線必須是物件。" });
          return { id: "", fromNodeId: "", toNodeId: "", label: "" };
        }
        checkAllowedKeys(edge, ["id", "fromNodeId", "toNodeId", "label"], p, issues);
        return {
          id: expectString(edge.id, `${p}.id`, issues, { maxLen: 64 }),
          fromNodeId: expectString(edge.fromNodeId, `${p}.fromNodeId`, issues, { maxLen: 64 }),
          toNodeId: expectString(edge.toNodeId, `${p}.toNodeId`, issues, { maxLen: 64 }),
          label: expectString(edge.label, `${p}.label`, issues, { maxLen: 200 }),
        };
      })
    : (issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.architecture.edges", message: "edges 必須是陣列。" }), []);

  const primaryFlow = expectStringArray(rawDoc.architecture.primaryFlow, "kickoff.document.architecture.primaryFlow", issues, { maxItems: 200, maxItemLen: 64 });

  const workRoles = Array.isArray(rawDoc.workRoles)
    ? rawDoc.workRoles.map((role, idx) => {
        const p = `kickoff.document.workRoles[${idx}]`;
        if (!isPlainObject(role)) {
          issues.push({ code: "INVALID_DOCUMENT", path: p, message: "角色必須是物件。" });
          return { id: "", name: "", responsibility: "" };
        }
        checkAllowedKeys(role, ["id", "name", "responsibility"], p, issues);
        return {
          id: expectString(role.id, `${p}.id`, issues, { maxLen: 64 }),
          name: expectString(role.name, `${p}.name`, issues, { maxLen: 200 }),
          responsibility: expectString(role.responsibility, `${p}.responsibility`, issues, { maxLen: 2000 }),
        };
      })
    : (issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.workRoles", message: "workRoles 必須是陣列。" }), []);

  const technologyDecisions = Array.isArray(rawDoc.technologyDecisions)
    ? rawDoc.technologyDecisions.map((decision, idx) => {
        const p = `kickoff.document.technologyDecisions[${idx}]`;
        if (!isPlainObject(decision)) {
          issues.push({ code: "INVALID_DOCUMENT", path: p, message: "技術決策必須是物件。" });
          return {
            id: "", name: "", status: "proposed", ownerRoleId: "",
            rationale: "", sourceRefs: [], openQuestion: "", prerequisites: [], setupRef: "",
          };
        }
        checkAllowedKeys(
          decision,
          ["id", "name", "status", "ownerRoleId", "rationale", "sourceRefs", "openQuestion", "prerequisites", "setupRef"],
          p,
          issues,
        );
        const status = expectString(decision.status, `${p}.status`, issues, { maxLen: 32 });
        if (!VALID_TECH_STATUSES.has(status)) {
          issues.push({ code: "INVALID_DOCUMENT", path: `${p}.status`, message: "status 必須是 proposed、accepted 或 superseded。" });
        }
        return {
          id: expectString(decision.id, `${p}.id`, issues, { maxLen: 64 }),
          name: expectString(decision.name, `${p}.name`, issues, { maxLen: 200 }),
          status,
          ownerRoleId: expectString(decision.ownerRoleId, `${p}.ownerRoleId`, issues, { maxLen: 64 }),
          rationale: expectString(decision.rationale, `${p}.rationale`, issues, { maxLen: 2000 }),
          sourceRefs: decision.sourceRefs === undefined ? [] : expectStringArray(decision.sourceRefs, `${p}.sourceRefs`, issues, { maxItems: 50, maxItemLen: 2048 }),
          openQuestion: decision.openQuestion === undefined ? "" : expectString(decision.openQuestion, `${p}.openQuestion`, issues, { maxLen: 2000 }),
          prerequisites: decision.prerequisites === undefined ? [] : expectStringArray(decision.prerequisites, `${p}.prerequisites`, issues, { maxItems: 50, maxItemLen: 1000 }),
          setupRef: decision.setupRef === undefined ? "" : expectString(decision.setupRef, `${p}.setupRef`, issues, { maxLen: 2048 }),
        };
      })
    : (issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.technologyDecisions", message: "technologyDecisions 必須是陣列。" }), []);

  const tasks = Array.isArray(rawDoc.tasks)
    ? rawDoc.tasks.map((task, idx) => {
        const p = `kickoff.document.tasks[${idx}]`;
        if (!isPlainObject(task)) {
          issues.push({ code: "INVALID_DOCUMENT", path: p, message: "任務必須是物件。" });
          return { id: "", title: "", ownerRoleId: "", nodeId: "", dependsOnIds: [], requiredDecisionIds: [], acceptance: "" };
        }
        checkAllowedKeys(
          task,
          ["id", "title", "ownerRoleId", "nodeId", "dependsOnIds", "requiredDecisionIds", "acceptance"],
          p,
          issues,
        );
        return {
          id: expectString(task.id, `${p}.id`, issues, { maxLen: 64 }),
          title: expectString(task.title, `${p}.title`, issues, { maxLen: 200 }),
          ownerRoleId: expectString(task.ownerRoleId, `${p}.ownerRoleId`, issues, { maxLen: 64 }),
          nodeId: expectString(task.nodeId, `${p}.nodeId`, issues, { maxLen: 64 }),
          dependsOnIds: task.dependsOnIds === undefined ? [] : expectStringArray(task.dependsOnIds, `${p}.dependsOnIds`, issues, { maxItems: 50, maxItemLen: 64 }),
          requiredDecisionIds: task.requiredDecisionIds === undefined ? [] : expectStringArray(task.requiredDecisionIds, `${p}.requiredDecisionIds`, issues, { maxItems: 50, maxItemLen: 64 }),
          acceptance: expectString(task.acceptance, `${p}.acceptance`, issues, { maxLen: 2000 }),
        };
      })
    : (issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.tasks", message: "tasks 必須是陣列。" }), []);

  let template = null;
  if (rawDoc.template !== null && rawDoc.template !== undefined) {
    if (!isPlainObject(rawDoc.template)) {
      issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.template", message: "template 必須是物件或 null。" });
    } else {
      checkAllowedKeys(rawDoc.template, ["templateId", "pinnedRef", "quickstartRef", "scenarioId"], "kickoff.document.template", issues);
      template = {
        templateId: expectString(rawDoc.template.templateId, "kickoff.document.template.templateId", issues, { maxLen: 128 }),
        pinnedRef: expectString(rawDoc.template.pinnedRef, "kickoff.document.template.pinnedRef", issues, { maxLen: 128 }),
        quickstartRef: expectString(rawDoc.template.quickstartRef, "kickoff.document.template.quickstartRef", issues, { maxLen: 2048 }),
        scenarioId: expectString(rawDoc.template.scenarioId, "kickoff.document.template.scenarioId", issues, { maxLen: 128 }),
      };
    }
  }

  const rawConcepts = input.concepts === undefined ? [] : input.concepts;
  const concepts = Array.isArray(rawConcepts)
    ? rawConcepts.map((concept, idx) => {
        const p = `kickoff.concepts[${idx}]`;
        if (!isPlainObject(concept)) {
          issues.push({ code: "INVALID_DOCUMENT", path: p, message: "concept 必須是物件。" });
          return { conceptKey: "", title: "", decisionId: "", explanation: "", exercise: "", reference: "" };
        }
        checkAllowedKeys(concept, ["conceptKey", "title", "decisionId", "explanation", "exercise", "reference"], p, issues);
        const reference = concept.reference === undefined ? "" : expectString(concept.reference, `${p}.reference`, issues, { maxLen: 2048 });
        if (!isValidOptionalHttpUrl(reference)) {
          issues.push({ code: "INVALID_DOCUMENT", path: `${p}.reference`, message: "reference 必須是有效的 http(s) 網址或留空。" });
        }
        return {
          conceptKey: expectString(concept.conceptKey, `${p}.conceptKey`, issues, { maxLen: 64, required: true }),
          title: expectString(concept.title, `${p}.title`, issues, { maxLen: 200, required: true }),
          decisionId: expectString(concept.decisionId, `${p}.decisionId`, issues, { maxLen: 64, required: true }),
          explanation: expectString(concept.explanation, `${p}.explanation`, issues, { maxLen: 2000, required: true }),
          exercise: expectString(concept.exercise, `${p}.exercise`, issues, { maxLen: 2000, required: true }),
          reference,
        };
      })
    : (issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.concepts", message: "concepts 必須是陣列。" }), []);

  // Collection bounds
  if (nodes.length > 100) issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.architecture.nodes", message: "架構節點最多 100 筆。" });
  if (edges.length > 200) issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.architecture.edges", message: "架構連線最多 200 筆。" });
  if (workRoles.length > 50) issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.workRoles", message: "工程角色最多 50 筆。" });
  if (technologyDecisions.length > 100) issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.technologyDecisions", message: "技術決策最多 100 筆。" });
  if (tasks.length > 100) issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.document.tasks", message: "任務最多 100 筆。" });
  if (concepts.length > 50) issues.push({ code: "INVALID_DOCUMENT", path: "kickoff.concepts", message: "最多 50 筆相鄰概念。" });

  const bundle = {
    meta,
    document: {
      summary,
      scenario,
      architecture: { nodes, edges, primaryFlow },
      workRoles,
      technologyDecisions,
      tasks,
      template,
    },
    concepts,
  };

  // 3. Domain & publication rules
  const domainIssues = [];
  function issue(code, path, message) {
    domainIssues.push({ code, path: `kickoff.document.${path}`, message });
  }
  function requireText(value, path) {
    if (!value.trim()) issue("REQUIRED_FIELD", path, "請填寫此欄位。");
  }
  function requireItems(items, path) {
    if (items.length === 0) issue("REQUIRED_FIELD", path, "請至少新增一筆。");
  }
  function indexIds(items, path) {
    const index = new Map();
    items.forEach((item, pos) => {
      const idPath = `${path}[${pos}].id`;
      requireText(item.id, idPath);
      if (index.has(item.id)) {
        issue("DUPLICATE_ID", idPath, `同一清單已有識別碼 ${item.id}。`);
      } else if (item.id.trim()) {
        index.set(item.id, item);
      }
    });
    return index;
  }
  function checkReference(index, id, path) {
    const found = index.get(id);
    if (!found) issue("UNKNOWN_REFERENCE", path, `找不到引用的識別碼 ${id || "（空白）"}。`);
    return found;
  }

  requireText(summary.problem, "summary.problem");
  requireText(summary.targetUsers, "summary.targetUsers");
  requireText(summary.mvpScope, "summary.mvpScope");
  for (const [field, value] of Object.entries(scenario)) {
    requireText(value, `scenario.${field}`);
  }
  requireItems(workRoles, "workRoles");
  requireItems(nodes, "architecture.nodes");
  requireItems(tasks, "tasks");

  const rolesById = indexIds(workRoles, "workRoles");
  const nodesById = indexIds(nodes, "architecture.nodes");
  const edgesById = indexIds(edges, "architecture.edges");
  const decisionsById = indexIds(technologyDecisions, "technologyDecisions");
  const tasksById = indexIds(tasks, "tasks");

  workRoles.forEach((role, pos) => {
    requireText(role.name, `workRoles[${pos}].name`);
    requireText(role.responsibility, `workRoles[${pos}].responsibility`);
  });
  nodes.forEach((node, pos) => requireText(node.name, `architecture.nodes[${pos}].name`));
  edges.forEach((edge, pos) => {
    const p = `architecture.edges[${pos}]`;
    checkReference(nodesById, edge.fromNodeId, `${p}.fromNodeId`);
    checkReference(nodesById, edge.toNodeId, `${p}.toNodeId`);
    requireText(edge.label, `${p}.label`);
  });

  if (edges.length > 0 || nodes.length > 1) {
    requireItems(primaryFlow, "architecture.primaryFlow");
  }
  let previousDestination;
  primaryFlow.forEach((edgeId, pos) => {
    const p = `architecture.primaryFlow[${pos}]`;
    const edge = checkReference(edgesById, edgeId, p);
    if (edge && previousDestination !== undefined && edge.fromNodeId !== previousDestination) {
      issue("DISCONNECTED_FLOW", p, "主流程的起點須接到上一條邊的終點。");
    }
    previousDestination = edge?.toNodeId;
  });

  technologyDecisions.forEach((decision, pos) => {
    const p = `technologyDecisions[${pos}]`;
    requireText(decision.name, `${p}.name`);
    checkReference(rolesById, decision.ownerRoleId, `${p}.ownerRoleId`);
    if (decision.status === "accepted") {
      requireText(decision.rationale, `${p}.rationale`);
      requireText(decision.setupRef, `${p}.setupRef`);
    }
    if (decision.status === "proposed") {
      requireText(decision.openQuestion, `${p}.openQuestion`);
    }
  });

  tasks.forEach((task, pos) => {
    const p = `tasks[${pos}]`;
    requireText(task.title, `${p}.title`);
    requireText(task.acceptance, `${p}.acceptance`);
    checkReference(rolesById, task.ownerRoleId, `${p}.ownerRoleId`);
    checkReference(nodesById, task.nodeId, `${p}.nodeId`);
    task.dependsOnIds.forEach((id, i) => checkReference(tasksById, id, `${p}.dependsOnIds[${i}]`));
    task.requiredDecisionIds.forEach((id, i) => {
      const dp = `${p}.requiredDecisionIds[${i}]`;
      const decision = checkReference(decisionsById, id, dp);
      if (decision && decision.status !== "accepted") {
        issue("TECHNOLOGY_PENDING", dp, `必要技術 ${decision.name} 須已採用。`);
      }
    });
  });

  const blockedByCycles = cyclicTaskIds(tasksById);
  if (blockedByCycles.length > 0) {
    issue("CYCLIC_DEPENDENCY", "tasks", `下列任務受循環依賴阻擋：${blockedByCycles.join("、")}。`);
  }

  if (template) {
    requireText(template.templateId, "template.templateId");
    requireText(template.pinnedRef, "template.pinnedRef");
    requireText(template.quickstartRef, "template.quickstartRef");
    requireText(template.scenarioId, "template.scenarioId");
    if (template.scenarioId && template.scenarioId !== scenario.scenarioId) {
      issue("UNKNOWN_REFERENCE", "template.scenarioId", "模板須支援目前的驗收情境。");
    }
  }

  for (const item of domainIssues) {
    if (allowDraft && (item.code === "TECHNOLOGY_PENDING" || item.code === "REQUIRED_FIELD")) {
      continue;
    }
    issues.push(item);
  }

  // 4. Security checks (BiDi, control chars, risky shell, safe refs)
  checkStringsForBidi(bundle, "kickoff", issues);

  if (scenario.verification) {
    checkCommandField(scenario.verification, "kickoff.document.scenario.verification", issues, true);
  }

  technologyDecisions.forEach((decision, dIdx) => {
    if (!isSafeRefOrUrl(decision.setupRef)) {
      issues.push({
        code: "INVALID_DOCUMENT",
        path: `kickoff.document.technologyDecisions[${dIdx}].setupRef`,
        message: "setupRef 須為安全的相對路徑（不可含 ..）或 http(s) 網址。",
      });
    }
    decision.sourceRefs.forEach((ref, rIdx) => {
      if (!isSafeRefOrUrl(ref)) {
        issues.push({
          code: "INVALID_DOCUMENT",
          path: `kickoff.document.technologyDecisions[${dIdx}].sourceRefs[${rIdx}]`,
          message: "sourceRefs 須為安全的相對路徑（不可含 ..）或 http(s) 網址。",
        });
      }
    });
    decision.prerequisites.forEach((step, pIdx) => {
      checkCommandField(step, `kickoff.document.technologyDecisions[${dIdx}].prerequisites[${pIdx}]`, issues, false);
    });
  });

  if (template && !isSafeRefOrUrl(template.quickstartRef)) {
    issues.push({
      code: "INVALID_DOCUMENT",
      path: "kickoff.document.template.quickstartRef",
      message: "quickstartRef 須為安全的相對路徑（不可含 ..）或 http(s) 網址。",
    });
  }

  const seenConcepts = new Set();
  concepts.forEach((concept, index) => {
    if (seenConcepts.has(concept.conceptKey)) {
      issues.push({
        code: "DUPLICATE_ID",
        path: `kickoff.concepts[${index}].conceptKey`,
        message: `重複的 conceptKey「${concept.conceptKey}」。`,
      });
    }
    seenConcepts.add(concept.conceptKey);
    if (!decisionsById.has(concept.decisionId)) {
      issues.push({
        code: "UNKNOWN_REFERENCE",
        path: `kickoff.concepts[${index}].decisionId`,
        message: `找不到對應的技術決策「${concept.decisionId}」。`,
      });
    }
  });

  return { bundle, issues };
}
