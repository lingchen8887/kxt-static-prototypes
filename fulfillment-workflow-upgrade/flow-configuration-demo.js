(() => {
	"use strict";

	const seed = window.FlowConfigSeed;
	const operationModel = window.FlowOperationModel;
	const icons = window.FlowConfigIcons || {};
	const STORAGE_KEY = "kxt.flow-configuration-demo.v2";
	const clone = value => JSON.parse(JSON.stringify(value));
	const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
	const icon = name => (icons[name] || icons[name === "chevron-left" ? "arrow-left" : name] || "").replace("<svg ", '<svg class="icon" ');
	const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
	const now = () => new Date().toLocaleString("sv-SE");
	const unique = values => [...new Set(values)];
	const scopeDimensions = [
		{ key: "categories", legacy: "category", label: "适用类目", values: ["VAT", "包装法", "电气法", "电池法"] },
		{ key: "types", legacy: "type", label: "适用类型", values: ["注册", "注册+申报", "转代理", "注销"] },
		{ key: "countries", legacy: "country", label: "适用国家", values: ["德国", "英国", "西班牙", "法国", "波兰"] }
	];
	const countForms = flow => flow.nodes.filter(node => node.handling?.formId).length;
	const countStates = flow => flow.nodes.reduce((sum, node) => sum + node.statuses.length, 0);
	const getNode = id => editor?.nodes.find(node => node.id === id);
	const getForm = id => operationModel.forms.find(form => form.id === id);
	const badge = (text, color = "gray") => `<span class="badge ${color}">${esc(text)}</span>`;
	const option = (value, text, selected) => `<option value="${esc(value)}"${String(value) === String(selected) ? " selected" : ""}>${esc(text)}</option>`;
	const options = (values, selected, emptyLabel = "") => `${emptyLabel ? option("", emptyLabel, selected) : ""}${values.map(item => typeof item === "object" ? option(item.id, item.name, selected) : option(item, item, selected)).join("")}`;
	const button = (action, text, glyph = "", className = "", attrs = "") => `<button type="button" class="btn ${className}" data-action="${action}" ${attrs}>${glyph ? icon(glyph) : ""}${esc(text)}</button>`;
	const iconButton = (action, label, glyph, attrs = "") => `<button type="button" class="icon-btn" data-action="${action}" title="${esc(label)}" aria-label="${esc(label)}" ${attrs}>${icon(glyph)}</button>`;
	const textButton = (action, text, attrs = "", className = "") => `<button type="button" class="text-btn ${className}" data-action="${action}" ${attrs}>${esc(text)}</button>`;
	const empty = (title, detail = "") => `<div class="empty">${icon("clipboard-list")}<strong>${esc(title)}</strong>${detail ? `<span>${esc(detail)}</span>` : ""}</div>`;
	const main = document.getElementById("mainView");
	const modalRoot = document.getElementById("modalRoot");
	let storageAvailable = true;
	let records = loadRecords();
	let route = "list";
	let domain = "服务";
	let filters = {};
	let listPage = 1;
	let editor = null;
	let editingId = "";
	let selectedNodeId = "";
	let activeTab = "nodes";
	let dirty = false;
	let modal = null;
	let modalFocus = null;
	const modalStack = [];

	function loadRecords() {
		try {
			// 旧存储只读，首个主动保存才写入新版本。
			const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || localStorage.getItem("kxt.flow-configuration-demo.v1") || "null");
			if ([1, 2].includes(stored?.schema) && Array.isArray(stored.records)) {
				const restored = stored.records.map(record => ({
					...record,
					published: normalizeScope(record.published),
					draft: normalizeScope(record.draft),
					history: record.history.map(item => ({ ...item, config: normalizeScope(item.config) }))
				}));
				return includeGermanyMode(restored);
			}
		} catch (_) {
			storageAvailable = false;
		}
		return seed.flows.map(source => {
			const flow = normalizeScope(clone(source));
			return ({
			id: flow.id,
			published: flow.status === "已发布" ? clone(flow) : null,
			draft: flow.status === "草稿" ? clone(flow) : null,
			history: flow.status === "已发布" ? [{
				id: uid("version"), version: flow.version, publishedAt: flow.updatedAt, operator: flow.owner,
				note: "初始示例版本", scope: "新建单据", config: clone(flow)
			}] : [],
			migrations: []
			});
		});
	}

	function includeGermanyMode(restored) {
		const latest = seed.flows.find(flow => flow.id === "2700");
		if (!latest?.operationModelVersion || restored.some(record => (record.draft || record.published)?.operationModelVersion >= latest.operationModelVersion && scopeValues(record.draft || record.published, "countries").includes("德国"))) return restored;
		// 新模式作为独立草稿加入，旧本地配置及其历史仍可打开。
		const draft = normalizeScope(clone(latest));
		draft.id = "DE-NEW-MODE";
		draft.name = "德国VAT注册流程（新模式）";
		draft.status = "草稿";
		restored.unshift({ id: draft.id, published: null, draft, history: [], migrations: [] });
		return restored;
	}

	function scopeValues(flow, key) {
		const dimension = scopeDimensions.find(item => item.key === key);
		const value = flow?.[key] ?? flow?.[dimension.legacy];
		return unique((Array.isArray(value) ? value : [value]).filter(item => typeof item === "string" && item.trim()).map(item => item.trim()));
	}

	function normalizeScope(flow) {
		if (!flow) return flow;
		// 兼容浏览器已保存的单值配置，包括已发布版本和历史快照。
		scopeDimensions.forEach(dimension => {
			flow[dimension.key] = scopeValues(flow, dimension.key);
			delete flow[dimension.legacy];
		});
		ensurePackageConfigs(flow);
		operationModel.normalize(flow);
		return flow;
	}

	function ensurePackageConfigs(flow) {
		if (!flow) return [];
		if (!Array.isArray(flow.packageConfigs)) {
			const ids = Array.isArray(flow.packageIds) ? flow.packageIds : [];
			flow.packageConfigs = ids.map(id => clone(seed.packages.find(item => item.id === id))).filter(Boolean).map(upgradePackage);
		}
		flow.packageConfigs = flow.packageConfigs.map(upgradePackage);
		flow.packageIds = flow.packageConfigs.map(item => item.id);
		return flow.packageConfigs;
	}

	function upgradePackage(item) {
		const source = item || {};
		const items = Array.isArray(source.items) ? source.items.map(normalizePackageItem) : (source.files || []).map((file, index) => ({
			id: `legacy-${index + 1}`, kind: "item", name: String(file).replace(/\.[^.]+$/, ""), sourceType: "模板",
			form: "VAT注册资料", exportFileName: String(file).replace(/\.[^.]+$/, ""), convertFormat: "否"
		}));
		return {
			id: source.id || uid("package"),
			name: source.name || "资料包方案",
			version: source.version || "V1.0",
			enabled: source.enabled !== false,
			missingPolicy: source.missingPolicy || "跳过该资料",
			packageName: source.packageName || "{公司中文名称}-{流程名称}-资料包-{导出日期}",
			zip: source.zip !== false,
			placeholders: source.placeholders || [
				{ key: "companyNameCn", label: "公司中文名称" },
				{ key: "companyNameEn", label: "公司英文名称" },
				{ key: "exportDate", label: "导出日期" },
				{ key: "productName", label: "商品名称" },
				{ key: "country", label: "国家" },
				{ key: "category", label: "类目" },
				{ key: "type", label: "类型" }
			],
			items
		};
	}

	function normalizePackageItem(item) {
		if (item?.kind === "merge") return { ...item, items: (item.items || []).map(child => ({ ...child, kind: "item" })) };
		return { ...item, kind: "item", convertFormat: item.convertFormat || "否", exportFileName: item.exportFileName || item.name || "" };
	}

	function scopeOptions(key, flow = null) {
		const dimension = scopeDimensions.find(item => item.key === key);
		const configured = flow ? [flow] : records.map(record => record.draft || record.published);
		return unique([...dimension.values, ...configured.flatMap(item => scopeValues(item, key))]);
	}

	function scopeText(flow, key) {
		return scopeValues(flow, key).join("、") || "—";
	}

	function scopeSummary(flow) {
		return `<div class="scope-summary" aria-label="适用产品线范围">${scopeDimensions.map(dimension => `<div><span>${dimension.label}</span><strong>${esc(scopeText(flow, dimension.key))}</strong></div>`).join("")}</div>`;
	}

	function persist() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify({ schema: 2, records }));
			storageAvailable = true;
			return true;
		} catch (_) {
			storageAvailable = false;
			toast("浏览器未能保存数据，请检查本地存储空间", "error");
			return false;
		}
	}

	function toast(message, type = "success") {
		const item = document.createElement("div");
		item.className = `toast ${type}`;
		item.innerHTML = `${icon(type === "error" ? "circle-alert" : "check-circle-2")}<span>${esc(message)}</span>`;
		document.getElementById("toastRoot").replaceChildren(item);
		setTimeout(() => item.remove(), 3800);
	}

	function currentRecord() {
		return records.find(record => record.id === editingId);
	}

	function nextVersion(record) {
		const match = /V(\d+)\.(\d+)/i.exec(record?.published?.version || "");
		return match ? `V${match[1]}.${Number(match[2]) + 1}` : "V1.0";
	}

	function setDirty() {
		dirty = true;
		const status = document.getElementById("draftStatus");
		if (status) status.innerHTML = badge("未保存", "orange");
	}

	function mutate(change) {
		change();
		setDirty();
		renderEditor();
	}

	function renderShell() {
		const groups = [
			["home", "首页"], ["clipboard-list", "订单管理"], ["refresh-cw", "续费管理"], ["users", "客户管理"],
			["file-text", "VAT税务"], ["layers", "EPR合规"], ["link", "授权代表管理"], ["package", "知识产权"],
			["workflow", "履约管理"], ["layers", "商品管理"]
		];
		document.getElementById("sideNav").innerHTML = `${groups.map(([glyph, text]) => `<div class="nav-item">${icon(glyph)}<span class="nav-label">${text}</span>${icon("chevron-down")}</div>`).join("")}
			<div class="nav-item expanded">${icon("git-branch")}<span class="nav-label">履约配置</span>${icon("chevron-up")}</div>
			<div class="nav-sub"><span>表单列表</span></div>
			<button type="button" class="nav-sub selected" data-action="go-list">${icon("workflow")}<span>配置列表</span></button>
			<div class="nav-sub"><span>模板列表</span></div>
			<div class="nav-sub"><span>资料项列表</span></div>
			<div class="nav-sub"><span>源数据管理</span></div>
			<div class="nav-item">${icon("settings-2")}<span class="nav-label">业绩管理</span>${icon("chevron-down")}</div>`;
	}

	function listFlows() {
		return records.map(record => ({ record, flow: record.draft || record.published })).filter(({ record, flow }) => {
			const query = (filters.query || "").trim().toLowerCase();
			return flow.domain === domain
				&& (!query || [flow.id, flow.name, flow.owner].some(value => String(value).toLowerCase().includes(query)))
				&& (!filters.category || scopeValues(flow, "categories").includes(filters.category))
				&& (!filters.type || scopeValues(flow, "types").includes(filters.type))
				&& (!filters.country || scopeValues(flow, "countries").includes(filters.country))
				&& (!filters.package || ensurePackageConfigs(flow).some(item => item.id === filters.package || item.name.includes(filters.package)))
				&& (!filters.status || (filters.status === "草稿" ? !!record.draft : !!record.published));
		});
	}

	function renderList() {
		route = "list";
		document.getElementById("workspaceTab").textContent = "";
		const matches = listFlows();
		const pageCount = Math.max(1, Math.ceil(matches.length / 10));
		listPage = Math.min(listPage, pageCount);
		const rows = matches.slice((listPage - 1) * 10, listPage * 10);
		const select = (name, values, label) => `<select name="${name}" aria-label="${label}">${options(values, filters[name], label)}</select>`;
		main.innerHTML = `<div class="domain-tabs" role="tablist" aria-label="业务域">${["服务", "申报", "信件"].map(item => `<button type="button" role="tab" aria-selected="${item === domain}" class="${item === domain ? "selected" : ""}" data-action="domain" data-value="${item}">${item}</button>`).join("")}</div>
			<section class="filter-panel">
				<form id="filterForm" class="filter-grid">
					<label class="filter-field keyword"><input name="query" value="${esc(filters.query)}" placeholder="流程ID / 流程名称 / 更新人" aria-label="流程关键词"></label>
					<label class="filter-field">${select("category", scopeOptions("categories"), "请选择类目")}</label>
					<label class="filter-field">${select("type", scopeOptions("types"), "请选择类型")}</label>
					<label class="filter-field">${select("country", scopeOptions("countries"), "请选择国家")}</label>
					<label class="filter-field">${select("status", ["已发布", "草稿"], "请选择配置状态")}</label>
					<label class="filter-field">${select("package", seed.packages, "请选择资料包方案")}</label>
					<div class="filter-actions"><button class="btn primary" type="submit">${icon("search")}搜索</button><button class="btn" type="reset">${icon("rotate-ccw")}重置</button></div>
				</form>
			</section>
			<div class="list-toolbar">${button("new-flow", "添加流程", "plus", "primary")}<span class="spacer"></span><span class="muted">共 ${matches.length} 条流程</span>${iconButton("refresh-list", "刷新列表", "refresh-cw")}</div>
			<div class="table-scroll list-table"><table class="data-table">
				<thead><tr><th class="center">序号</th><th>流程ID</th><th>流程名称</th><th>适用类目</th><th>适用类型</th><th>适用国家</th><th>履约单据</th><th>版本 / 配置状态</th><th>更新人 / 更新时间</th><th class="operation-cell">操作</th></tr></thead>
				<tbody>${rows.map(({ record, flow }, index) => `<tr>
					<td class="center">${(listPage - 1) * 10 + index + 1}</td><td class="mono">${esc(flow.id)}</td>
					<td class="flow-name">${textButton("open-flow", flow.name, `data-id="${esc(flow.id)}"`)}<div class="muted">${flow.nodes.length} 个节点 · ${countForms(flow)} 个办理入口</div></td>
					${scopeDimensions.map(dimension => `<td class="scope-cell"><div class="scope-tags">${scopeValues(flow, dimension.key).map(value => badge(value)).join("")}</div></td>`).join("")}<td>${esc(flow.document)}</td>
					<td>${record.published ? `${badge(record.published.version, "teal")} ${record.draft ? badge("有草稿", "orange") : badge("已发布", "gray")}` : badge("草稿", "orange")}</td>
					<td><span>${esc(flow.owner)}</span><div class="muted date-text">${esc(flow.updatedAt)}</div></td>
					<td class="operation-cell">${textButton("open-flow", "编辑流程", `data-id="${esc(flow.id)}"`)}${textButton("copy-flow", "复制", `data-id="${esc(flow.id)}"`)}${textButton("open-packages", "资料包配置", `data-id="${esc(flow.id)}"`)}${textButton("list-versions", "版本记录", `data-id="${esc(flow.id)}"`)}${iconButton("delete-flow", "删除流程", "trash-2", `data-id="${esc(flow.id)}"`)}</td>
				</tr>`).join("")}</tbody>
			</table>${rows.length ? "" : empty("暂无符合条件的流程", "请调整筛选条件")}</div>
			<div class="table-footer"><span>共 ${matches.length} 条数据</span><div class="pagination"><button type="button" class="page-button" data-action="list-page" data-page="${listPage - 1}"${listPage === 1 ? " disabled" : ""} aria-label="上一页">${icon("chevron-left")}</button><span class="page-button selected" aria-label="第${listPage}页">${listPage}</span><button type="button" class="page-button" data-action="list-page" data-page="${listPage + 1}"${listPage === pageCount ? " disabled" : ""} aria-label="下一页">${icon("chevron-right")}</button><span>${pageCount > 1 ? `共 ${pageCount} 页 · ` : ""}10 条/页</span></div></div>
			${storageAvailable ? "" : '<div class="notice warning">当前浏览器无法写入本地存储，本次修改仅在当前页面保留。</div>'}`;
	}

	function openFlow(id, tab = "nodes", packageId = "") {
		editingId = id;
		const record = currentRecord();
		if (!record) return;
		editor = clone(record.draft || record.published);
		normalizeScope(editor);
		selectedNodeId = editor.nodes[0]?.id || "";
		activeTab = tab;
		dirty = false;
		route = "editor";
		renderEditor();
		main.scrollTop = 0;
		if (packageId) window.FlowPackageEditor?.open(packageId);
	}

	function renderEditor() {
		route = "editor";
		if (!getNode(selectedNodeId)) selectedNodeId = editor.nodes[0]?.id || "";
		const record = currentRecord();
		const tabs = [["nodes", "节点与状态", editor.nodes.length], ["rules", "流转规则", operationModel.routes(editor).length], ["packages", "资料包", ensurePackageConfigs(editor).length], ["versions", "版本记录", record.history.length]];
		document.getElementById("workspaceTab").innerHTML = `<span class="current-editor-tab">${icon("chevron-right")}${esc(editor.name)}</span>`;
		main.innerHTML = `<header class="editor-header">
				<div class="editor-title">${iconButton("go-list", "返回配置列表", "arrow-left")}<h1>${esc(editor.name)}</h1><span id="draftStatus">${badge(dirty ? "未保存" : record.draft ? "草稿已保存" : "已发布", dirty || record.draft ? "orange" : "teal")}</span></div>
				<div class="editor-actions">${textButton("edit-meta", "基本信息")}${button("preview-flow", "预览办理", "eye")}${button("save-draft", "保存草稿", "save")}${button("publish", "发布版本", "send", "primary")}</div>
			</header>
			<div class="editor-scope" aria-label="配置流程适用范围">${scopeDimensions.map(dimension => editorScopeField(dimension)).join("")}</div>
			<nav class="editor-tabs" role="tablist" aria-label="配置分类">${tabs.map(([id, name, count]) => `<button type="button" role="tab" class="editor-tab ${activeTab === id ? "selected" : ""}" aria-selected="${activeTab === id}" data-action="editor-tab" data-tab="${id}">${name}<span>${count}</span></button>`).join("")}</nav>
			<div class="editor-body">${activeTab === "nodes" ? renderNodes() : activeTab === "rules" ? renderRules() : activeTab === "packages" ? renderPackages() : renderVersions()}</div>`;
	}

	function renderNodes() {
		const node = getNode(selectedNodeId);
		return `<div class="split-view"><aside class="node-sidebar">
			<div class="node-sidebar-toolbar"><strong>大阶段 / 流程节点</strong>${iconButton("add-stage", "添加大阶段", "plus")}</div>
			${editor.stages.map(stage => `<div class="stage-group"><div class="stage-heading"><span>${esc(stage.name)}</span><span class="spacer"></span>${iconButton("edit-stage", "编辑大阶段", "pencil", `data-id="${esc(stage.id)}"`)}${iconButton("add-node", "添加节点", "plus", `data-stage="${esc(stage.id)}"`)}</div>
				${editor.nodes.filter(item => item.stageId === stage.id).map(item => `<button type="button" class="node-item ${node?.id === item.id ? "selected" : ""}" data-action="select-node" data-id="${esc(item.id)}"><span class="node-number">${String(editor.nodes.indexOf(item) + 1).padStart(2, "0")}</span><span class="node-copy"><strong>${esc(item.name)}</strong><span class="node-meta">${item.handling ? `${esc(item.handling.client)} · ${esc(item.handling.name || "待配置")}` : esc(item.object)}</span></span><span class="node-count">${item.statuses.length}</span></button>`).join("")}
				${editor.nodes.some(item => item.stageId === stage.id) ? "" : '<div class="stage-empty">暂无节点</div>'}</div>`).join("")}
			<div class="node-sidebar-footer">${button("add-node", "添加节点", "plus")}</div>
			</aside><section class="node-detail">${node ? `<div class="section-header"><h2>${esc(node.name)}</h2><span class="spacer"></span>${iconButton("move-node-up", "上移节点", "arrow-up", `data-id="${esc(node.id)}"`)}${iconButton("move-node-down", "下移节点", "arrow-down", `data-id="${esc(node.id)}"`)}${button("edit-node", "编辑节点", "pencil", "small", `data-id="${esc(node.id)}"`)}${iconButton("delete-node", "删除节点", "trash-2", `data-id="${esc(node.id)}"`)}</div>
				${window.FlowOperationEditor.render(node)}
				<section class="section"><div class="section-header"><h3>节点状态</h3><span class="muted">${node.statuses.length} 个状态</span><span class="spacer"></span>${button("add-status", "添加状态", "plus", "small", `data-node="${esc(node.id)}"`)}</div>
					<div class="table-scroll"><table class="data-table"><thead><tr><th>状态名称</th><th>状态类型</th><th>对客展示</th><th>办理入口</th><th class="operation-cell">操作</th></tr></thead><tbody>${node.statuses.map(status => `<tr>
						<td><span class="status-dot ${status.terminal ? "done" : status.initial ? "initial" : ""}"></span><strong class="status-name">${esc(status.name)}</strong></td><td>${status.initial ? badge("初始状态", "teal") : status.terminal ? badge("完成状态", "blue") : '<span class="muted">普通状态</span>'}</td>
						<td><button type="button" class="switch ${status.customerVisible !== false ? "on" : ""}" role="switch" aria-label="${esc(node.name)}-${esc(status.name)}对客展示" aria-checked="${status.customerVisible !== false}" data-action="toggle-visible" data-id="${esc(status.id)}" data-node="${esc(node.id)}"><span></span></button></td>
						<td data-entry-state="${esc(status.id)}">${node.handling?.states.includes(status.id) && !status.terminal ? esc(node.handling.name) : "—"}</td>
						<td class="operation-cell">${textButton("edit-status", "编辑", `data-id="${esc(status.id)}" data-node="${esc(node.id)}"`)}${iconButton("delete-status", "删除状态", "trash-2", `data-id="${esc(status.id)}" data-node="${esc(node.id)}"`)}</td>
					</tr>`).join("")}</tbody></table>${node.statuses.length ? "" : empty("尚未配置状态")}</div>
					${node.statuses.filter(status => status.initial).length === 1 ? "" : '<div class="notice warning">请为本节点配置一个初始状态。</div>'}
				</section>` : `<div class="node-blank">${empty("尚未添加流程节点")}${button("add-node", "添加节点", "plus", "primary")}</div>`}
			</section></div>`;
	}

	function renderRules() {
		const rows = operationModel.routes(editor);
		const columnWidth = 265;
		const cardWidth = 156;
		const cardHeight = 54;
		const top = 80;
		const rowHeight = 92;
		const graphWidth = Math.max(900, editor.stages.length * columnWidth + 40);
		const maxStates = Math.max(1, ...editor.stages.map(stage => editor.nodes.filter(node => node.stageId === stage.id).reduce((count, node) => count + node.statuses.length, 0)));
		const graphHeight = Math.max(260, top + maxStates * rowHeight + 36);
		const positions = new Map();
		const key = (nodeId, statusId) => JSON.stringify([nodeId, statusId]);
		const stageStates = editor.stages.map((stage, stageIndex) => {
			const states = editor.nodes.filter(node => node.stageId === stage.id).flatMap(node => node.statuses.map(status => ({ node, status })));
			const ordered = [...states.filter(item => item.status.initial), ...states.filter(item => !item.status.initial)];
			ordered.forEach((item, stateIndex) => positions.set(key(item.node.id, item.status.id), {
				...item,
				x: 30 + stageIndex * columnWidth,
				y: top + stateIndex * rowHeight
			}));
			return { stage, states, x: 30 + stageIndex * columnWidth };
		});
		const routeGroups = new Map();
		rows.forEach(({ node, result, states }) => states.forEach(id => result.transitions.forEach(change => {
			const sourceId = key(node.id, id);
			const source = positions.get(sourceId);
			const target = positions.get(key(change.nodeId, change.statusId));
			if (!source || !target) return;
			const list = routeGroups.get(sourceId) || [];
			list.push({ node, source, target, result });
			routeGroups.set(sourceId, list);
		})));
		const decisionBySource = new Map();
		[...routeGroups.entries()].filter(([, routes]) => routes.length > 1).forEach(([sourceId, routes]) => {
			const source = routes[0].source;
			decisionBySource.set(sourceId, {
				sourceId, routes, source,
				x: source.x + cardWidth + 30,
				y: source.y + cardHeight / 2 - 21
			});
		});
		const edgeMarkup = ({ result, source, target, decision }) => {
			const startX = decision ? decision.x + 42 : source.x + cardWidth;
			const startY = decision ? decision.y + 21 : source.y + cardHeight / 2;
			const endX = target.x;
			const endY = target.y + cardHeight / 2;
			const forward = endX > startX;
			const backward = !forward;
			const laneOffset = 10;
			const path = forward
				? `M ${startX} ${startY} H ${endX - 18} V ${endY} H ${endX}`
				: `M ${startX} ${startY} H ${startX + 18} V ${graphHeight - 24 - laneOffset} H ${endX - 18} V ${endY} H ${endX}`;
			const labelX = forward ? endX + cardWidth / 2 : startX + (endX - startX) / 2;
			const labelY = backward ? graphHeight - 40 - laneOffset : endY - 40;
			const safeLabelY = Math.max(30, labelY);
			const label = result.name.length > 12 ? result.name.slice(0, 11) + "…" : result.name;
			const labelWidth = Math.min(150, Math.max(66, label.length * 11 + 18));
			return `<g class="state-edge ${backward ? "branch" : "primary"}" data-action="edit-rule" data-id="${esc(source.node.id)}" tabindex="0" role="button" aria-label="${esc(result.name)}：${esc(source.node.name)} / ${esc(source.status.name)}至${esc(target.node.name)} / ${esc(target.status.name)}">
				<path class="state-edge-hit" d="${path}"></path>
				<path class="state-edge-line" d="${path}" marker-end="url(#state-arrow)"></path>
				<g class="state-edge-label" transform="translate(${labelX - labelWidth / 2},${safeLabelY - 14})"><rect width="${labelWidth}" height="20" rx="10"></rect><text x="${labelWidth / 2}" y="14" text-anchor="middle">${esc(label)}</text></g>
			</g>`;
		};
		const trunkEdges = [...decisionBySource.values()].map(decision => {
			const startX = decision.source.x + cardWidth;
			const startY = decision.source.y + cardHeight / 2;
			return `<path class="state-decision-trunk" d="M ${startX} ${startY} H ${decision.x}" marker-end="url(#state-arrow)"></path>`;
		}).join("");
		const edges = [...routeGroups.entries()].flatMap(([sourceId, routes]) => {
			const decision = decisionBySource.get(sourceId);
			return routes.map(route => edgeMarkup({ ...route, decision }));
		}).join("");
		const decisionCards = [...decisionBySource.values()].map(decision => `<button type="button" class="state-decision-wrap" style="left:${decision.x}px;top:${decision.y}px" data-action="edit-rule" data-id="${esc(decision.source.node.id)}" aria-label="编辑判断分支：${decision.routes.map(route => esc(route.result.name)).join("、")}"><span class="state-decision-node" title="业务判断：${decision.routes.map(route => esc(route.result.name)).join(" / ")}"></span><span class="state-decision-label">判断</span><small>${decision.routes.length} 条分支</small></button>`).join("");
		const stageBackdrops = stageStates.map(({ stage, states, x }) => `<div class="state-stage-lane" style="left:${x - 12}px;width:${cardWidth + 24}px;top:18px;height:${graphHeight - 30}px" data-flow-stage="${esc(stage.id)}"><div class="state-stage-lane-title"><strong>${esc(stage.name)}</strong><span>${states.length} 个状态</span></div></div>`).join("");
		const stateCards = [...positions.values()].map(({ node, status, x, y }) => `<button type="button" class="state-graph-node ${status.initial ? "initial" : status.terminal ? "terminal" : ""}" style="left:${x}px;top:${y}px;width:${cardWidth}px;height:${cardHeight}px" data-flow-status="${esc(status.id)}" data-action="edit-status" data-id="${esc(status.id)}" data-node="${esc(node.id)}" aria-label="编辑状态 ${esc(status.name)}">
			<span class="state-graph-node-title"><i></i><strong>${esc(status.name)}</strong></span><small>${esc(node.name)} · ${status.terminal ? "完成" : status.initial ? "初始" : "普通"}</small>
		</button>`).join("");
		return `<section class="tab-workspace"><div class="workspace-toolbar"><h2>状态与流转</h2><span class="muted">${rows.length} 条流转规则</span><span class="spacer"></span>${button("edit-nodes-visual", "编辑节点与状态", "workflow")}</div>
			<div class="flow-canvas-tools"><span class="flow-graph-legend"><span><i class="initial"></i>初始状态</span><span><i class="terminal"></i>完成状态</span><span><i class="decision-key"></i>判断分支</span><span><i class="branch-key"></i>回退分支</span></span></div>
			<div class="flow-canvas state-graph-canvas" data-testid="flow-visual-canvas" style="--graph-width:${graphWidth}px;--graph-height:${graphHeight}px">${stateCards ? `<svg class="state-graph-lines" width="${graphWidth}" height="${graphHeight}" aria-hidden="true"><defs><marker id="state-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z"></path></marker></defs>${trunkEdges}${edges}</svg><div class="state-graph-stage-layer">${stageBackdrops}</div><div class="state-graph-nodes">${stateCards}${decisionCards}</div>` : empty("尚未配置状态流转关系")}</div>
			</section>`;
	}

	function renderPackages() {
		ensurePackageConfigs(editor);
		const plans = editor.packageConfigs;
		return `<section class="tab-workspace"><div class="workspace-toolbar"><h2>资料包方案</h2><span class="package-summary">共 <strong>${plans.length}</strong> 个方案，履约单采用其中一个</span><span class="spacer"></span>${button("add-package-plan", "新增方案", "plus", "primary")}</div>
			<div class="table-scroll"><table class="data-table package-plan-table"><thead><tr><th>方案名称</th><th>是否启用</th><th>导出资料</th><th>缺失资料处理</th><th>资料包名称</th><th class="operation-cell">操作</th></tr></thead><tbody>${plans.map(item => `<tr><td><span class="package-name">${icon("package")}${esc(item.name)}</span></td><td>${badge(item.enabled ? "启用" : "停用", item.enabled ? "teal" : "gray")}</td><td>${item.items.length} 项</td><td>${esc(item.missingPolicy)}</td><td class="package-title-cell">${esc(item.packageName)}</td><td class="operation-cell">${textButton("edit-package-plan", "编辑方案", `data-id="${esc(item.id)}"`)}${textButton("delete-package-plan", "删除", `data-id="${esc(item.id)}"`, "danger")}</td></tr>`).join("") || `<tr><td colspan="6">${empty("暂无资料包方案", "新增后配置导出资料清单")}</td></tr>`}</tbody></table></div></section>`;
	}

	function renderVersions() {
		const record = currentRecord();
		return `<section class="tab-workspace"><div class="workspace-toolbar"><h2>版本记录</h2><span class="spacer"></span>${button("compare-current", "查看当前差异", "git-branch")}</div>
			${record.draft || dirty ? `<div class="version-note">${badge("草稿", "orange")}<span>${dirty ? "当前有未保存的配置" : `最近保存于 ${esc(record.draft.updatedAt)}`}</span><span class="spacer"></span>${textButton("publish", "发布版本")}</div>` : ""}
			<div class="table-scroll"><table class="data-table"><thead><tr><th>版本</th><th>发布说明</th><th>发布人</th><th>发布时间</th><th>生效范围</th><th class="operation-cell">操作</th></tr></thead><tbody>${record.history.map(item => `<tr><td>${badge(item.version, item.version === record.published?.version ? "teal" : "gray")}${item.version === record.published?.version ? '<span class="muted latest-label">当前版本</span>' : ""}</td><td class="wrap-cell">${esc(item.note)}</td><td>${esc(item.operator)}</td><td class="date-text">${esc(item.publishedAt)}</td><td>${esc(item.scope)}</td><td class="operation-cell">${textButton("view-version", "查看配置", `data-id="${esc(item.id)}"`)}${textButton("compare-version", "对比当前", `data-id="${esc(item.id)}"`)}</td></tr>`).join("")}</tbody></table>${record.history.length ? "" : empty("暂无已发布版本")}</div>
			${record.migrations.length ? `<section class="section"><div class="section-header"><h3>在途迁移计划</h3></div><div class="table-scroll"><table class="data-table"><thead><tr><th>原版本 → 目标版本</th><th>迁移范围</th><th>单据数量</th><th>状态</th><th class="operation-cell">操作</th></tr></thead><tbody>${record.migrations.map(plan => `<tr><td>${esc(plan.from)} ${icon("arrow-right")} ${esc(plan.to)}</td><td>${esc(plan.nodeName || "全部在途单据")}</td><td>${plan.count}</td><td>${badge(plan.status, plan.status === "已完成" ? "teal" : "orange")}</td><td class="operation-cell">${textButton("migration-detail", plan.status === "已完成" ? "查看记录" : "查看计划", `data-id="${esc(plan.id)}"`)}</td></tr>`).join("")}</tbody></table></div></section>` : ""}
		</section>`;
	}

	function saveDraft(notify = true) {
		const record = currentRecord();
		if (!editor.name.trim()) {
			toast("请填写流程名称", "error");
			return false;
		}
		const oldDraft = record.draft;
		const snapshot = clone(editor);
		snapshot.updatedAt = now();
		snapshot.status = "草稿";
		record.draft = snapshot;
		if (!persist()) {
			record.draft = oldDraft;
			return false;
		}
		editor.updatedAt = snapshot.updatedAt;
		dirty = false;
		renderEditor();
		if (notify) toast("草稿已保存");
		return true;
	}

	function requestList() {
		if (route === "editor" && dirty) {
			showModal("离开履约配置", `<p>当前配置尚未保存。</p>`, `${button("close-modal", "继续编辑")}${button("discard-and-leave", "放弃修改")}${button("save-and-leave", "保存并返回", "save", "primary")}`, { kind: "leave" });
		} else renderList();
	}

	function showModal(title, body, footer = "", context = {}, size = "", nested = false) {
		if (nested && modalRoot.firstElementChild) modalStack.push({ node: modalRoot.firstElementChild, context: modal, focus: document.activeElement });
		else {
			modalStack.length = 0;
			modalFocus = document.activeElement;
		}
		modal = context;
		modalRoot.innerHTML = `<div class="modal-backdrop"><section class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="modalTitle" tabindex="-1"><header class="modal-header"><h2 id="modalTitle">${esc(title)}</h2>${iconButton("close-modal", "关闭弹窗", "x")}</header><div class="modal-body">${body}</div><footer class="modal-footer">${footer || button("close-modal", "关闭")}</footer></section></div>`;
		document.body.classList.add("modal-open");
		requestAnimationFrame(() => (modalRoot.querySelector("[autofocus]") || modalRoot.querySelector(".modal"))?.focus());
	}

	function closeModal() {
		const previous = modalStack.pop();
		if (previous) {
			modalRoot.replaceChildren(previous.node);
			modal = previous.context;
			previous.focus?.focus();
		} else {
			modalRoot.replaceChildren();
			modal = null;
			document.body.classList.remove("modal-open");
			if (modalFocus?.isConnected) modalFocus.focus();
		}
	}

	function modalError(message) {
		let target = modalRoot.querySelector("#modalError");
		if (!target) {
			target = document.createElement("div");
			target.id = "modalError";
			target.className = "notice error";
			target.setAttribute("role", "alert");
			modalRoot.querySelector(".modal-body").prepend(target);
		}
		target.textContent = message;
		target.scrollIntoView({ block: "nearest" });
	}

	function field(label, content, full = false, required = false) {
		return `<label class="form-field${full ? " full" : ""}"><span>${required ? '<i class="required">*</i>' : ""}${esc(label)}</span>${content}</label>`;
	}

	function scopeField(dimension, flow) {
		const values = scopeValues(flow, dimension.key);
		return scopeDropdownField(dimension, flow, values);
	}

	function editorScopeField(dimension) {
		const values = scopeValues(editor, dimension.key);
		return scopeDropdownField(dimension, editor, values, true);
	}

	function scopeDropdownField(dimension, flow, values, compact = false) {
		const summary = values.length ? values.join("、") : `请选择${dimension.label.replace("适用", "")}`;
		return `<div class="${compact ? "editor-scope-field" : "form-field scope-field"} scope-dropdown${compact ? " compact" : ""}" data-scope-dropdown="${dimension.key}"${compact ? "" : ` role="group" aria-labelledby="scope-label-${dimension.key}" data-scope-field="${dimension.key}"`}>
			${compact ? `<span>${dimension.label}</span>` : `<div class="scope-field-header"><span id="scope-label-${dimension.key}"><i class="required">*</i>${dimension.label}</span><span class="scope-count">已选 ${values.length} 项</span></div>`}
			<button type="button" class="scope-dropdown-trigger" data-action="toggle-scope-dropdown" aria-expanded="false" aria-haspopup="listbox">
				<span class="${values.length ? "" : "placeholder"}">${esc(summary)}</span>${icon("chevron-down")}
			</button>
			<div class="scope-dropdown-menu" role="listbox" aria-multiselectable="true" aria-label="${esc(dimension.label)}">
				${scopeOptions(dimension.key, flow).map(value => `<label class="scope-dropdown-option"><input type="checkbox" name="${dimension.key}" value="${esc(value)}" data-scope-option="${dimension.key}"${compact ? ` data-editor-scope-option="${dimension.key}"` : ""}${values.includes(value) ? " checked" : ""}><span>${esc(value)}</span></label>`).join("")}
			</div>
		</div>`;
	}

	function syncScopeField(group) {
		const inputs = [...group.querySelectorAll("[data-scope-option]")];
		const checked = inputs.filter(input => input.checked).length;
		const all = group.querySelector("[data-scope-all]");
		if (all) {
			all.checked = checked === inputs.length;
			all.indeterminate = checked > 0 && checked < inputs.length;
		}
		const count = group.querySelector(".scope-count");
		if (count) count.textContent = `已选 ${checked} 项`;
		const trigger = group.querySelector(".scope-dropdown-trigger");
		if (trigger) {
			const text = inputs.filter(input => input.checked).map(input => input.value).join("、");
			trigger.firstElementChild.textContent = text || `请选择${group.dataset.scopeDropdown === "categories" ? "类目" : group.dataset.scopeDropdown === "types" ? "类型" : "国家"}`;
			trigger.firstElementChild.classList.toggle("placeholder", !text);
		}
	}

	function setEditorScope(key, values) {
		editor[key] = unique(values);
	}

	function showMeta(kind = "edit", sourceId = "") {
		const source = kind === "copy" ? records.find(record => record.id === sourceId) : null;
		const flow = source ? clone(source.draft || source.published) : kind === "edit" ? editor : {
			name: "", categories: ["VAT"], types: ["注册"], countries: [], document: "履约单", domain,
			stages: [], nodes: [], packageIds: [], productNames: [], inFlight: 0, memo: ""
		};
		if (kind === "copy") flow.name += "（副本）";
		const body = `<form id="metaForm" class="form-grid">
			${field("流程名称", `<input name="name" value="${esc(flow.name)}" maxlength="80" autofocus placeholder="请输入流程名称">`, true, true)}
			${field("业务域", `<select name="domain">${options(["服务", "申报", "信件"], flow.domain)}</select>`, false, true)}
			${field("履约单据", `<select name="document">${options(["履约单", "申报单", "信件单"], flow.document)}</select>`, false, true)}
			<div class="form-field full scope-row">${scopeDimensions.map(dimension => scopeField(dimension, flow)).join("")}</div>
			${field("备注", `<textarea name="memo" rows="3" maxlength="300">${esc(flow.memo)}</textarea>`, true)}
		</form>`;
		showModal(kind === "new" ? "添加流程" : kind === "copy" ? "复制流程" : "基本信息", body, `${button("close-modal", "取消")}${button("save-meta", kind === "edit" ? "确定" : "创建草稿", "", "primary")}`, { kind: "meta", mode: kind, flow: clone(flow) });
		modalRoot.querySelectorAll("[data-scope-field]").forEach(syncScopeField);
	}

	function saveMeta() {
		const data = new FormData(document.getElementById("metaForm"));
		const values = Object.fromEntries(data);
		scopeDimensions.forEach(dimension => { values[dimension.key] = unique(data.getAll(dimension.key)); });
		values.name = values.name.trim();
		if (!values.name) return modalError("请填写流程名称");
		const missing = scopeDimensions.find(dimension => !values[dimension.key].length);
		if (missing) return modalError(`请至少选择一项${missing.label}`);
		if (records.some(record => record.id !== (modal.mode === "edit" ? editingId : "") && (record.draft || record.published).name === values.name)) return modalError("流程名称已存在");
		if (modal.mode === "edit") {
			Object.assign(editor, values);
			closeModal();
			setDirty();
			renderEditor();
		} else {
			const flow = Object.assign(clone(modal.flow), values, {
				id: uid("DEMO"), status: "草稿", version: "V1.0", owner: "李晨浩", updatedAt: now(), inFlight: 0
			});
			records.push({ id: flow.id, published: null, draft: flow, history: [], migrations: [] });
			if (!persist()) {
				records.pop();
				return;
			}
			closeModal();
			openFlow(flow.id);
			toast("流程草稿已创建");
		}
	}

	function showStage(id = "") {
		const stage = editor.stages.find(item => item.id === id);
		showModal(stage ? "编辑大阶段" : "添加大阶段", `<form id="stageForm" class="form-grid">${field("阶段名称", `<input name="name" value="${esc(stage?.name)}" maxlength="30" autofocus placeholder="请输入阶段名称">`, true, true)}</form>`,
			`${stage ? button("delete-stage", "删除阶段", "trash-2", "danger", `data-id="${esc(id)}"`) : ""}<span class="spacer"></span>${button("close-modal", "取消")}${button("save-stage", "确定", "", "primary")}`, { kind: "stage", id });
	}

	function saveStage() {
		const name = new FormData(document.getElementById("stageForm")).get("name").trim();
		if (!name) return modalError("请填写阶段名称");
		if (editor.stages.some(stage => stage.id !== modal.id && stage.name === name)) return modalError("阶段名称已存在");
		const id = modal.id;
		closeModal();
		mutate(() => {
			if (id) editor.stages.find(stage => stage.id === id).name = name;
			else editor.stages.push({ id: uid("stage"), name });
		});
	}

	function showNode(id = "", stageId = "") {
		const node = getNode(id);
		showModal(node ? "编辑流程节点" : "添加流程节点", `<form id="nodeForm" class="form-grid">
			${field("节点名称", `<input name="name" value="${esc(node?.name)}" maxlength="30" autofocus placeholder="请输入节点名称">`, false, true)}
			${field("所属阶段", `<select name="stageId">${options(editor.stages, node?.stageId || stageId, "请选择大阶段")}</select>`, false, true)}
			${field("处理对象", `<input name="object" value="${esc(node?.object || "履约单")}" maxlength="30" list="objectOptions"><datalist id="objectOptions">${["履约单", "注册资料", "资料包", "邮寄记录", "注册申请", "下号结果"].map(item => option(item, item)).join("")}</datalist>`, false, true)}
			${field("默认角色", `<select name="role">${options(roleOptions(), node?.role || "履约专员")}</select>`, false, true)}
		</form>${editor.stages.length ? "" : '<div class="notice warning">请先添加大阶段，再添加节点。</div>'}`, `${button("close-modal", "取消")}${button("save-node", "确定", "", "primary")}`, { kind: "node", id });
	}

	function roleOptions() {
		return unique(["客户", "审核人员", "制作＆递交专员", "履约专员", "会计师", "系统", ...editor.nodes.map(node => node.role)]).filter(Boolean);
	}

	function saveNode() {
		const data = Object.fromEntries(new FormData(document.getElementById("nodeForm")));
		data.name = data.name.trim();
		data.object = data.object.trim();
		if (!data.name) return modalError("请填写节点名称");
		if (!data.stageId) return modalError("请选择所属阶段");
		if (!data.object) return modalError("请填写处理对象");
		if (editor.nodes.some(node => node.id !== modal.id && node.name === data.name)) return modalError("本流程中已存在同名节点");
		const id = modal.id || uid("node");
		const exists = !!modal.id;
		closeModal();
		mutate(() => {
			if (exists) {
				const node = getNode(id);
				const movedStage = node.stageId !== data.stageId;
				Object.assign(node, data);
				if (movedStage) {
					editor.nodes = editor.nodes.filter(item => item.id !== id);
					editor.nodes.push(node);
				}
			} else {
				const node = { id, ...data, statuses: [] };
				node.handling = operationModel.blank(node);
				editor.nodes.push(node);
			}
			editor.nodes.sort((left, right) => editor.stages.findIndex(stage => stage.id === left.stageId) - editor.stages.findIndex(stage => stage.id === right.stageId));
			selectedNodeId = id;
		});
	}

	function showStatus(nodeId, id = "") {
		const node = getNode(nodeId);
		const status = node.statuses.find(item => item.id === id);
		const type = status?.initial ? "initial" : status?.terminal ? "terminal" : node.statuses.length ? "normal" : "initial";
		showModal(status ? "编辑单据状态" : "添加单据状态", `<form id="statusForm" class="form-grid">
			${field("所属节点", `<input value="${esc(node.name)}" disabled>`, false)}
			${field("状态名称", `<input name="name" value="${esc(status?.name)}" maxlength="30" autofocus placeholder="请输入状态名称">`, false, true)}
			${field("状态类型", `<select name="type">${option("normal", "普通状态", type)}${option("initial", "初始状态", type)}${option("terminal", "完成状态", type)}</select>`, false, true)}
			<div class="form-field"><span>对客展示</span><label class="check-label"><input type="checkbox" name="customerVisible"${status?.customerVisible !== false ? " checked" : ""}>展示此状态</label></div>
		</form>`, `${button("close-modal", "取消")}${button("save-status", "确定", "", "primary")}`, { kind: "status", nodeId, id });
	}

	function saveStatus() {
		const data = new FormData(document.getElementById("statusForm"));
		const node = getNode(modal.nodeId);
		const name = data.get("name").trim();
		if (!name) return modalError("请填写状态名称");
		if (node.statuses.some(status => status.id !== modal.id && status.name === name)) return modalError("当前节点中已存在同名状态");
		const status = { id: modal.id || uid("status"), name, initial: data.get("type") === "initial", terminal: data.get("type") === "terminal", customerVisible: data.has("customerVisible") };
		if (!status.initial && node.statuses.find(item => item.id === modal.id)?.initial && !node.statuses.some(item => item.id !== modal.id && item.initial)) return modalError("当前状态是唯一的初始状态，请先将其他状态设为初始状态");
		const id = modal.id;
		closeModal();
		mutate(() => {
			if (status.initial) node.statuses.forEach(item => { item.initial = false; });
			if (id) Object.assign(node.statuses.find(item => item.id === id), status);
			else node.statuses.push(status);
		});
	}

	function statusReferences(nodeId, statusId) {
		return editor.nodes.filter(node => (node.id === nodeId && node.handling?.states.includes(statusId))
			|| node.handling?.rules.some(result => result.transitions.some(change => change.nodeId === nodeId && change.statusId === statusId)));
	}

	function showDeleteStatus(nodeId, id) {
		const node = getNode(nodeId);
		const status = node.statuses.find(item => item.id === id);
		const references = statusReferences(nodeId, id);
		if (references.length) return showModal("状态正在被使用", `<div class="notice warning">“${esc(status.name)}”被 ${references.length} 个节点引用，请先调整办理状态或流转规则。</div><ul class="reference-list">${references.map(source => `<li>${esc(source.name)} / ${esc(source.handling.name)}</li>`).join("")}</ul>`);
		if (status.initial) return showModal("无法删除初始状态", `<p>请先将本节点的其他状态设为初始状态。</p>`);
		showModal("删除单据状态", `<p>确定删除“${esc(node.name)} / ${esc(status.name)}”？</p>`, `${button("close-modal", "取消")}${button("confirm-delete-status", "删除", "trash-2", "danger")}`, { kind: "delete-status", nodeId, id });
	}

	function showDeleteNode(id) {
		const node = getNode(id);
		const references = operationModel.routes(editor).filter(({ node: source, result }) => source.id !== id && result.transitions.some(change => change.nodeId === id));
		if (references.length) return showModal("节点正在被使用", `<div class="notice warning">该节点被 ${references.length} 条流转规则引用，请先调整流转目标。</div>`);
		showModal("删除流程节点", `<p>确定删除“${esc(node.name)}”及其 ${node.statuses.length} 个状态？</p>`, `${button("close-modal", "取消")}${button("confirm-delete-node", "删除", "trash-2", "danger")}`, { kind: "delete-node", id });
	}

	function showForm(id, nested = true) {
		const form = getForm(id);
		if (!form) return toast("请选择关联表单", "error");
		showModal(form.name, `<div class="detail-meta"><span>数据归属 <b>${esc(form.object)}</b></span><span>表单标识 <b class="mono">${esc(form.id)}</b></span><span>${form.fields.length} 个字段</span></div>
			<div class="form-preview"><table class="data-table"><thead><tr><th>字段名称</th><th>字段类型</th><th>是否必填</th></tr></thead><tbody>${form.fields.map(item => `<tr><td>${esc(item.label)}</td><td>${esc(item.type)}</td><td>${item.required ? badge("必填", "teal") : '<span class="muted">选填</span>'}</td></tr>`).join("")}</tbody></table></div>`, button("close-modal", "关闭"), { kind: "form" }, "", nested && !!modalRoot.firstElementChild);
	}

	function confirmDeletePackage(id) {
		const plan = ensurePackageConfigs(editor).find(item => item.id === id);
		if (!plan) return;
		showModal("删除资料包方案", `<p>确定删除“${esc(plan.name)}”？已发布版本和历史快照不会变化。</p>`, `${button("close-modal", "取消")}${button("confirm-delete-package", "删除", "trash-2", "danger")}`, { kind: "delete-package", id });
	}

	function validateFlow() {
		const issues = [];
		if (!editor.name.trim()) issues.push("基本信息：流程名称不能为空");
		scopeDimensions.forEach(dimension => {
			if (!scopeValues(editor, dimension.key).length) issues.push(`基本信息：请至少选择一项${dimension.label}`);
		});
		if (!editor.nodes.length) issues.push("节点与状态：请至少添加一个流程节点");
		const nodeIds = editor.nodes.map(node => node.id);
		if (unique(nodeIds).length !== nodeIds.length) issues.push("节点标识不能重复");
		if (unique(editor.nodes.map(node => node.name)).length !== editor.nodes.length) issues.push("流程中存在同名节点");
		editor.nodes.forEach(node => {
			if (!editor.stages.some(stage => stage.id === node.stageId)) issues.push(`${node.name}：所属阶段不存在`);
			if (!node.statuses.length) issues.push(`${node.name}：请至少添加一个状态`);
			if (node.statuses.filter(status => status.initial).length !== 1) issues.push(`${node.name}：需要且只能有一个初始状态`);
			if (unique(node.statuses.map(status => status.name)).length !== node.statuses.length) issues.push(`${node.name}：存在重复状态名称`);
			const problem = operationModel.problem(editor, node);
			if (problem) issues.push(`${node.name} / 节点办理：${problem}`);
		});
		ensurePackageConfigs(editor);
		if (!editor.packageConfigs.length) issues.push("资料包：请至少配置一个方案");
		editor.packageConfigs.forEach(plan => {
			if (!plan.name.trim()) issues.push("资料包：方案名称不能为空");
			if (!["跳过该资料", "阻断导出"].includes(plan.missingPolicy)) issues.push(`${plan.name || "未命名方案"}：请选择缺失资料处理`);
			if (!plan.packageName.trim()) issues.push(`${plan.name || "未命名方案"}：资料包名称不能为空`);
			if (!plan.items.length) issues.push(`${plan.name || "未命名方案"}：请至少添加一项导出资料`);
			plan.items.forEach(item => { if (!item.exportFileName?.trim()) issues.push(`${plan.name}：导出文件名不能为空`); });
		});
		if (unique(editor.packageConfigs.map(plan => plan.name.trim())).length !== editor.packageConfigs.length) issues.push("资料包：存在同名方案");
		return issues;
	}

	function showPublish() {
		const issues = validateFlow();
		if (issues.length) return showModal("发布校验未通过", `<div class="notice error">请完成以下 ${issues.length} 项配置后发布。</div><ul class="validation-list">${issues.map(issue => `<li>${esc(issue)}</li>`).join("")}</ul>`, `${button("close-modal", "返回配置")}`, { kind: "validation" }, "wide");
		const record = currentRecord();
		const version = nextVersion(record);
		showModal("发布流程版本", `<div class="version-overview"><div><span class="muted">发布版本</span><strong>${version}</strong></div><div><span class="muted">流程节点</span><strong>${editor.nodes.length}</strong></div><div><span class="muted">单据状态</span><strong>${countStates(editor)}</strong></div><div><span class="muted">办理入口</span><strong>${countForms(editor)}</strong></div></div>${scopeSummary(editor)}
			<form id="publishForm" class="form-grid">
				${field("发布说明", '<textarea name="note" rows="3" maxlength="300" autofocus placeholder="请输入本次调整内容"></textarea>', true, true)}
				<div class="form-field full"><span>新建单据</span><div class="field-value">使用 ${version}</div></div>
				<div class="form-field full"><span>在途单据处理</span><div class="choice-group"><label class="choice"><input type="radio" name="scope" value="new" checked><span><strong>沿用原版本</strong><small>${editor.inFlight} 张在途单据保持原配置</small></span></label><label class="choice${!record.published || !editor.inFlight ? " disabled" : ""}"><input type="radio" name="scope" value="plan"${!record.published || !editor.inFlight ? " disabled" : ""}><span><strong>创建迁移计划</strong><small>发布后单独确认并执行</small></span></label></div></div>
				<div class="form-field full" id="migrationScopeField" hidden><span>迁移范围</span><select name="migrationNode">${options(editor.nodes, "", "全部在途单据")}</select></div>
			</form>`, `${button("close-modal", "取消")}${button("confirm-publish", "确认发布", "send", "primary")}`, { kind: "publish", version }, "wide");
	}

	function migrationCompatibility(previous, next) {
		if (!previous) return [];
		const issues = [];
		previous.nodes.forEach(node => {
			const targetNode = next.nodes.find(item => item.id === node.id);
			if (!targetNode) issues.push(`节点“${node.name}”已删除`);
			else node.statuses.forEach(status => {
				if (!targetNode.statuses.some(item => item.id === status.id)) issues.push(`“${node.name} / ${status.name}”已删除`);
			});
		});
		return issues;
	}

	function confirmPublish() {
		const data = new FormData(document.getElementById("publishForm"));
		const note = data.get("note").trim();
		if (!note) return modalError("请填写发布说明");
		const record = currentRecord();
		const wantsPlan = data.get("scope") === "plan";
		const compatibility = wantsPlan ? migrationCompatibility(record.published, editor) : [];
		if (compatibility.length) return modalError(`在途迁移需要补充状态映射：${compatibility.join("；")}。可先选择沿用原版本发布。`);
		const previous = clone(record);
		const version = modal.version;
		const snapshot = clone(editor);
		snapshot.version = version;
		snapshot.status = "已发布";
		snapshot.updatedAt = now();
		if (wantsPlan) {
			const node = getNode(data.get("migrationNode"));
			record.migrations.unshift({
				id: uid("migration"), from: record.published.version, to: version,
				nodeId: node?.id || "", nodeName: node?.name || "",
				count: node ? Math.ceil(editor.inFlight / Math.max(1, editor.nodes.length)) : editor.inFlight,
				status: "待执行", createdAt: snapshot.updatedAt, operator: "李晨浩"
			});
		}
		record.published = snapshot;
		record.draft = null;
		record.history.unshift({
			id: uid("version"), version, publishedAt: snapshot.updatedAt, operator: "李晨浩", note,
			scope: wantsPlan ? "新建单据 · 已建在途迁移计划" : "新建单据", config: clone(snapshot)
		});
		if (!persist()) {
			Object.assign(record, previous);
			return;
		}
		editor = clone(snapshot);
		dirty = false;
		closeModal();
		activeTab = "versions";
		renderEditor();
		toast(wantsPlan ? `${version} 已发布，迁移计划待执行` : `${version} 已发布`);
	}

	function showVersion(id, listId = "") {
		const record = listId ? records.find(item => item.id === listId) : currentRecord();
		const version = record.history.find(item => item.id === id) || record.history[0];
		if (!version) return showModal("版本记录", empty("暂无已发布版本"));
		const flow = version.config;
		showModal(`${flow.name} · ${version.version}`, `<div class="detail-meta"><span>发布人 <b>${esc(version.operator)}</b></span><span>发布时间 <b>${esc(version.publishedAt)}</b></span></div><div class="version-note">${esc(version.note)}</div>${scopeSummary(flow)}
			<div class="table-scroll"><table class="data-table"><thead><tr><th>节点</th><th>处理对象</th><th>状态</th><th>节点办理</th></tr></thead><tbody>${flow.nodes.map(node => `<tr><td>${esc(node.name)}</td><td>${esc(node.object)}</td><td class="wrap-cell">${esc(node.statuses.map(status => status.name).join("、"))}</td><td class="wrap-cell">${esc(operationModel.describe(flow, node))}</td></tr>`).join("")}</tbody></table></div>`,
			`${button("close-modal", "关闭")}${button("export-version", "导出配置", "download")}`, { kind: "version", config: flow }, "large");
	}

	function diffConfigs(before, after) {
		if (!before) return [{ type: "新增", label: "履约配置", detail: after.name }];
		const diffs = [];
		["name", "document", "domain", "memo"].forEach(key => {
			const labels = { name: "流程名称", document: "履约单据", domain: "业务域", memo: "备注" };
			if (before[key] !== after[key]) diffs.push({ type: "修改", label: labels[key], detail: `${before[key] || "空"} → ${after[key] || "空"}` });
		});
		scopeDimensions.forEach(dimension => {
			const previous = scopeValues(before, dimension.key).sort();
			const next = scopeValues(after, dimension.key).sort();
			if (JSON.stringify(previous) !== JSON.stringify(next)) diffs.push({
				type: "修改", label: dimension.label,
				detail: `${scopeText(before, dimension.key)} → ${scopeText(after, dimension.key)}`
			});
		});
		const compare = (previous, next, label, value, normalize = item => item) => {
			previous.filter(item => !next.some(target => item.id === target.id)).forEach(item => diffs.push({ type: "移除", label: `${label} / ${item.name}`, detail: value(item, true) }));
			next.forEach(item => {
				const original = previous.find(target => item.id === target.id);
				if (!original) diffs.push({ type: "新增", label: `${label} / ${item.name}`, detail: value(item, false) });
				else if (JSON.stringify(normalize(original)) !== JSON.stringify(normalize(item))) diffs.push({ type: "修改", label: `${label} / ${item.name}`, detail: `${value(original, true)} → ${value(item, false)}` });
			});
		};
		compare(before.stages, after.stages, "大阶段", item => item.name);
		const nodeDefinition = node => ({ id: node.id, name: node.name, stageId: node.stageId, object: node.object, role: node.role });
		compare(before.nodes.map(nodeDefinition), after.nodes.map(nodeDefinition), "节点", item => `${item.name} · ${item.object} · ${item.role}`);
		const beforeOrder = before.nodes.filter(node => after.nodes.some(item => item.id === node.id)).map(node => node.id);
		const afterOrder = after.nodes.filter(node => before.nodes.some(item => item.id === node.id)).map(node => node.id);
		if (beforeOrder.join("|") !== afterOrder.join("|")) diffs.push({
			type: "修改", label: "节点顺序",
			detail: `${before.nodes.map(node => node.name).join("、")} → ${after.nodes.map(node => node.name).join("、")}`
		});
		after.nodes.forEach(node => {
			const previous = before.nodes.find(item => item.id === node.id);
			if (!previous) return;
			compare(previous.statuses, node.statuses, node.name, status => `${status.name} · ${status.initial ? "初始" : status.terminal ? "完成" : "普通"} · ${status.customerVisible !== false ? "对客展示" : "对客隐藏"}`, status => ({ id: status.id, name: status.name, initial: !!status.initial, terminal: !!status.terminal, customerVisible: status.customerVisible !== false }));
			if (JSON.stringify(previous.handling) !== JSON.stringify(node.handling)) diffs.push({
				type: "修改", label: `${node.name} / 节点办理`, detail: `${operationModel.describe(before, previous)} → ${operationModel.describe(after, node)}`
			});
		});
		const packageSignature = plan => `${plan.name} · ${plan.enabled ? "启用" : "停用"} · ${plan.missingPolicy} · ${plan.packageName} · ZIP · ${plan.items.map(item => item.kind === "merge" ? `合并(${item.items.map(child => child.name).join("+")})` : item.name).join("、")}`;
		compare(before.packageConfigs || [], after.packageConfigs || [], "资料包方案", packageSignature, plan => ({ id: plan.id, name: plan.name, enabled: plan.enabled, missingPolicy: plan.missingPolicy, packageName: plan.packageName, items: plan.items }));
		return diffs;
	}

	function showComparison(versionId = "") {
		const record = currentRecord();
		const original = versionId ? record.history.find(item => item.id === versionId)?.config : record.published;
		const changes = diffConfigs(original, editor);
		showModal("配置差异", `<div class="detail-meta"><span>基准 <b>${esc(original?.version || "无已发布版本")}</b></span><span>对比 <b>当前配置</b></span><span>${changes.length} 项差异</span></div>${changes.length ? `<div class="diff-list">${changes.map(change => `<div class="diff-item">${badge(change.type, change.type === "移除" ? "red" : change.type === "新增" ? "teal" : "orange")}<div><strong>${esc(change.label)}</strong><p>${esc(change.detail)}</p></div></div>`).join("")}</div>` : empty("当前配置与基准版本一致")}`, button("close-modal", "关闭"), { kind: "diff" }, "wide");
	}

	function showMigration(id) {
		const plan = currentRecord().migrations.find(item => item.id === id);
		const target = currentRecord().history.find(item => item.version === plan.to)?.config;
		const source = currentRecord().history.find(item => item.version === plan.from)?.config;
		const issues = migrationCompatibility(source, target);
		showModal("在途迁移计划", `<div class="version-overview"><div><span class="muted">原版本</span><strong>${esc(plan.from)}</strong></div><div><span class="muted">目标版本</span><strong>${esc(plan.to)}</strong></div><div><span class="muted">单据数量</span><strong>${plan.count}</strong></div><div><span class="muted">计划状态</span>${badge(plan.status, plan.status === "已完成" ? "teal" : "orange")}</div></div>
			<div class="detail-meta"><span>迁移范围 <b>${esc(plan.nodeName || "全部在途单据")}</b></span><span>创建时间 <b>${esc(plan.createdAt)}</b></span></div>
			${issues.length ? `<div class="notice error">${esc(issues.join("；"))}</div>` : `<div class="notice success">${icon("check-circle-2")}节点及状态引用校验通过</div>`}
			${plan.status === "已完成" ? `<div class="field-value">执行人：${esc(plan.operator)} · 执行时间：${esc(plan.executedAt)}</div>` : ""}`,
			`${button("close-modal", "关闭")}${plan.status === "待执行" && !issues.length ? button("execute-migration", "确认执行迁移", "check", "primary") : ""}`, { kind: "migration", id }, "wide");
	}

	function downloadJson(value, name) {
		const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json;charset=utf-8" }));
		const anchor = document.createElement("a");
		anchor.href = url;
		anchor.download = name;
		anchor.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	function moveNode(id, direction) {
		const node = getNode(id);
		const siblings = editor.nodes.filter(item => item.stageId === node.stageId);
		const index = siblings.findIndex(item => item.id === id);
		const other = siblings[index + direction];
		if (!other) return toast(direction < 0 ? "已是本阶段第一个节点" : "已是本阶段最后一个节点", "error");
		mutate(() => {
			const currentIndex = editor.nodes.indexOf(node);
			const targetIndex = editor.nodes.indexOf(other);
			[editor.nodes[currentIndex], editor.nodes[targetIndex]] = [editor.nodes[targetIndex], editor.nodes[currentIndex]];
		});
	}

	function requestDeleteFlow(id) {
		const record = records.find(item => item.id === id);
		if (record.published) return showModal("无法删除已发布流程", "<p>该流程已有发布版本，需要保留单据使用的历史配置。</p>");
		showModal("删除流程草稿", `<p>确定删除“${esc(record.draft.name)}”？</p>`, `${button("close-modal", "取消")}${button("confirm-delete-flow", "删除", "trash-2", "danger")}`, { kind: "delete-flow", id });
	}

	document.addEventListener("click", event => {
		const target = event.target.closest("[data-action]");
		if (!target || target.disabled) {
			document.querySelectorAll("[data-scope-dropdown].open").forEach(item => {
				if (!item.contains(event.target)) {
					item.classList.remove("open");
					item.querySelector(".scope-dropdown-trigger")?.setAttribute("aria-expanded", "false");
				}
			});
			return;
		}
		const action = target.dataset.action;
		if (action === "toggle-scope-dropdown") {
			const group = target.closest("[data-scope-dropdown]");
			const open = group.classList.toggle("open");
			target.setAttribute("aria-expanded", String(open));
			document.querySelectorAll("[data-scope-dropdown].open").forEach(item => {
				if (item === group) return;
				item.classList.remove("open");
				item.querySelector(".scope-dropdown-trigger")?.setAttribute("aria-expanded", "false");
			});
			return;
		}
		const { id, node: nodeId } = target.dataset;
		switch (action) {
			case "go-list": requestList(); break;
			case "domain": domain = target.dataset.value; filters = {}; listPage = 1; renderList(); break;
			case "list-page": listPage = Number(target.dataset.page); renderList(); break;
			case "refresh-list": renderList(); toast("列表已刷新"); break;
			case "new-flow": showMeta("new"); break;
			case "copy-flow": showMeta("copy", id); break;
			case "open-flow": openFlow(id); break;
			case "open-packages": openFlow(id, "packages", target.dataset.package || ""); break;
			case "list-versions": showVersion("", id); break;
			case "delete-flow": requestDeleteFlow(id); break;
			case "confirm-delete-flow": {
				const index = records.findIndex(record => record.id === modal.id);
				const removed = records.splice(index, 1)[0];
				if (!persist()) { records.splice(index, 0, removed); break; }
				closeModal(); renderList(); toast("流程草稿已删除"); break;
			}
			case "editor-tab": activeTab = target.dataset.tab; renderEditor(); break;
			case "edit-nodes-visual": activeTab = "nodes"; renderEditor(); break;
			case "edit-rule":
			case "select-node": activeTab = "nodes"; selectedNodeId = id; renderEditor(); window.scrollTo(0, 0); break;
			case "preview-flow": window.FlowOperationEditor.preview(getNode(selectedNodeId)); break;
			case "save-draft": saveDraft(); break;
			case "discard-and-leave": closeModal(); dirty = false; renderList(); break;
			case "save-and-leave": if (saveDraft()) { closeModal(); renderList(); } break;
			case "edit-meta": showMeta(); break;
			case "save-meta": saveMeta(); break;
			case "add-stage": showStage(); break;
			case "edit-stage": showStage(id); break;
			case "save-stage": saveStage(); break;
			case "delete-stage":
				if (editor.nodes.some(node => node.stageId === id)) modalError("该阶段仍包含流程节点，请先调整节点所属阶段");
				else { closeModal(); mutate(() => { editor.stages = editor.stages.filter(stage => stage.id !== id); }); }
				break;
			case "add-node": showNode("", target.dataset.stage || editor.stages[0]?.id); break;
			case "edit-node": showNode(id); break;
			case "save-node": saveNode(); break;
			case "delete-node": showDeleteNode(id); break;
			case "confirm-delete-node": {
				const deleted = modal.id;
				closeModal();
				mutate(() => { editor.nodes = editor.nodes.filter(node => node.id !== deleted); });
				break;
			}
			case "move-node-up": moveNode(id, -1); break;
			case "move-node-down": moveNode(id, 1); break;
			case "add-status": showStatus(nodeId); break;
			case "edit-status": showStatus(nodeId, id); break;
			case "save-status": saveStatus(); break;
			case "delete-status": showDeleteStatus(nodeId, id); break;
			case "confirm-delete-status": {
				const context = modal;
				closeModal();
				mutate(() => { getNode(context.nodeId).statuses = getNode(context.nodeId).statuses.filter(status => status.id !== context.id); });
				break;
			}
			case "toggle-visible":
				mutate(() => {
					const status = getNode(nodeId).statuses.find(item => item.id === id);
					status.customerVisible = status.customerVisible === false;
				});
				break;
			case "preview-form": showForm(id); break;
			case "edit-package-plan": window.FlowPackageEditor.open(id); break;
			case "add-package-plan": window.FlowPackageEditor.open(); break;
			case "delete-package-plan": confirmDeletePackage(id); break;
			case "confirm-delete-package": {
				const deleted = modal.id;
				closeModal();
				mutate(() => { editor.packageConfigs = editor.packageConfigs.filter(item => item.id !== deleted); editor.packageIds = editor.packageConfigs.map(item => item.id); });
				break;
			}
			case "publish": showPublish(); break;
			case "confirm-publish": confirmPublish(); break;
			case "view-version": showVersion(id); break;
			case "compare-current": showComparison(); break;
			case "compare-version": showComparison(id); break;
			case "export-version": downloadJson(modal.config, `${modal.config.id}-${modal.config.version}.json`); break;
			case "migration-detail": showMigration(id); break;
			case "execute-migration": {
				const plan = currentRecord().migrations.find(item => item.id === modal.id);
				const previous = clone(plan);
				plan.status = "已完成"; plan.executedAt = now();
				if (!persist()) { Object.assign(plan, previous); break; }
				closeModal(); renderEditor(); toast(`${plan.count} 张示例单据迁移完成`); break;
			}
			case "close-modal": closeModal(); break;
		}
	});

	document.addEventListener("submit", event => {
		if (event.target.id === "filterForm") {
			event.preventDefault();
			filters = Object.fromEntries(new FormData(event.target));
			listPage = 1;
			renderList();
		} else event.preventDefault();
	});

	document.addEventListener("reset", event => {
		if (event.target.id === "filterForm") {
			event.preventDefault();
			filters = {};
			listPage = 1;
			renderList();
		}
	});

	document.addEventListener("change", event => {
		const target = event.target;
		if (target.dataset.editorScopeOption) {
			const key = target.dataset.editorScopeOption;
			const group = target.closest("[data-scope-dropdown]");
			const values = [...group.querySelectorAll(`[data-editor-scope-option="${key}"]:checked`)].map(input => input.value);
			if (!values.length) {
				target.checked = true;
				toast(`请至少保留一项${scopeDimensions.find(item => item.key === key).label}`, "error");
				return;
			}
			mutate(() => setEditorScope(key, values));
		} else if (target.dataset.scopeOption && modal?.kind === "meta") {
			const group = target.closest("[data-scope-field]");
			syncScopeField(group);
			group.classList.add("open");
			group.querySelector(".scope-dropdown-trigger")?.setAttribute("aria-expanded", "true");
		} else if (target.name === "scope" && modal?.kind === "publish") {
			document.getElementById("migrationScopeField").hidden = target.value !== "plan";
		}
	});

	document.addEventListener("keydown", event => {
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s" && route === "editor" && !modal) {
			event.preventDefault();
			saveDraft();
		}
		if (event.key === "Escape" && document.querySelector("[data-scope-dropdown].open")) {
			event.preventDefault();
			document.querySelectorAll("[data-scope-dropdown].open").forEach(item => {
				item.classList.remove("open");
				item.querySelector(".scope-dropdown-trigger")?.setAttribute("aria-expanded", "false");
			});
			return;
		}
		if (!modal) return;
		if (event.key === "Escape") { event.preventDefault(); closeModal(); }
		if (event.key === "Tab") {
			const focusable = [...modalRoot.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')].filter(element => element.getClientRects().length);
			const first = focusable[0], last = focusable[focusable.length - 1];
			if (event.shiftKey && (document.activeElement === first || document.activeElement === modalRoot.querySelector(".modal"))) { event.preventDefault(); last?.focus(); }
			else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
		}
	});

	window.addEventListener("beforeunload", event => {
		if (dirty) { event.preventDefault(); event.returnValue = ""; }
	});

	// 资料包抽屉提交当前草稿。
	function replaceEditor(next) {
		editor = clone(next);
		normalizeScope(editor);
		setDirty();
		renderEditor();
	}

	window.FlowConfigDemo = {
		snapshot: () => clone({ records, route, editingId, editor, dirty }),
		replaceEditor,
		operations: {
			getEditor: () => editor, selected: () => getNode(selectedNodeId), getNode, form: getForm, showModal, closeModal, modalError,
			mutate, toast, showForm, setDirty, escape: esc, icon, button, iconButton, field, options, badge
		}
	};
	renderShell();
	renderList();
})();
