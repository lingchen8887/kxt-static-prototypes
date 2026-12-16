(function () {
	"use strict";

	const materials = [
		{ id: "TPL-10021", name: "注册申请表", sourceType: "模板", form: "VAT注册资料", format: "docx" },
		{ id: "TPL-10022", name: "税务授权书", sourceType: "模板", form: "VAT注册资料", format: "docx" },
		{ id: "ATT-20011", name: "营业执照", sourceType: "附件", form: "VAT注册资料", format: "pdf" },
		{ id: "ATT-20012", name: "法人身份证明", sourceType: "附件", form: "VAT注册资料", format: "pdf" },
		{ id: "TPL-10031", name: "补充材料清单", sourceType: "模板", form: "VAT注册资料", format: "docx" },
		{ id: "TPL-10041", name: "邮寄材料清单", sourceType: "模板", form: "邮寄记录", format: "docx" }
	];
	const placeholders = [
		{ key: "companyNameCn", label: "公司中文名称", sample: "深圳示例科技有限公司" },
		{ key: "companyNameEn", label: "公司英文名称", sample: "Shenzhen Example Technology" },
		{ key: "exportDate", label: "导出日期", sample: "2026-11-24" },
		{ key: "productName", label: "商品名称", sample: "VAT注册+申报" },
		{ key: "country", label: "国家", sample: "德国" },
		{ key: "category", label: "类目", sample: "VAT" },
		{ key: "type", label: "类型", sample: "注册" },
		{ key: "flowName", label: "流程名称", sample: "当前流程" }
	];
	let draft = null;
	let activeId = "";
	let savedFocus = null;

	const host = () => window.FlowConfigDemo;
	const clone = value => JSON.parse(JSON.stringify(value));
	const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
	const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
	const icon = name => document.querySelector(".icon") ? "" : "";

	function editor() {
		return host()?.snapshot().editor;
	}

	function plans() {
		return draft?.plans || [];
	}

	function active() {
		return plans().find(item => item.id === activeId) || plans()[0];
	}

	function open(id = "") {
		const current = editor();
		if (!current) return;
		savedFocus = document.activeElement;
		draft = { plans: clone(current.packageConfigs || []), flowName: current.name };
		if (!id) {
			const created = blankPlan(draft.plans.length + 1);
			draft.plans.push(created);
			activeId = created.id;
		} else activeId = id;
		render();
	}

	function blankPlan(index) {
		return {
			id: uid("package"), name: `资料包方案${index}`, version: "V1.0", enabled: true,
			missingPolicy: "跳过该资料", packageName: "{公司中文名称}-{流程名称}-资料包-{导出日期}", zip: true,
			placeholders, items: []
		};
	}

	function close(restore = true) {
		document.getElementById("packageDrawerRoot")?.remove();
		document.body.classList.remove("drawer-open");
		draft = null;
		if (restore && savedFocus?.isConnected) savedFocus.focus();
	}

	function render() {
		let root = document.getElementById("packageDrawerRoot");
		if (!root) {
			root = document.createElement("div");
			root.id = "packageDrawerRoot";
			document.body.append(root);
		}
		const plan = active();
		root.innerHTML = `<div class="drawer-mask" data-action="cancel-package"><aside class="config-drawer" role="dialog" aria-modal="true" aria-labelledby="packageDrawerTitle" tabindex="-1">
			<header class="drawer-header"><h2 id="packageDrawerTitle">导出资料包配置 - ${esc(draft.flowName)}</h2><button type="button" class="icon-btn" data-action="cancel-package" aria-label="关闭">×</button></header>
			<div class="drawer-toolbar"><div class="plan-tabs" role="tablist">${plans().map(item => `<button type="button" class="plan-tab${item.id === plan.id ? " selected" : ""}" data-action="switch-package-plan" data-id="${esc(item.id)}">${esc(item.name)}</button>`).join("")}</div><div class="plan-actions"><button type="button" class="btn small primary" data-action="drawer-add-plan">新增方案</button><button type="button" class="btn small" data-action="rename-package-plan">改名</button><button type="button" class="btn small" data-action="drawer-delete-plan">删除方案</button></div></div>
			<div class="drawer-body">
				<section class="config-section"><h3>基础信息</h3><div class="config-grid"><label>所属流程</label><input value="${esc(draft.flowName)}" readonly disabled><label>是否启用</label><div class="switch-line"><button type="button" class="switch${plan.enabled ? " on" : ""}" role="switch" aria-checked="${plan.enabled}" data-action="toggle-package-enabled" aria-label="是否启用"></button><span>${plan.enabled ? "启用" : "停用"}</span></div><label><span class="required">*</span>缺失资料处理</label><select data-field="missingPolicy"><option ${plan.missingPolicy === "跳过该资料" ? "selected" : ""}>跳过该资料</option><option ${plan.missingPolicy === "阻断导出" ? "selected" : ""}>阻断导出</option></select></div></section>
				<section class="config-section"><div class="section-line"><h3>导出资料清单</h3><div><button type="button" class="btn small" data-action="merge-package-items" ${selectedIndexes().length >= 2 ? "" : "disabled"}>合并资料</button><button type="button" class="btn small primary" data-action="add-package-items">新增导出资料</button></div></div>${itemTable(plan)}</section>
				<section class="config-section"><h3>导出设置</h3><div class="config-grid"><label>资料包名称</label><input data-field="packageName" value="${esc(plan.packageName)}"><label>文件命名占位符</label><div class="placeholder-list">${placeholders.map(item => `<button type="button" class="placeholder-chip" data-action="insert-placeholder" data-token="{${esc(item.label)}}">{${esc(item.label)}}</button>`).join("")}</div><label>打包为 ZIP 文件</label><div class="switch-line"><button type="button" class="switch${plan.zip ? " on" : ""}" role="switch" aria-checked="${plan.zip}" data-action="toggle-package-zip" aria-label="打包为ZIP"></button><span>${plan.zip ? "开启" : "关闭"}</span></div></div></section>
			</div>
			<footer class="drawer-footer"><button type="button" class="btn" data-action="cancel-package">取消</button><button type="button" class="btn" data-action="trial-package">试导出</button><button type="button" class="btn primary" data-action="save-package">保存配置</button></footer>
		</aside></div>`;
		document.body.classList.add("drawer-open");
		root.querySelector(".config-drawer").focus();
	}

	function itemTable(plan) {
		if (!plan.items.length) return `<div class="empty compact">暂无导出资料</div>`;
		return `<div class="table-scroll"><table class="data-table package-item-table"><thead><tr><th>选择</th><th>序号</th><th>导出文件名</th><th>资料</th><th>资料类型</th><th>关联表单</th><th>是否转换格式</th><th>操作</th></tr></thead><tbody>${plan.items.map((item, index) => row(item, index)).join("")}</tbody></table></div>`;
	}

	function row(item, index) {
		if (item.kind === "merge") {
			const stack = renderer => `<div class="merge-stack">${item.items.map((child, childIndex) => `<span><b>${childIndex + 1}</b>${renderer(child)}</span>`).join("")}</div>`;
			return `<tr><td>-</td><td>${index + 1}</td><td><input data-item-name="${index}" value="${esc(item.exportFileName)}"></td><td>${stack(child => esc(child.name))}</td><td>${stack(child => esc(child.sourceType))}</td><td>${stack(child => esc(child.form))}</td><td>PDF 合并</td><td><button type="button" class="text-btn" data-action="unmerge-package-item" data-index="${index}">取消合并</button><button type="button" class="text-btn danger" data-action="remove-package-item" data-index="${index}">删除</button></td></tr>`;
		}
		return `<tr><td><input type="checkbox" data-select-item="${index}" aria-label="选择${esc(item.name)}" ${item.selected ? "checked" : ""}></td><td>${index + 1}</td><td><input data-item-name="${index}" value="${esc(item.exportFileName)}"></td><td>${esc(item.name)}</td><td>${esc(item.sourceType)}</td><td>${esc(item.form)}</td><td><select data-item-format="${index}"><option ${item.convertFormat !== "PDF" ? "selected" : ""}>否</option><option ${item.convertFormat === "PDF" ? "selected" : ""}>PDF</option></select></td><td><button type="button" class="text-btn danger" data-action="remove-package-item" data-index="${index}">删除</button></td></tr>`;
	}

	function selectedIndexes() {
		return (active()?.items || []).map((item, index) => item.selected && item.kind !== "merge" ? index : -1).filter(index => index >= 0);
	}

	function readFields() {
		const plan = active();
		if (!plan) return;
		document.querySelectorAll("[data-field]").forEach(input => { plan[input.dataset.field] = input.value; });
		document.querySelectorAll("[data-item-name]").forEach(input => { plan.items[input.dataset.itemName].exportFileName = input.value; });
	}

	function save() {
		readFields();
		const invalid = plans().find(plan => !plan.name.trim() || !plan.packageName.trim() || !plan.items.length || plan.items.some(item => !item.exportFileName.trim()));
		if (invalid) return toast("请完善方案名称、资料包名称和导出资料", "error");
		const api = host();
		const current = api.snapshot();
		current.editor.packageConfigs = clone(plans()).map(plan => ({ ...plan, items: plan.items.map(item => ({ ...item, selected: false })) }));
		current.editor.packageIds = current.editor.packageConfigs.map(item => item.id);
		api.replaceEditor(current.editor);
		close(false);
		toast("资料包配置已保存到当前草稿");
	}

	function toast(message, type) {
		const item = document.createElement("div");
		item.className = `toast ${type || "success"}`;
		item.textContent = message;
		document.getElementById("toastRoot").append(item);
		setTimeout(() => item.remove(), 3200);
	}

	function addItems() {
		const chosen = [...document.querySelectorAll("[data-material]:checked")].map(input => materials.find(item => item.id === input.value));
		const plan = active();
		chosen.forEach(item => {
			if (plan.items.some(existing => existing.kind !== "merge" && existing.id === item.id)) return;
			plan.items.push({ ...item, kind: "item", exportFileName: item.name, convertFormat: "否", selected: false });
		});
		closeNested();
		render();
	}

	function showMaterials() {
		const used = new Set(active().items.filter(item => item.kind !== "merge").map(item => item.id));
		showNested("新增导出资料", `<div class="material-picker">${materials.map(item => `<label><input type="checkbox" data-material value="${item.id}" ${used.has(item.id) ? "disabled" : ""}><span><strong>${esc(item.name)}</strong><small>${esc(item.id)} · ${esc(item.sourceType)} · ${esc(item.form)}</small></span></label>`).join("")}</div>`, `<button type="button" class="btn" data-action="close-nested">取消</button><button type="button" class="btn primary" data-action="confirm-package-items">确认添加</button>`);
	}

	function merge() {
		readFields();
		const indexes = selectedIndexes();
		if (indexes.length < 2) return;
		const plan = active();
		const selected = indexes.map(index => plan.items[index]);
		const group = { id: uid("merge"), kind: "merge", exportFileName: selected.map(item => item.exportFileName).join("-"), items: selected.map(item => ({ ...item, previousConvertFormat: item.convertFormat, convertFormat: "PDF", selected: false })) };
		indexes.slice().reverse().forEach(index => plan.items.splice(index, 1));
		plan.items.splice(indexes[0], 0, group);
		render();
	}

	function showRename() {
		showNested("方案改名", `<label class="rename-field">方案名称<input id="packageRenameInput" value="${esc(active().name)}" maxlength="40" autofocus></label>`, `<button type="button" class="btn" data-action="close-nested">取消</button><button type="button" class="btn primary" data-action="confirm-package-rename">确认</button>`);
	}

	function showNested(title, body, footer) {
		closeNested();
		const node = document.createElement("div");
		node.id = "packageNestedModal";
		node.className = "modal-backdrop";
		node.innerHTML = `<section class="modal" role="dialog" aria-modal="true"><header class="modal-header"><h2>${esc(title)}</h2></header><div class="modal-body">${body}</div><footer class="modal-footer">${footer}</footer></section>`;
		document.body.append(node);
		node.querySelector("[autofocus],button")?.focus();
	}

	function closeNested() {
		document.getElementById("packageNestedModal")?.remove();
	}

	function trial() {
		readFields();
		const plan = active();
		const values = Object.fromEntries(placeholders.map(item => [`{${item.label}}`, item.label === "流程名称" ? draft.flowName : item.label === "国家" ? "德国" : item.sample]));
		const resolve = value => value.replace(/\{[^{}]+\}/g, token => values[token] || token);
		const files = plan.items.map(item => `${resolve(item.exportFileName)}${item.kind === "merge" || item.convertFormat === "PDF" ? ".pdf" : ".原格式"}`);
		showNested("试导出结果", `<div class="trial-result"><strong>${esc(resolve(plan.packageName))}${plan.zip ? ".zip" : ""}</strong><p>示例数据预览，未生成真实文件。缺失资料按“${esc(plan.missingPolicy)}”处理。</p><ul>${files.map(file => `<li>${esc(file)}</li>`).join("") || "<li>暂无导出资料</li>"}</ul></div>`, `<button type="button" class="btn primary" data-action="close-nested">关闭</button>`);
	}

	document.addEventListener("click", event => {
		const target = event.target.closest("[data-action]");
		if (!target || !draft && !["edit-package-plan", "add-package-plan"].includes(target.dataset.action)) return;
		if (target.dataset.action === "cancel-package" && event.target !== target && !event.target.classList.contains("drawer-mask")) return;
		readFields();
		switch (target.dataset.action) {
			case "switch-package-plan": activeId = target.dataset.id; render(); break;
			case "drawer-add-plan": { const created = blankPlan(plans().length + 1); draft.plans.push(created); activeId = created.id; render(); break; }
			case "rename-package-plan": showRename(); break;
			case "confirm-package-rename": {
				const name = document.getElementById("packageRenameInput").value.trim();
				if (!name) return;
				active().name = name;
				closeNested();
				render();
				break;
			}
			case "drawer-delete-plan": draft.plans = plans().filter(item => item.id !== active().id); activeId = draft.plans[0]?.id || ""; if (!activeId) draft.plans.push(blankPlan(1)), activeId = draft.plans[0].id; render(); break;
			case "toggle-package-enabled": active().enabled = !active().enabled; render(); break;
			case "toggle-package-zip": active().zip = !active().zip; render(); break;
			case "add-package-items": showMaterials(); break;
			case "confirm-package-items": addItems(); break;
			case "merge-package-items": merge(); break;
			case "unmerge-package-item": {
				const index = Number(target.dataset.index);
				const group = active().items[index];
				active().items.splice(index, 1, ...group.items.map(item => ({ ...item, convertFormat: item.previousConvertFormat || "否", selected: false })));
				render();
				break;
			}
			case "remove-package-item": active().items.splice(Number(target.dataset.index), 1); render(); break;
			case "insert-placeholder": { const input = document.querySelector('[data-field="packageName"]'); input.value += target.dataset.token; active().packageName = input.value; input.focus(); break; }
			case "trial-package": trial(); break;
			case "save-package": save(); break;
			case "cancel-package": close(); break;
			case "close-nested": closeNested(); break;
		}
	});

	document.addEventListener("change", event => {
		if (!draft) return;
		const target = event.target;
		if (target.dataset.selectItem) active().items[target.dataset.selectItem].selected = target.checked;
		if (target.dataset.itemFormat) active().items[target.dataset.itemFormat].convertFormat = target.value;
		if (target.dataset.field) active()[target.dataset.field] = target.value;
		if (target.dataset.selectItem) render();
	});

	window.FlowPackageEditor = { open, close };
})();
