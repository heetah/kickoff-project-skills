(() => {
  "use strict";

  const ACCEPTED_STATUSES = new Set(["accepted", "confirmed"]);
  const PROPOSED_STATUSES = new Set(["proposed", "assumed", "to-be-confirmed"]);
  const CONTROL_AND_BIDI_REGEX = /[\x00-\x1F\x7F\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF]/g;

  const I18N = {
    en: {
      htmlLang: "en",
      skipLink: "Skip to main content",
      navLabel: "Quick navigation",
      navOverview: "Goals",
      navGuide: "Start Guide",
      navArchitecture: "Architecture",
      navTechnology: "Tech & Setup",
      navTasks: "Tasks",
      roleBarLabel: "Select your role",
      roleBarHeading: "Select your engineering role",
      roleBarHint: "Switch roles to focus the kickoff guide and architecture view on your work.",
      roleTabsLabel: "Engineering roles",
      overviewHeading: "Project Goals & First Demo Acceptance",
      guideHeading: "My Kickoff Guide",
      architectureHeading: "Architecture & Flow",
      technologyHeading: "Technology Decisions & Prerequisites",
      tasksHeading: "Team Ownership & Initial Tasks",
      asideLabel: "Workspace navigation and project info",
      asideNavHeading: "Workspace Navigation",
      sideNavOverview: "Goals & MVP",
      sideNavGuide: "My Kickoff Guide",
      sideNavArchitecture: "Architecture & Flow",
      sideNavTechnology: "Tech & Setup",
      sideNavTasks: "Tasks & Ownership",
      asideMetaHeading: "Version & Source",
      asideChannelsHeading: "Team Channels",
      loadingTitle: "Loading Kickoff data…",
      docTitleSuffix: "Kickoff Guide",
      defaultTagline: "Project kickoff and technical onboarding guide",
      versionBadge: (v) => `Version ${v}`,
      updatedBadge: (d) => `Updated ${d}`,
      leadBadge: (lead) => `Lead: ${lead}`,
      draftBadge: "Draft Preview",
      draftStrong: "Draft Preview (Not Finalized)",
      draftBody:
        " — Built with --allow-draft. Pending required technology decisions or incomplete fields may exist; for lead review only, not for official team kickoff.",
      allRolesPill: "All Roles (Overview)",
      summaryProblem: "Problem",
      summaryTargetUsers: "Target Users",
      summaryConstraints: "Constraints",
      summaryMvpScope: "MVP Scope",
      summaryOutOfScope: "Out of Scope",
      scenarioHeading: (id) => `First Demo Acceptance Scenario (${id})`,
      scenarioInput: "Input: ",
      scenarioOutcome: "Expected Outcome: ",
      copyCommand: "Copy Command",
      workflowHeading: "Collaboration Workflow",
      changelogHeading: "What Changed",
      progressLabel: (done, total) => `Progress ${done} / ${total}`,
      noChecklistItems: "No checklist items",
      roleResponsibilityHeading: (name) => `${name}'s Responsibilities`,
      allRolesGuideHint:
        "Showing kickoff checklist items for all roles. Select a role above to focus on your personal onboarding view.",
      emptyChecklist: "No checklist items for this role yet.",
      initialTaskGroup: "Initial Task",
      taskAcceptanceInline: (title, acceptance) => `${title} — Acceptance: ${acceptance}`,
      copy: "Copy",
      copied: "Copied",
      copyFailed: "Copy failed",
      conceptHeading: (title) => `Recommended Starter Exercise: ${title}`,
      conceptBadge: "Adjacent Concept",
      conceptExercise: "Exercise: ",
      conceptReference: (host) => `Official Reference (${host}) ↗`,
      primaryFlowHeading: "Primary Demo Flow",
      secondaryFlowHeading: "Secondary / Branching Connections",
      emptyFlow: "No edges defined in architecture yet.",
      yourModuleBadge: "Your Module",
      ownerBadge: (name) => `Owner: ${name}`,
      edgeOutPrefix: (toName) => `Out → ${toName}`,
      edgeInPrefix: (fromName) => `In ← ${fromName}`,
      edgePrimaryTag: "Primary",
      edgeBranchTag: "Branch",
      openQuestionLabel: "Open Question: ",
      prerequisitesHeading: "Environment Prerequisites",
      setupRefLabel: "Setup Guide: ",
      emptyTech: "No technology decisions documented yet.",
      moduleBadge: (name) => `Module: ${name}`,
      yourTaskBadge: "Your Task",
      taskAcceptanceLabel: "Acceptance: ",
      taskTechLabel: (list) => `Required Tech: ${list}`,
      taskDepsLabel: (list) => `Depends On: ${list}`,
      emptyTasks: "No initial tasks defined for this role.",
      feedbackActionHost: (host) => `Report Progress / Blocker (${host}) ↗`,
      feedbackAction: "Report Progress / Blocker ↗",
      repoActionHost: (host) => `Open Project Repo (${host}) ↗`,
      repoAction: "Open Project Repo ↗",
      copySummary: "Copy Progress Summary",
      summaryRoleAll: "All",
      summaryLineRole: (r) => `Role: ${r}`,
      summaryLineProgress: (p) => `Progress: ${p}`,
      downloadJson: "Download kickoff.json",
      viewRawJson: "View Raw kickoff.json",
      metaVersion: "Kickoff Version",
      metaUpdated: "Updated Date",
      metaLead: "Project Lead",
      metaTemplate: "Starter Template",
      metaQuickstart: "Quickstart",
      issueTitle: (version, roleName) =>
        `[Kickoff ${version}] ${roleName ? `${roleName} ` : ""}Onboarding Report`,
      issueProject: (name) => `Project: ${name}`,
      issueVersion: (v) => `Kickoff Version: ${v}`,
      issueRole: (r) => `Role: ${r}`,
      issueProgress: (p) => `Checklist Progress: ${p}`,
      issueSectionType: "## Report Type",
      issueCheckDemo: "- [ ] First demo passed",
      issueCheckBlocker: "- [ ] Hit an environment or documentation blocker",
      issueSectionDetails: "## Details & Command Output",
      errorHeading: "Unable to load Kickoff data",
      errorBody:
        "If you opened index.html directly via file://, ensure kickoff-data.js is alongside index.html or run a local static server (e.g. npx serve . or python -m http.server 8080).",
      errorDetails: (msg) => `Error details: ${msg}`,
      statuses: {
        accepted: "Accepted",
        confirmed: "Confirmed",
        proposed: "Proposed",
        assumed: "Assumed",
        "to-be-confirmed": "To Be Confirmed",
        superseded: "Superseded",
      },
      workflowKeys: {
        defaultBranch: "Default Branch",
        baseBranch: "Base Branch",
        branching: "Branching Strategy",
        branchStrategy: "Branching Strategy",
        branchPrefix: "Branch Naming",
        prTarget: "PR Target",
        prPolicy: "PR Policy",
        reviewPolicy: "Review Policy",
        reviewers: "Reviewers",
        ciChecks: "CI Checks",
        commitConvention: "Commit Convention",
        releaseCadence: "Release Cadence",
        notes: "Notes",
      },
    },
    "zh-TW": {
      htmlLang: "zh-Hant",
      skipLink: "跳至主要內容",
      navLabel: "快捷導覽",
      navOverview: "專案目標",
      navGuide: "角色開工",
      navArchitecture: "架構流程",
      navTechnology: "工具決策",
      navTasks: "分工任務",
      roleBarLabel: "選擇你的角色",
      roleBarHeading: "選擇你的工程角色",
      roleBarHint: "切換角色後，開工指南與架構重點會即時聚焦到你的工作。",
      roleTabsLabel: "工程角色",
      overviewHeading: "專案目標與首次 Demo 驗收",
      guideHeading: "我的開工指南",
      architectureHeading: "架構與主流程",
      technologyHeading: "技術決策與環境前置",
      tasksHeading: "團隊分工與初始任務",
      asideLabel: "頁內導覽與專案資訊",
      asideNavHeading: "工作區導覽",
      sideNavOverview: "專案目標與 MVP",
      sideNavGuide: "我的開工指南",
      sideNavArchitecture: "架構與主流程",
      sideNavTechnology: "技術決策與環境",
      sideNavTasks: "團隊分工與任務",
      asideMetaHeading: "版本與來源",
      asideChannelsHeading: "團隊溝通頻道",
      loadingTitle: "載入 Kickoff 資料中…",
      docTitleSuffix: "Kickoff 導覽",
      defaultTagline: "專案開工與技術導覽",
      versionBadge: (v) => `版本 ${v}`,
      updatedBadge: (d) => `更新 ${d}`,
      leadBadge: (lead) => `負責人：${lead}`,
      draftBadge: "草稿預覽",
      draftStrong: "草稿預覽模式（尚未定案）",
      draftBody:
        " — 此版本以 --allow-draft 建置，可能仍含待確認的必要技術決策或未填欄位，僅供負責人內部檢視，請勿作為正式開工依據。",
      allRolesPill: "全部角色（總覽）",
      summaryProblem: "要解決的問題",
      summaryTargetUsers: "目標使用者",
      summaryConstraints: "關鍵限制",
      summaryMvpScope: "MVP 範圍",
      summaryOutOfScope: "本次不做（Out of Scope）",
      scenarioHeading: (id) => `首次 Demo 驗收情境（${id}）`,
      scenarioInput: "輸入：",
      scenarioOutcome: "預期輸出：",
      copyCommand: "複製驗收指令",
      workflowHeading: "協作與分支規範",
      changelogHeading: "版本變更紀錄",
      progressLabel: (done, total) => `開工進度 ${done} / ${total}`,
      noChecklistItems: "尚無檢核項目",
      roleResponsibilityHeading: (name) => `${name} 的責任範圍`,
      allRolesGuideHint:
        "目前顯示全部角色的開工檢核項目。點選上方角色標籤，可切換為個人專屬開工視角。",
      emptyChecklist: "此角色目前沒有待辦檢核項目。",
      initialTaskGroup: "初始任務",
      taskAcceptanceInline: (title, acceptance) => `${title} — 驗收：${acceptance}`,
      copy: "複製",
      copied: "已複製",
      copyFailed: "複製失敗",
      conceptHeading: (title) => `建議開工練習：${title}`,
      conceptBadge: "相鄰概念",
      conceptExercise: "小練習：",
      conceptReference: (host) => `官方參考文件（${host}） ↗`,
      primaryFlowHeading: "主要 Demo 流程",
      secondaryFlowHeading: "分支與次要連線",
      emptyFlow: "目前架構尚未定義連線流程。",
      yourModuleBadge: "你的模組",
      ownerBadge: (name) => `負責：${name}`,
      edgeOutPrefix: (toName) => `輸出 → ${toName}`,
      edgeInPrefix: (fromName) => `輸入 ← ${fromName}`,
      edgePrimaryTag: "主流程",
      edgeBranchTag: "分支",
      openQuestionLabel: "待確認事項：",
      prerequisitesHeading: "環境前置條件",
      setupRefLabel: "設定說明位置：",
      emptyTech: "目前尚未登錄技術決策。",
      moduleBadge: (name) => `模組：${name}`,
      yourTaskBadge: "你的任務",
      taskAcceptanceLabel: "驗收條件：",
      taskTechLabel: (list) => `所需技術：${list}`,
      taskDepsLabel: (list) => `前置任務：${list}`,
      emptyTasks: "目前視角尚無初始任務。",
      feedbackActionHost: (host) => `回報開工進度／卡點（${host}） ↗`,
      feedbackAction: "回報開工進度／卡點 ↗",
      repoActionHost: (host) => `開啟專案 Repo（${host}） ↗`,
      repoAction: "開啟專案 Repo ↗",
      copySummary: "複製目前進度摘要",
      summaryRoleAll: "全部",
      summaryLineRole: (r) => `角色：${r}`,
      summaryLineProgress: (p) => `開工進度：${p}`,
      downloadJson: "下載 kickoff.json",
      viewRawJson: "檢視原始 kickoff.json",
      metaVersion: "Kickoff 版本",
      metaUpdated: "更新日期",
      metaLead: "專案負責人",
      metaTemplate: "起始模板",
      metaQuickstart: "快速開始",
      issueTitle: (version, roleName) =>
        `[Kickoff ${version}] ${roleName ? `${roleName} ` : ""}開工回報`,
      issueProject: (name) => `專案：${name}`,
      issueVersion: (v) => `Kickoff 版本：${v}`,
      issueRole: (r) => `角色：${r}`,
      issueProgress: (p) => `目前開工進度：${p}`,
      issueSectionType: "## 回報類型",
      issueCheckDemo: "- [ ] 已跑通首次 Demo",
      issueCheckBlocker: "- [ ] 遇到環境或文件卡點",
      issueSectionDetails: "## 詳細說明與指令輸出",
      errorHeading: "無法載入 Kickoff 資料",
      errorBody:
        "若你是直接雙擊開啟 HTML（file://），瀏覽器安全政策會阻擋讀取同目錄的 JSON。請確認同目錄包含 kickoff-data.js，或在網站目錄啟動靜態伺服器（例如 npx serve . 或 python -m http.server 8080）後再開啟。",
      errorDetails: (msg) => `錯誤細節：${msg}`,
      statuses: {
        accepted: "已採用",
        confirmed: "已確認",
        proposed: "待確認",
        assumed: "假設採用",
        "to-be-confirmed": "待確認",
        superseded: "已取代",
      },
      workflowKeys: {
        defaultBranch: "預設分支",
        baseBranch: "基底分支",
        branching: "分支策略",
        branchStrategy: "分支策略",
        branchPrefix: "分支命名規範",
        prTarget: "PR 目標分支",
        prPolicy: "PR 規範",
        reviewPolicy: "審閱流程",
        reviewers: "審閱者",
        ciChecks: "CI 檢查",
        commitConvention: "Commit 規範",
        releaseCadence: "發布節奏",
        notes: "補充說明",
      },
    },
  };

  function resolveLocale(meta) {
    return meta && meta.locale === "zh-TW" ? "zh-TW" : "en";
  }

  function applyStaticTranslations(t) {
    document.documentElement.lang = t.htmlLang;

    const nodes = document.querySelectorAll("[data-i18n]");
    nodes.forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (key && Object.hasOwn(t, key) && typeof t[key] === "string") {
        node.textContent = t[key];
      }
    });

    const siteNav = document.getElementById("site-nav");
    if (siteNav) siteNav.setAttribute("aria-label", t.navLabel);

    const roleBar = document.getElementById("role-bar");
    if (roleBar) roleBar.setAttribute("aria-label", t.roleBarLabel);

    const rolePills = document.getElementById("role-pills");
    if (rolePills) rolePills.setAttribute("aria-label", t.roleTabsLabel);

    const aside = document.getElementById("workspace-aside");
    if (aside) aside.setAttribute("aria-label", t.asideLabel);
  }

  function sanitizeSingleLineCommand(raw) {
    return String(raw ?? "").replace(CONTROL_AND_BIDI_REGEX, " ").trim();
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "className") {
        node.className = value;
      } else if (key === "text") {
        node.textContent = String(value);
      } else if (key.startsWith("on") && typeof value === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else {
        node.setAttribute(key, String(value));
      }
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child === undefined || child === null || child === false) continue;
      node.append(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  function safeExternalUrl(raw) {
    if (typeof raw !== "string" || !raw.trim()) return null;
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
      if (parsed.username || parsed.password) return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }

  function isGitForgeUrl(raw) {
    const safe = safeExternalUrl(raw);
    if (!safe) return null;
    try {
      const parsed = new URL(safe);
      const host = parsed.hostname.toLowerCase();
      const validHost =
        host === "github.com" ||
        host.endsWith(".github.com") ||
        host === "gitlab.com" ||
        host.endsWith(".gitlab.com") ||
        /^github\.[a-z0-9.-]+$/.test(host) ||
        /^gitlab\.[a-z0-9.-]+$/.test(host);
      return validHost ? safe : null;
    } catch {
      return null;
    }
  }

  function resolveRepoRefLink(ref, meta) {
    if (typeof ref !== "string") return null;
    const trimmed = ref.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) {
      return safeExternalUrl(trimmed);
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null;
    if (trimmed.includes("\\") || trimmed.split("/").some((segment) => segment === "..")) return null;

    const repoHref = isGitForgeUrl(meta?.repoUrl);
    if (!repoHref) return null;

    const cleanRepo = repoHref.replace(/\/+$/, "");
    const branch = typeof meta?.repoBranch === "string" && meta.repoBranch.trim()
      ? meta.repoBranch.trim()
      : "main";
    const cleanRef = trimmed.replace(/^\/+/, "");
    if (!cleanRef) return null;
    return safeExternalUrl(`${cleanRepo}/blob/${encodeURIComponent(branch)}/${cleanRef}`);
  }

  function urlHostLabel(urlString) {
    try {
      return new URL(urlString).hostname;
    } catch {
      return "";
    }
  }

  function storageKey(meta, suffix) {
    let pathname = "/";
    try {
      pathname = window.location.pathname || "/";
    } catch {
      pathname = "/";
    }
    const parts = [
      "kickoff-site",
      encodeURIComponent(pathname),
      encodeURIComponent(meta?.projectName || "kickoff"),
      suffix,
    ];
    return parts.join("::");
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota, private browsing, or restricted iframe errors.
    }
  }

  function hashString(input) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(36);
  }

  function prereqItemKey(decisionId, step) {
    const raw = `${decisionId}::${step}`;
    const slug =
      String(decisionId ?? "")
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 32) || "item";
    return `prereq:${slug}:${hashString(raw)}`;
  }

  function loadChecklist(meta) {
    const safe = Object.create(null);
    try {
      const raw = safeStorageGet(storageKey(meta, "checklist"));
      if (!raw) return safe;
      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return safe;
      }
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "boolean") {
          safe[key] = value;
        }
      }
    } catch {
      return safe;
    }
    return safe;
  }

  function saveChecklist(meta, state) {
    try {
      safeStorageSet(storageKey(meta, "checklist"), JSON.stringify(state));
    } catch {
      // Ignore serialization or storage errors.
    }
  }

  function loadSavedRole(meta) {
    return safeStorageGet(storageKey(meta, "role"));
  }

  function saveRole(meta, roleId) {
    safeStorageSet(storageKey(meta, "role"), roleId);
  }

  const copyTimers = new WeakMap();

  function setButtonCopyFeedback(button, label) {
    if (!button) return;
    if (!button.dataset.originalLabel) {
      button.dataset.originalLabel = button.textContent || "";
    }
    const existingTimer = copyTimers.get(button);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }
    button.textContent = label;
    const timerId = setTimeout(() => {
      button.textContent = button.dataset.originalLabel || label;
      copyTimers.delete(button);
    }, 1600);
    copyTimers.set(button, timerId);
  }

  function fallbackCopyText(text) {
    if (!document.body) return false;
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);

    const selection = document.getSelection();
    const savedRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }

    document.body.removeChild(textarea);
    if (savedRange && selection) {
      try {
        selection.removeAllRanges();
        selection.addRange(savedRange);
      } catch {
        // Ignore selection restore errors.
      }
    }
    return copied;
  }

  function copyText(text, button, t) {
    const value = String(text ?? "");
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(value)
        .then(() => {
          setButtonCopyFeedback(button, t.copied);
        })
        .catch(() => {
          const ok = fallbackCopyText(value);
          setButtonCopyFeedback(button, ok ? t.copied : t.copyFailed);
        });
      return;
    }
    const ok = fallbackCopyText(value);
    setButtonCopyFeedback(button, ok ? t.copied : t.copyFailed);
  }

  function downloadBundleJson(data) {
    const jsonText = `${JSON.stringify(data, null, 2)}\n`;
    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const link = el("a", {
      href: objectUrl,
      download: "kickoff.json",
      style: "display:none",
    });
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }

  function buildFeedbackHref(meta, roleName, checklistSummary, t) {
    const baseUrl = safeExternalUrl(meta.feedbackUrl);
    if (!baseUrl) return null;
    const url = new URL(baseUrl);
    if (url.protocol === "https:" && url.hostname === "github.com" && url.pathname.endsWith("/issues/new")) {
      const title = t.issueTitle(meta.version, roleName);
      const body = [
        t.issueProject(meta.projectName),
        t.issueVersion(meta.version),
        roleName ? t.issueRole(roleName) : "",
        checklistSummary ? t.issueProgress(checklistSummary) : "",
        "",
        t.issueSectionType,
        t.issueCheckDemo,
        t.issueCheckBlocker,
        "",
        t.issueSectionDetails,
        "",
      ]
        .filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""))
        .join("\n");
      url.searchParams.set("title", title);
      url.searchParams.set("body", body);
    }
    return url.toString();
  }

  function renderRefNode(rawRef, meta) {
    const trimmed = typeof rawRef === "string" ? rawRef.trim() : "";
    if (!trimmed) return null;
    const resolved = resolveRepoRefLink(trimmed, meta);
    if (resolved) {
      return el("a", {
        href: resolved,
        target: "_blank",
        rel: "noopener noreferrer",
        title: resolved,
        text: `${trimmed} ↗`,
      });
    }
    return document.createTextNode(trimmed);
  }

  function renderWorkflowPanel(workflow, t) {
    if (!workflow) return null;

    if (typeof workflow === "string") {
      if (!workflow.trim()) return null;
      return el("div", { id: "workflow", className: "minor-panel stack-tight" }, [
        el("h3", { text: t.workflowHeading }),
        el("p", { text: workflow }),
      ]);
    }

    if (Array.isArray(workflow)) {
      const items = workflow.map((item) => String(item ?? "").trim()).filter(Boolean);
      if (items.length === 0) return null;
      return el("div", { id: "workflow", className: "minor-panel stack-tight" }, [
        el("h3", { text: t.workflowHeading }),
        el(
          "ul",
          { className: "list-plain small" },
          items.map((item) => el("li", { text: item })),
        ),
      ]);
    }

    if (typeof workflow === "object") {
      const rows = [];
      for (const [key, value] of Object.entries(workflow)) {
        if (value === undefined || value === null) continue;
        const label = Object.hasOwn(t.workflowKeys, key) ? t.workflowKeys[key] : key;
        if (Array.isArray(value)) {
          const items = value.map((v) => String(v ?? "").trim()).filter(Boolean);
          if (items.length === 0) continue;
          rows.push(
            el("div", { className: "workflow-row" }, [
              el("dt", { text: label }),
              el(
                "dd",
                {},
                el(
                  "ul",
                  { className: "list-plain small" },
                  items.map((item) => el("li", { text: item })),
                ),
              ),
            ]),
          );
        } else {
          const str = String(value).trim();
          if (!str) continue;
          rows.push(
            el("div", { className: "workflow-row" }, [
              el("dt", { text: label }),
              el("dd", { text: str }),
            ]),
          );
        }
      }
      if (rows.length === 0) return null;
      return el("div", { id: "workflow", className: "minor-panel stack-tight" }, [
        el("h3", { text: t.workflowHeading }),
        el("dl", { className: "workflow-list" }, rows),
      ]);
    }

    return null;
  }

  function renderChangelogPanel(changelog, t) {
    if (!Array.isArray(changelog) || changelog.length === 0) return null;

    const entries = changelog
      .map((entry) => {
        if (typeof entry === "string") {
          const text = entry.trim();
          if (!text) return null;
          return el("li", { className: "changelog-entry" }, [el("p", { className: "small", text })]);
        }
        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          const version = typeof entry.version === "string" ? entry.version.trim() : "";
          const date =
            typeof entry.date === "string"
              ? entry.date.trim()
              : typeof entry.updatedAt === "string"
                ? entry.updatedAt.trim()
                : "";
          const summary = [entry.summary, entry.description, entry.notes, entry.note, entry.title, entry.message]
            .find((v) => typeof v === "string" && v.trim())
            ?.trim();
          const rawChanges = Array.isArray(entry.changes)
            ? entry.changes
            : Array.isArray(entry.items)
              ? entry.items
              : Array.isArray(entry.notes)
                ? entry.notes
                : [];
          const changes = rawChanges.map((item) => String(item ?? "").trim()).filter(Boolean);

          if (!version && !date && !summary && changes.length === 0) return null;

          return el("li", { className: "changelog-entry" }, [
            version || date
              ? el("div", { className: "changelog-head" }, [
                  version ? el("span", { className: "badge badge-neutral", text: version }) : null,
                  date ? el("span", { className: "small muted", text: date }) : null,
                ])
              : null,
            summary ? el("p", { className: "small", text: summary }) : null,
            changes.length > 0
              ? el(
                  "ul",
                  { className: "list-plain small" },
                  changes.map((c) => el("li", { text: c })),
                )
              : null,
          ]);
        }
        return null;
      })
      .filter(Boolean);

    if (entries.length === 0) return null;

    return el("div", { id: "changelog", className: "minor-panel stack-tight" }, [
      el("h3", { text: t.changelogHeading }),
      el("ul", { className: "changelog-list" }, entries),
    ]);
  }

  function renderAsideChannels(channels) {
    const panel = document.getElementById("aside-channels-panel");
    const list = document.getElementById("aside-channels");
    if (!panel || !list) return;

    if (!Array.isArray(channels) || channels.length === 0) {
      panel.hidden = true;
      list.replaceChildren();
      return;
    }

    const items = channels
      .map((channel) => {
        if (typeof channel === "string") {
          const text = channel.trim();
          if (!text) return null;
          const href = safeExternalUrl(text);
          return el("li", { className: "channel-item small" }, [
            href
              ? el("a", {
                  className: "channel-link",
                  href,
                  target: "_blank",
                  rel: "noopener noreferrer",
                  text: `${urlHostLabel(href) || text} ↗`,
                })
              : el("span", { text }),
          ]);
        }
        if (channel && typeof channel === "object" && !Array.isArray(channel)) {
          const name = [channel.name, channel.label, channel.title, channel.channel, channel.platform]
            .find((v) => typeof v === "string" && v.trim())
            ?.trim();
          const href = safeExternalUrl(channel.url || channel.href || channel.link);
          const note = [channel.description, channel.purpose, channel.note]
            .find((v) => typeof v === "string" && v.trim())
            ?.trim();

          if (!name && !href && !note) return null;

          return el("li", { className: "channel-item small" }, [
            href
              ? el("a", {
                  className: "channel-link",
                  href,
                  target: "_blank",
                  rel: "noopener noreferrer",
                  title: href,
                  text: `${name || urlHostLabel(href) || href} ↗`,
                })
              : name
                ? el("strong", { text: name })
                : null,
            note ? el("span", { className: "muted", text: note }) : null,
          ]);
        }
        return null;
      })
      .filter(Boolean);

    if (items.length === 0) {
      panel.hidden = true;
      list.replaceChildren();
      return;
    }

    list.replaceChildren(...items);
    panel.hidden = false;
  }

  function renderKickoff(data, source) {
    const meta = data.meta || {};
    const doc = data.document || {};
    const concepts = Array.isArray(data.concepts) ? data.concepts : [];
    const workRoles = Array.isArray(doc.workRoles) ? doc.workRoles : [];
    const nodes = Array.isArray(doc.architecture?.nodes) ? doc.architecture.nodes : [];
    const edges = Array.isArray(doc.architecture?.edges) ? doc.architecture.edges : [];
    const primaryFlow = Array.isArray(doc.architecture?.primaryFlow) ? doc.architecture.primaryFlow : [];
    const technologyDecisions = Array.isArray(doc.technologyDecisions) ? doc.technologyDecisions : [];
    const tasks = Array.isArray(doc.tasks) ? doc.tasks : [];

    const locale = resolveLocale(meta);
    const t = I18N[locale];
    applyStaticTranslations(t);

    const rolesById = new Map(workRoles.map((role) => [role.id, role]));
    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    const edgesById = new Map(edges.map((edge) => [edge.id, edge]));
    const decisionsById = new Map(technologyDecisions.map((decision) => [decision.id, decision]));
    const tasksById = new Map(tasks.map((task) => [task.id, task]));

    document.title = `${meta.projectName} · ${t.docTitleSuffix}`;
    document.getElementById("brand-title").textContent = meta.projectName;
    document.getElementById("project-name").textContent = meta.projectName;
    document.getElementById("project-tagline").textContent =
      meta.tagline || doc.summary?.problem || t.defaultTagline;

    const badges = document.getElementById("meta-badges");
    badges.replaceChildren(
      el("span", { className: "badge badge-hero", text: t.versionBadge(meta.version) }),
      el("span", { className: "badge badge-hero", text: t.updatedBadge(meta.updatedAt) }),
      el("span", { className: "badge badge-hero", text: t.leadBadge(meta.lead) }),
      meta.draft ? el("span", { className: "badge badge-proposed", text: t.draftBadge }) : null,
    );

    const draftBanner = document.getElementById("draft-banner");
    if (draftBanner) {
      if (meta.draft) {
        draftBanner.hidden = false;
        draftBanner.replaceChildren(el("strong", { text: t.draftStrong }), t.draftBody);
      } else {
        draftBanner.hidden = true;
      }
    }

    const checklist = loadChecklist(meta);
    let urlRole = null;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      urlRole = urlParams.get("role");
    } catch {
      urlRole = null;
    }
    let selectedRoleId = urlRole || loadSavedRole(meta) || "all";
    if (selectedRoleId !== "all" && !rolesById.has(selectedRoleId)) {
      selectedRoleId = "all";
    }

    function setRole(roleId) {
      selectedRoleId = roleId;
      saveRole(meta, roleId);
      try {
        const nextUrl = new URL(window.location.href);
        if (roleId === "all") {
          nextUrl.searchParams.delete("role");
        } else {
          nextUrl.searchParams.set("role", roleId);
        }
        window.history.replaceState({}, "", nextUrl);
      } catch {
        // Ignore history restrictions in sandboxed iframes or file:// origins.
      }
      renderDynamicSections();
    }

    function renderOverview() {
      const body = document.getElementById("overview-body");
      const summary = doc.summary || {};
      const scenario = doc.scenario || {};

      const summaryPairs = [
        [t.summaryProblem, summary.problem],
        [t.summaryTargetUsers, summary.targetUsers],
        [t.summaryConstraints, summary.constraints],
        [t.summaryMvpScope, summary.mvpScope],
        [t.summaryOutOfScope, summary.outOfScope],
      ].filter(([, value]) => typeof value === "string" && value.trim());

      const summaryGrid = el(
        "dl",
        { className: "summary-grid" },
        summaryPairs.map(([label, value]) =>
          el("div", { className: "kv-card" }, [
            el("dt", { text: label }),
            el("dd", { text: value }),
          ]),
        ),
      );

      const scenarioPanel = el("div", { className: "minor-panel stack-tight" }, [
        el("div", { className: "panel-head" }, [
          el("h3", { text: t.scenarioHeading(scenario.scenarioId || "") }),
        ]),
        el("p", {}, [el("strong", { text: t.scenarioInput }), scenario.input || ""]),
        el("p", {}, [el("strong", { text: t.scenarioOutcome }), scenario.expectedOutcome || ""]),
        scenario.verification
          ? (() => {
              const safeCommand = sanitizeSingleLineCommand(scenario.verification);
              return el("div", { className: "code-row" }, [
                el("code", { text: safeCommand }),
                el("button", {
                  type: "button",
                  className: "button button-subtle",
                  text: t.copyCommand,
                  onClick: (event) => copyText(safeCommand, event.currentTarget, t),
                }),
              ]);
            })()
          : null,
      ]);

      const workflowPanel = renderWorkflowPanel(meta.workflow, t);
      const changelogPanel = renderChangelogPanel(meta.changelog, t);

      body.replaceChildren(
        ...[summaryGrid, scenarioPanel, workflowPanel, changelogPanel].filter(Boolean),
      );
    }

    function renderRolePills() {
      const container = document.getElementById("role-pills");
      const pills = [{ id: "all", name: t.allRolesPill }, ...workRoles];
      container.replaceChildren(
        ...pills.map((role) =>
          el("button", {
            type: "button",
            role: "tab",
            className: "role-pill",
            "aria-selected": String(selectedRoleId === role.id),
            text: role.name,
            onClick: () => setRole(role.id),
          }),
        ),
      );
    }

    function renderGuide() {
      const body = document.getElementById("guide-body");
      const progressEl = document.getElementById("checklist-progress");
      const selectedRole = selectedRoleId === "all" ? null : rolesById.get(selectedRoleId);

      const relevantTasks = selectedRole
        ? tasks.filter((task) => task.ownerRoleId === selectedRole.id)
        : tasks;

      const relevantDecisionIds = new Set();
      for (const task of relevantTasks) {
        const reqIds = Array.isArray(task.requiredDecisionIds) ? task.requiredDecisionIds : [];
        for (const decisionId of reqIds) {
          relevantDecisionIds.add(decisionId);
        }
      }
      if (selectedRole) {
        for (const decision of technologyDecisions) {
          if (decision.ownerRoleId === selectedRole.id && ACCEPTED_STATUSES.has(decision.status)) {
            relevantDecisionIds.add(decision.id);
          }
        }
      }

      const checklistItems = [];
      const seenPrereqKeys = new Map();
      for (const decisionId of relevantDecisionIds) {
        const decision = decisionsById.get(decisionId);
        if (!decision || !ACCEPTED_STATUSES.has(decision.status)) continue;
        const prerequisites = Array.isArray(decision.prerequisites) ? decision.prerequisites : [];
        for (const step of prerequisites) {
          const baseKey = prereqItemKey(decision.id, step);
          const count = (seenPrereqKeys.get(baseKey) || 0) + 1;
          seenPrereqKeys.set(baseKey, count);
          const key = count === 1 ? baseKey : `${baseKey}:${count}`;
          checklistItems.push({
            key,
            isPrereq: true,
            rawStep: step,
            group: decision.name,
            text: step,
          });
        }
      }
      for (const task of relevantTasks) {
        checklistItems.push({
          key: `task:${task.id}`,
          isPrereq: false,
          group: t.initialTaskGroup,
          text: t.taskAcceptanceInline(task.title, task.acceptance),
        });
      }

      const doneCount = checklistItems.filter((item) => checklist[item.key]).length;
      progressEl.textContent = checklistItems.length
        ? t.progressLabel(doneCount, checklistItems.length)
        : t.noChecklistItems;

      const sections = [];

      if (selectedRole) {
        sections.push(
          el("div", { className: "minor-panel highlight stack-tight" }, [
            el("h3", { text: t.roleResponsibilityHeading(selectedRole.name) }),
            el("p", { text: selectedRole.responsibility }),
          ]),
        );
      } else {
        sections.push(
          el("p", {
            className: "muted",
            text: t.allRolesGuideHint,
          }),
        );
      }

      if (checklistItems.length > 0) {
        sections.push(
          el(
            "ul",
            { className: "checklist" },
            checklistItems.map((item) => {
              const isChecked = Boolean(checklist[item.key]);
              const checkboxId = `chk-${item.key}`;
              const checkbox = el("input", {
                type: "checkbox",
                id: checkboxId,
                ...(isChecked ? { checked: "" } : {}),
                onChange: (event) => {
                  checklist[item.key] = event.currentTarget.checked;
                  saveChecklist(meta, checklist);
                  renderGuide();
                },
              });
              return el("li", { className: isChecked ? "checked" : "" }, [
                checkbox,
                el("label", { for: checkboxId, className: "check-label" }, [
                  el("strong", { text: `[${item.group}] ` }),
                  item.text,
                ]),
                item.isPrereq
                  ? el("button", {
                      type: "button",
                      className: "button button-subtle button-copy",
                      text: t.copy,
                      onClick: (event) => copyText(item.rawStep, event.currentTarget, t),
                    })
                  : null,
              ]);
            }),
          ),
        );
      } else {
        sections.push(el("p", { className: "muted small", text: t.emptyChecklist }));
      }

      const matchedConcepts = concepts.filter((concept) =>
        relevantDecisionIds.has(concept.decisionId),
      );
      for (const matchedConcept of matchedConcepts) {
        const refUrl = safeExternalUrl(matchedConcept.reference);
        sections.push(
          el("div", { className: "minor-panel stack-tight" }, [
            el("div", { className: "panel-head" }, [
              el("h3", { text: t.conceptHeading(matchedConcept.title) }),
              el("span", { className: "badge badge-accepted", text: t.conceptBadge }),
            ]),
            el("p", { text: matchedConcept.explanation }),
            el("p", {}, [el("strong", { text: t.conceptExercise }), matchedConcept.exercise]),
            refUrl
              ? el("p", { className: "small" }, [
                  el("a", {
                    href: refUrl,
                    target: "_blank",
                    rel: "noopener noreferrer",
                    title: refUrl,
                    text: t.conceptReference(urlHostLabel(refUrl)),
                  }),
                ])
              : null,
          ]),
        );
      }

      body.replaceChildren(...sections);
      renderHeroAndAsideActions(
        selectedRole?.name || "",
        checklistItems.length ? `${doneCount}/${checklistItems.length}` : "",
      );
    }

    function renderArchitecture() {
      const body = document.getElementById("architecture-body");
      const ownedNodeIds = new Set(
        selectedRoleId === "all"
          ? []
          : tasks.filter((task) => task.ownerRoleId === selectedRoleId).map((task) => task.nodeId),
      );

      const nodeOwnersById = new Map();
      for (const task of tasks) {
        const role = rolesById.get(task.ownerRoleId);
        if (!role) continue;
        const list = nodeOwnersById.get(task.nodeId) || [];
        if (!list.some((item) => item.id === role.id)) {
          list.push(role);
          nodeOwnersById.set(task.nodeId, list);
        }
      }

      const primaryEdgeSet = new Set(primaryFlow);
      const flowItems = [];
      primaryFlow.forEach((edgeId, idx) => {
        const edge = edgesById.get(edgeId);
        if (!edge) return;
        const fromNode = nodesById.get(edge.fromNodeId);
        const toNode = nodesById.get(edge.toNodeId);
        if (idx === 0 && fromNode) {
          flowItems.push(
            el("span", {
              className: `flow-node${ownedNodeIds.has(fromNode.id) ? " owned" : ""}`,
              text: fromNode.name,
            }),
          );
        }
        flowItems.push(el("span", { className: "flow-arrow", text: `— ${edge.label} →` }));
        if (toNode) {
          flowItems.push(
            el("span", {
              className: `flow-node${ownedNodeIds.has(toNode.id) ? " owned" : ""}`,
              text: toNode.name,
            }),
          );
        }
      });

      const flowSection = el("div", { className: "minor-panel stack-tight" }, [
        el("h3", { text: t.primaryFlowHeading }),
        flowItems.length > 0
          ? el("div", { className: "flow-strip" }, flowItems)
          : el("p", { className: "small muted", text: t.emptyFlow }),
      ]);

      const secondaryEdges = edges.filter((edge) => !primaryEdgeSet.has(edge.id));
      const secondarySection =
        secondaryEdges.length > 0
          ? el("div", { className: "minor-panel stack-tight" }, [
              el("h3", { text: t.secondaryFlowHeading }),
              el(
                "ul",
                { className: "edge-list" },
                secondaryEdges.map((edge) => {
                  const fromNode = nodesById.get(edge.fromNodeId);
                  const toNode = nodesById.get(edge.toNodeId);
                  return el("li", { className: "edge-item" }, [
                    el("span", {
                      className: `edge-node${ownedNodeIds.has(edge.fromNodeId) ? " owned" : ""}`,
                      text: fromNode ? fromNode.name : edge.fromNodeId,
                    }),
                    el("span", { className: "edge-arrow", text: `— ${edge.label} →` }),
                    el("span", {
                      className: `edge-node${ownedNodeIds.has(edge.toNodeId) ? " owned" : ""}`,
                      text: toNode ? toNode.name : edge.toNodeId,
                    }),
                  ]);
                }),
              ),
            ])
          : null;

      const nodeCards = el(
        "div",
        { className: "node-grid" },
        nodes.map((node) => {
          const isOwned = ownedNodeIds.has(node.id);
          const owners = nodeOwnersById.get(node.id) || [];
          const outgoingEdges = edges.filter((edge) => edge.fromNodeId === node.id);
          const incomingEdges = edges.filter((edge) => edge.toNodeId === node.id);

          const edgeTags = [
            ...incomingEdges.map((edge) => {
              const fromNode = nodesById.get(edge.fromNodeId);
              const isPrimary = primaryEdgeSet.has(edge.id);
              return el("div", { className: "node-edge-tag" }, [
                el("span", {}, [
                  el("span", {
                    className: "node-edge-dir",
                    text: t.edgeInPrefix(fromNode ? fromNode.name : edge.fromNodeId),
                  }),
                  ` (${edge.label})`,
                ]),
                el("span", {
                  className: `badge ${isPrimary ? "badge-primary" : "badge-branch"}`,
                  text: isPrimary ? t.edgePrimaryTag : t.edgeBranchTag,
                }),
              ]);
            }),
            ...outgoingEdges.map((edge) => {
              const toNode = nodesById.get(edge.toNodeId);
              const isPrimary = primaryEdgeSet.has(edge.id);
              return el("div", { className: "node-edge-tag" }, [
                el("span", {}, [
                  el("span", {
                    className: "node-edge-dir",
                    text: t.edgeOutPrefix(toNode ? toNode.name : edge.toNodeId),
                  }),
                  ` (${edge.label})`,
                ]),
                el("span", {
                  className: `badge ${isPrimary ? "badge-primary" : "badge-branch"}`,
                  text: isPrimary ? t.edgePrimaryTag : t.edgeBranchTag,
                }),
              ]);
            }),
          ];

          return el("article", { className: `minor-panel stack-tight${isOwned ? " highlight" : ""}` }, [
            el("div", { className: "panel-head" }, [
              el("h3", { text: node.name }),
              el("div", { className: "card-meta" }, [
                ...owners.map((owner) =>
                  el("span", {
                    className: "badge badge-neutral",
                    text: t.ownerBadge(owner.name),
                  }),
                ),
                isOwned ? el("span", { className: "badge badge-accepted", text: t.yourModuleBadge }) : null,
              ]),
            ]),
            el("p", { className: "small muted", text: node.description }),
            edgeTags.length > 0 ? el("div", { className: "node-edges" }, edgeTags) : null,
          ]);
        }),
      );

      body.replaceChildren(...[flowSection, secondarySection, nodeCards].filter(Boolean));
    }

    function renderTechnology() {
      const body = document.getElementById("technology-body");
      if (technologyDecisions.length === 0) {
        body.replaceChildren(el("p", { className: "muted small", text: t.emptyTech }));
        return;
      }

      const cards = technologyDecisions.map((decision) => {
        const owner = rolesById.get(decision.ownerRoleId);
        const badgeClass = ACCEPTED_STATUSES.has(decision.status)
          ? "badge-accepted"
          : PROPOSED_STATUSES.has(decision.status)
            ? "badge-proposed"
            : "badge-superseded";

        const statusLabel = Object.hasOwn(t.statuses, decision.status)
          ? t.statuses[decision.status]
          : decision.status;

        const sourceRefs = Array.isArray(decision.sourceRefs) ? decision.sourceRefs : [];
        const refs = sourceRefs
          .map((ref) => ({ raw: ref, url: safeExternalUrl(ref) }))
          .filter((item) => typeof item.raw === "string" && item.raw.trim());

        const prerequisites = Array.isArray(decision.prerequisites) ? decision.prerequisites : [];
        const setupNode = renderRefNode(decision.setupRef, meta);

        return el("article", { className: "minor-panel stack-tight" }, [
          el("div", { className: "panel-head" }, [
            el("h3", { text: decision.name }),
            el("div", { className: "card-meta" }, [
              el("span", {
                className: `badge ${badgeClass}`,
                text: statusLabel,
              }),
              owner ? el("span", { className: "badge badge-neutral", text: t.ownerBadge(owner.name) }) : null,
            ]),
          ]),
          el("p", { text: decision.rationale }),
          decision.openQuestion
            ? el("p", { className: "small" }, [
                el("strong", { text: t.openQuestionLabel }),
                decision.openQuestion,
              ])
            : null,
          prerequisites.length > 0
            ? el("div", { className: "stack-tight" }, [
                el("strong", { className: "small", text: t.prerequisitesHeading }),
                el(
                  "ul",
                  { className: "prereq-list small" },
                  prerequisites.map((step) =>
                    el("li", { className: "prereq-item" }, [
                      el("span", { className: "prereq-text", text: step }),
                      el("button", {
                        type: "button",
                        className: "button button-subtle button-copy",
                        text: t.copy,
                        onClick: (event) => copyText(step, event.currentTarget, t),
                      }),
                    ]),
                  ),
                ),
              ])
            : null,
          setupNode ? el("p", { className: "small muted" }, [t.setupRefLabel, setupNode]) : null,
          refs.length > 0
            ? el(
                "div",
                { className: "card-meta small" },
                refs.map((item) =>
                  item.url
                    ? el("a", {
                        href: item.url,
                        target: "_blank",
                        rel: "noopener noreferrer",
                        text: `${item.raw} ↗`,
                      })
                    : el("span", { className: "muted", text: item.raw }),
                ),
              )
            : null,
        ]);
      });

      body.replaceChildren(...cards);
    }

    function renderTasks() {
      const body = document.getElementById("tasks-body");
      if (tasks.length === 0) {
        body.replaceChildren(el("p", { className: "muted small", text: t.emptyTasks }));
        return;
      }

      const cards = tasks.map((task) => {
        const owner = rolesById.get(task.ownerRoleId);
        const node = nodesById.get(task.nodeId);
        const isMine = selectedRoleId !== "all" && task.ownerRoleId === selectedRoleId;
        const depIds = Array.isArray(task.dependsOnIds) ? task.dependsOnIds : [];
        const reqIds = Array.isArray(task.requiredDecisionIds) ? task.requiredDecisionIds : [];
        const depNames = depIds.map((id) => tasksById.get(id)?.title || id);
        const techNames = reqIds.map((id) => decisionsById.get(id)?.name || id);
        const listSeparator = locale === "zh-TW" ? "、" : ", ";

        return el("article", { className: `minor-panel stack-tight${isMine ? " highlight" : ""}` }, [
          el("div", { className: "panel-head" }, [
            el("h3", { text: task.title }),
            el("div", { className: "card-meta" }, [
              owner ? el("span", { className: "badge badge-neutral", text: owner.name }) : null,
              node ? el("span", { className: "badge badge-neutral", text: t.moduleBadge(node.name) }) : null,
              isMine ? el("span", { className: "badge badge-accepted", text: t.yourTaskBadge }) : null,
            ]),
          ]),
          el("p", {}, [el("strong", { text: t.taskAcceptanceLabel }), task.acceptance]),
          techNames.length > 0
            ? el("p", { className: "small muted", text: t.taskTechLabel(techNames.join(listSeparator)) })
            : null,
          depNames.length > 0
            ? el("p", { className: "small muted", text: t.taskDepsLabel(depNames.join(listSeparator)) })
            : null,
        ]);
      });

      body.replaceChildren(...cards);
    }

    function renderHeroAndAsideActions(roleName, progressText) {
      const heroActions = document.getElementById("hero-actions");
      const asideActions = document.getElementById("aside-actions");
      const feedbackHref = buildFeedbackHref(meta, roleName, progressText, t);
      const repoHref = safeExternalUrl(meta.repoUrl);

      const heroButtons = [];
      if (feedbackHref) {
        const host = urlHostLabel(feedbackHref);
        heroButtons.push(
          el("a", {
            className: "button button-primary",
            href: feedbackHref,
            target: "_blank",
            rel: "noopener noreferrer",
            title: feedbackHref,
            text: host ? t.feedbackActionHost(host) : t.feedbackAction,
          }),
        );
      }
      if (repoHref) {
        const host = urlHostLabel(repoHref);
        heroButtons.push(
          el("a", {
            className: "button",
            href: repoHref,
            target: "_blank",
            rel: "noopener noreferrer",
            title: repoHref,
            text: host ? t.repoActionHost(host) : t.repoAction,
          }),
        );
      }
      heroActions.replaceChildren(...heroButtons);

      const summaryText = [
        `[${meta.projectName} ${meta.version}]`,
        t.summaryLineRole(roleName || t.summaryRoleAll),
        progressText ? t.summaryLineProgress(progressText) : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const isLocalOrSingleFile = window.location.protocol === "file:" || source === "inline";
      const rawJsonControl = isLocalOrSingleFile
        ? el("button", {
            type: "button",
            className: "button",
            text: t.downloadJson,
            onClick: () => downloadBundleJson(data),
          })
        : el("a", {
            className: "button",
            href: "./kickoff.json",
            target: "_blank",
            rel: "noopener noreferrer",
            text: t.viewRawJson,
          });

      asideActions.replaceChildren(
        el("button", {
          type: "button",
          className: "button",
          text: t.copySummary,
          onClick: (event) => copyText(summaryText, event.currentTarget, t),
        }),
        rawJsonControl,
      );
    }

    function renderAsideMeta() {
      const list = document.getElementById("aside-meta");
      const entries = [
        [t.metaVersion, document.createTextNode(meta.version || "")],
        [t.metaUpdated, document.createTextNode(meta.updatedAt || "")],
        [t.metaLead, document.createTextNode(meta.lead || "")],
      ];

      if (doc.template) {
        entries.push([
          t.metaTemplate,
          document.createTextNode(`${doc.template.templateId}@${doc.template.pinnedRef}`),
        ]);
        const quickstartNode = renderRefNode(doc.template.quickstartRef, meta);
        if (quickstartNode) {
          entries.push([t.metaQuickstart, quickstartNode]);
        }
      }

      list.replaceChildren(
        ...entries.map(([label, valueNode]) =>
          el("div", {}, [el("dt", { text: label }), el("dd", {}, valueNode)]),
        ),
      );

      renderAsideChannels(meta.channels);
    }

    function renderDynamicSections() {
      renderRolePills();
      renderGuide();
      renderArchitecture();
      renderTasks();
    }

    renderOverview();
    renderTechnology();
    renderAsideMeta();
    renderDynamicSections();
    document.getElementById("content-grid").hidden = false;
  }

  async function loadKickoffBundle() {
    if (window.__KICKOFF_DATA__ && typeof window.__KICKOFF_DATA__ === "object") {
      return { data: window.__KICKOFF_DATA__, source: "global" };
    }

    const inlineEl = document.getElementById("kickoff-data");
    if (inlineEl && inlineEl.textContent && inlineEl.textContent.trim()) {
      return { data: JSON.parse(inlineEl.textContent), source: "inline" };
    }

    const response = await fetch("./kickoff.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return { data: await response.json(), source: "fetch" };
  }

  async function boot() {
    try {
      const { data, source } = await loadKickoffBundle();
      renderKickoff(data, source);
    } catch (error) {
      const fallbackLocale =
        typeof navigator !== "undefined" &&
        typeof navigator.language === "string" &&
        navigator.language.toLowerCase().startsWith("zh")
          ? "zh-TW"
          : "en";
      const t = I18N[fallbackLocale];
      applyStaticTranslations(t);
      const banner = document.getElementById("error-banner");
      if (banner) {
        banner.hidden = false;
        banner.replaceChildren(
          el("h2", { text: t.errorHeading }),
          el("p", { text: t.errorBody }),
          el("p", {
            className: "small muted",
            text: t.errorDetails(error instanceof Error ? error.message : String(error)),
          }),
        );
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      void boot();
    });
  } else {
    void boot();
  }
})();
