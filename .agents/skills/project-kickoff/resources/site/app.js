const STATUS_LABELS = Object.assign(Object.create(null), {
  accepted: "已採用",
  proposed: "待確認",
  superseded: "已取代",
});

const CONTROL_AND_BIDI_REGEX = /[\x00-\x1F\x7F\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF]/g;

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

function urlHostLabel(urlString) {
  try {
    return new URL(urlString).hostname;
  } catch {
    return "";
  }
}

function storageKey(meta, suffix) {
  const parts = [
    "kickoff-site",
    encodeURIComponent(window.location.pathname || "/"),
    encodeURIComponent(meta.projectName || "kickoff"),
    encodeURIComponent(meta.version || "v1"),
    suffix,
  ];
  return parts.join("::");
}

function loadChecklist(meta) {
  const safe = Object.create(null);
  try {
    const raw = localStorage.getItem(storageKey(meta, "checklist"));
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
    localStorage.setItem(storageKey(meta, "checklist"), JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

function copyText(text, button) {
  if (!navigator.clipboard) return;
  const original = button.textContent;
  navigator.clipboard.writeText(text).then(() => {
    button.textContent = "已複製";
    setTimeout(() => {
      button.textContent = original;
    }, 1600);
  }).catch(() => {
    button.textContent = "複製失敗";
    setTimeout(() => {
      button.textContent = original;
    }, 1600);
  });
}

function buildFeedbackHref(meta, roleName, checklistSummary) {
  const baseUrl = safeExternalUrl(meta.feedbackUrl);
  if (!baseUrl) return null;
  const url = new URL(baseUrl);
  if (url.protocol === "https:" && url.hostname === "github.com" && url.pathname.endsWith("/issues/new")) {
    const title = `[Kickoff ${meta.version}] ${roleName ? `${roleName} ` : ""}開工回報`;
    const body = [
      `專案：${meta.projectName}`,
      `Kickoff 版本：${meta.version}`,
      roleName ? `角色：${roleName}` : "",
      checklistSummary ? `目前開工進度：${checklistSummary}` : "",
      "",
      "## 回報類型",
      "- [ ] 已跑通首次 Demo",
      "- [ ] 遇到環境或文件卡點",
      "",
      "## 詳細說明與指令輸出",
      "",
    ].filter(Boolean).join("\n");
    url.searchParams.set("title", title);
    url.searchParams.set("body", body);
  }
  return url.toString();
}

function renderKickoff(data) {
  const { meta, document: doc, concepts = [] } = data;
  const rolesById = new Map(doc.workRoles.map((role) => [role.id, role]));
  const nodesById = new Map(doc.architecture.nodes.map((node) => [node.id, node]));
  const edgesById = new Map(doc.architecture.edges.map((edge) => [edge.id, edge]));
  const decisionsById = new Map(doc.technologyDecisions.map((decision) => [decision.id, decision]));
  const tasksById = new Map(doc.tasks.map((task) => [task.id, task]));

  document.title = `${meta.projectName} · Kickoff 導覽`;
  document.getElementById("brand-title").textContent = meta.projectName;
  document.getElementById("project-name").textContent = meta.projectName;
  document.getElementById("project-tagline").textContent =
    meta.tagline || doc.summary.problem || "專案開工與技術導覽";

  const badges = document.getElementById("meta-badges");
  badges.replaceChildren(
    el("span", { className: "badge badge-hero", text: `版本 ${meta.version}` }),
    el("span", { className: "badge badge-hero", text: `更新 ${meta.updatedAt}` }),
    el("span", { className: "badge badge-hero", text: `負責人：${meta.lead}` }),
    meta.draft ? el("span", { className: "badge badge-proposed", text: "草稿預覽" }) : null,
  );

  const draftBanner = document.getElementById("draft-banner");
  if (draftBanner) {
    if (meta.draft) {
      draftBanner.hidden = false;
      draftBanner.replaceChildren(
        el("strong", { text: "草稿預覽模式（尚未定案）" }),
        " — 此版本以 --allow-draft 建置，可能仍含待確認的必要技術決策或未填欄位，僅供負責人內部檢視，請勿作為正式開工依據。",
      );
    } else {
      draftBanner.hidden = true;
    }
  }

  const checklist = loadChecklist(meta);
  const urlParams = new URLSearchParams(window.location.search);
  let selectedRoleId = urlParams.get("role") || localStorage.getItem(storageKey(meta, "role")) || "all";
  if (selectedRoleId !== "all" && !rolesById.has(selectedRoleId)) {
    selectedRoleId = "all";
  }

  function setRole(roleId) {
    selectedRoleId = roleId;
    try {
      localStorage.setItem(storageKey(meta, "role"), roleId);
    } catch {
      // Ignore storage errors.
    }
    const nextUrl = new URL(window.location.href);
    if (roleId === "all") {
      nextUrl.searchParams.delete("role");
    } else {
      nextUrl.searchParams.set("role", roleId);
    }
    window.history.replaceState({}, "", nextUrl);
    renderDynamicSections();
  }

  function renderOverview() {
    const body = document.getElementById("overview-body");
    const summaryPairs = [
      ["要解決的問題", doc.summary.problem],
      ["目標使用者", doc.summary.targetUsers],
      ["關鍵限制", doc.summary.constraints],
      ["MVP 範圍", doc.summary.mvpScope],
      ["本次不做（Out of Scope）", doc.summary.outOfScope],
    ].filter(([, value]) => value && value.trim());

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
        el("h3", { text: `首次 Demo 驗收情境（${doc.scenario.scenarioId}）` }),
      ]),
      el("p", {}, [el("strong", { text: "輸入：" }), doc.scenario.input]),
      el("p", {}, [el("strong", { text: "預期輸出：" }), doc.scenario.expectedOutcome]),
      doc.scenario.verification
        ? (() => {
            const safeCommand = sanitizeSingleLineCommand(doc.scenario.verification);
            return el("div", { className: "code-row" }, [
              el("code", { text: safeCommand }),
              el("button", {
                type: "button",
                className: "button button-subtle",
                text: "複製驗收指令",
                onClick: (event) => copyText(safeCommand, event.currentTarget),
              }),
            ]);
          })()
        : null,
    ]);

    body.replaceChildren(summaryGrid, scenarioPanel);
  }

  function renderRolePills() {
    const container = document.getElementById("role-pills");
    const pills = [
      { id: "all", name: "全部角色（總覽）" },
      ...doc.workRoles,
    ];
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
      ? doc.tasks.filter((task) => task.ownerRoleId === selectedRole.id)
      : doc.tasks;

    const relevantDecisionIds = new Set();
    for (const task of relevantTasks) {
      for (const decisionId of task.requiredDecisionIds) {
        relevantDecisionIds.add(decisionId);
      }
    }
    if (selectedRole) {
      for (const decision of doc.technologyDecisions) {
        if (decision.ownerRoleId === selectedRole.id && decision.status === "accepted") {
          relevantDecisionIds.add(decision.id);
        }
      }
    }

    const checklistItems = [];
    for (const decisionId of relevantDecisionIds) {
      const decision = decisionsById.get(decisionId);
      if (!decision || decision.status !== "accepted") continue;
      decision.prerequisites.forEach((step, idx) => {
        checklistItems.push({
          key: `prereq:${decision.id}:${idx}`,
          group: decision.name,
          text: step,
        });
      });
    }
    for (const task of relevantTasks) {
      checklistItems.push({
        key: `task:${task.id}`,
        group: "初始任務",
        text: `${task.title} — 驗收：${task.acceptance}`,
      });
    }

    const doneCount = checklistItems.filter((item) => checklist[item.key]).length;
    progressEl.textContent = checklistItems.length
      ? `開工進度 ${doneCount} / ${checklistItems.length}`
      : "尚無檢核項目";

    const sections = [];

    if (selectedRole) {
      sections.push(
        el("div", { className: "minor-panel highlight stack-tight" }, [
          el("h3", { text: `${selectedRole.name} 的責任範圍` }),
          el("p", { text: selectedRole.responsibility }),
        ]),
      );
    } else {
      sections.push(
        el("p", {
          className: "muted",
          text: "目前顯示全部角色的開工檢核項目。點選上方角色標籤，可切換為個人專屬開工視角。",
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
            const checkbox = el("input", {
              type: "checkbox",
              id: `chk-${item.key}`,
              ...(isChecked ? { checked: "" } : {}),
              onChange: (event) => {
                checklist[item.key] = event.currentTarget.checked;
                saveChecklist(meta, checklist);
                renderGuide();
                renderHeroAndAsideActions(
                  selectedRole?.name || "",
                  `${checklistItems.filter((x) => checklist[x.key]).length}/${checklistItems.length}`,
                );
              },
            });
            return el("li", { className: isChecked ? "checked" : "" }, [
              checkbox,
              el("label", { htmlFor: `chk-${item.key}`, className: "check-label" }, [
                el("strong", { text: `[${item.group}] ` }),
                item.text,
              ]),
            ]);
          }),
        ),
      );
    }

    const matchedConcept = concepts.find((concept) => relevantDecisionIds.has(concept.decisionId));
    if (matchedConcept) {
      const refUrl = safeExternalUrl(matchedConcept.reference);
      sections.push(
        el("div", { className: "minor-panel stack-tight" }, [
          el("div", { className: "panel-head" }, [
            el("h3", { text: `建議開工練習：${matchedConcept.title}` }),
            el("span", { className: "badge badge-accepted", text: "相鄰概念" }),
          ]),
          el("p", { text: matchedConcept.explanation }),
          el("p", {}, [el("strong", { text: "小練習：" }), matchedConcept.exercise]),
          refUrl
            ? el("p", { className: "small" }, [
                el("a", {
                  href: refUrl,
                  target: "_blank",
                  rel: "noopener noreferrer",
                  title: refUrl,
                  text: `官方參考文件（${urlHostLabel(refUrl)}） ↗`,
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
        : doc.tasks.filter((task) => task.ownerRoleId === selectedRoleId).map((task) => task.nodeId),
    );

    const flowItems = [];
    doc.architecture.primaryFlow.forEach((edgeId, idx) => {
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
      el("h3", { text: "主流程" }),
      el("div", { className: "flow-strip" }, flowItems),
    ]);

    const nodeCards = el(
      "div",
      { className: "node-grid" },
      doc.architecture.nodes.map((node) => {
        const isOwned = ownedNodeIds.has(node.id);
        return el("article", { className: `minor-panel stack-tight${isOwned ? " highlight" : ""}` }, [
          el("div", { className: "panel-head" }, [
            el("h3", { text: node.name }),
            isOwned ? el("span", { className: "badge badge-accepted", text: "你的模組" }) : null,
          ]),
          el("p", { className: "small muted", text: node.description }),
        ]);
      }),
    );

    body.replaceChildren(flowSection, nodeCards);
  }

  function renderTechnology() {
    const body = document.getElementById("technology-body");
    const cards = doc.technologyDecisions.map((decision) => {
      const owner = rolesById.get(decision.ownerRoleId);
      const badgeClass =
        decision.status === "accepted"
          ? "badge-accepted"
          : decision.status === "proposed"
            ? "badge-proposed"
            : "badge-superseded";

      const refs = decision.sourceRefs
        .map((ref) => ({ raw: ref, url: safeExternalUrl(ref) }))
        .filter((item) => item.raw.trim());

      return el("article", { className: "minor-panel stack-tight" }, [
        el("div", { className: "panel-head" }, [
          el("h3", { text: decision.name }),
          el("div", { className: "card-meta" }, [
            el("span", {
              className: `badge ${badgeClass}`,
              text: Object.hasOwn(STATUS_LABELS, decision.status) ? STATUS_LABELS[decision.status] : decision.status,
            }),
            owner ? el("span", { className: "badge badge-neutral", text: `負責：${owner.name}` }) : null,
          ]),
        ]),
        el("p", { text: decision.rationale }),
        decision.openQuestion
          ? el("p", { className: "small" }, [
              el("strong", { text: "待確認事項：" }),
              decision.openQuestion,
            ])
          : null,
        decision.prerequisites.length > 0
          ? el("div", { className: "stack-tight" }, [
              el("strong", { className: "small", text: "環境前置條件" }),
              el(
                "ul",
                { className: "list-plain small" },
                decision.prerequisites.map((step) => el("li", { text: step })),
              ),
            ])
          : null,
        decision.setupRef
          ? el("p", { className: "small muted", text: `設定說明位置：${decision.setupRef}` })
          : null,
        refs.length > 0
          ? el(
              "div",
              { className: "card-meta small" },
              refs.map((item) =>
                item.url
                  ? el("a", { href: item.url, target: "_blank", rel: "noopener noreferrer", text: `${item.raw} ↗` })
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
    const cards = doc.tasks.map((task) => {
      const owner = rolesById.get(task.ownerRoleId);
      const node = nodesById.get(task.nodeId);
      const isMine = selectedRoleId !== "all" && task.ownerRoleId === selectedRoleId;
      const depNames = task.dependsOnIds
        .map((id) => tasksById.get(id)?.title || id);
      const techNames = task.requiredDecisionIds
        .map((id) => decisionsById.get(id)?.name || id);

      return el("article", { className: `minor-panel stack-tight${isMine ? " highlight" : ""}` }, [
        el("div", { className: "panel-head" }, [
          el("h3", { text: task.title }),
          el("div", { className: "card-meta" }, [
            owner ? el("span", { className: "badge badge-neutral", text: owner.name }) : null,
            node ? el("span", { className: "badge badge-neutral", text: `模組：${node.name}` }) : null,
            isMine ? el("span", { className: "badge badge-accepted", text: "你的任務" }) : null,
          ]),
        ]),
        el("p", {}, [el("strong", { text: "驗收條件：" }), task.acceptance]),
        techNames.length > 0
          ? el("p", { className: "small muted", text: `所需技術：${techNames.join("、")}` })
          : null,
        depNames.length > 0
          ? el("p", { className: "small muted", text: `前置任務：${depNames.join("、")}` })
          : null,
      ]);
    });

    body.replaceChildren(...cards);
  }

  function renderHeroAndAsideActions(roleName, progressText) {
    const heroActions = document.getElementById("hero-actions");
    const asideActions = document.getElementById("aside-actions");
    const feedbackHref = buildFeedbackHref(meta, roleName, progressText);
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
          text: host ? `回報開工進度／卡點（${host}） ↗` : "回報開工進度／卡點 ↗",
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
          text: host ? `開啟專案 Repo（${host}） ↗` : "開啟專案 Repo ↗",
        }),
      );
    }
    heroActions.replaceChildren(...heroButtons);

    const summaryText = [
      `[${meta.projectName} ${meta.version}]`,
      roleName ? `角色：${roleName}` : "角色：全部",
      progressText ? `開工進度：${progressText}` : "",
    ].filter(Boolean).join(" | ");

    asideActions.replaceChildren(
      el("button", {
        type: "button",
        className: "button",
        text: "複製目前進度摘要",
        onClick: (event) => copyText(summaryText, event.currentTarget),
      }),
      el("a", {
        className: "button",
        href: "./kickoff.json",
        target: "_blank",
        rel: "noopener noreferrer",
        text: "檢視原始 kickoff.json",
      }),
    );
  }

  function renderAsideMeta() {
    const list = document.getElementById("aside-meta");
    const entries = [
      ["Kickoff 版本", meta.version],
      ["更新日期", meta.updatedAt],
      ["專案負責人", meta.lead],
      ...(doc.template
        ? [
            ["起始模板", `${doc.template.templateId}@${doc.template.pinnedRef}`],
            ["快速開始", doc.template.quickstartRef],
          ]
        : []),
    ];

    list.replaceChildren(
      ...entries.map(([label, value]) =>
        el("div", {}, [el("dt", { text: label }), el("dd", { text: value })]),
      ),
    );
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

async function boot() {
  try {
    const response = await fetch("./kickoff.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    renderKickoff(data);
  } catch (error) {
    const banner = document.getElementById("error-banner");
    banner.hidden = false;
    banner.replaceChildren(
      el("h2", { text: "無法載入 kickoff.json" }),
      el("p", {
        text: "若你是直接雙擊開啟 HTML（file://），瀏覽器安全政策會阻擋讀取同目錄的 JSON。請在網站目錄啟動靜態伺服器（例如 npx serve . 或 python -m http.server 8080）後再開啟。",
      }),
      el("p", { className: "small muted", text: `錯誤細節：${error instanceof Error ? error.message : String(error)}` }),
    );
  }
}

boot();
