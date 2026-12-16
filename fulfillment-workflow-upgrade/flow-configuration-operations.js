(() => {
	"use strict";

	const api = window.FlowConfigDemo.operations;
	const model = window.FlowOperationModel;
	const { escape: esc, icon, button, iconButton, field, options, badge, getEditor, getNode, selected } = api;
	const checks = (name, choices, values) => choices.map(item => `<label class="check-label"><input type="checkbox" name="${name}" value="${esc(item.id)}"${values.includes(item.id) ? " checked" : ""}>${esc(item.name)}</label>`).join("");
	const choices = (name, values, value) => values.map(item => `<label class="check-label"><input type="radio" name="${name}" value="${esc(item)}"${item === value ? " checked" : ""}>${esc(item)}</label>`).join("");

	function render(node) {
		const h = node.handling;
		const statuses = node.statuses.filter(status => !status.terminal);
		if (!h) return `<section class="section"><div class="section-header"><h3>节点办理</h3>
			<span class="muted">${statuses.length ? "暂未配置" : "无需人工办理"}</span><span class="spacer"></span>
			${statuses.length ? button("binding-start", "配置办理", "pencil", "small") : ""}</div></section>`;
		if (!h.formId) return `<section class="section"><div class="section-header"><h3>节点办理</h3>
			<span class="muted">${statuses.length ? "暂未配置" : "无需人工办理"}</span><span class="spacer"></span>
			${statuses.length ? button("binding-start", "配置办理", "pencil", "small") : ""}</div></section>
			${renderBusinessActions(h)}`;
		const error = model.problem(getEditor(), node);
		return `<section class="section"><div class="section-header"><h3>节点办理</h3>${badge("表单操作项", "teal")}</div>
			<form id="nodeBinding">
				<div class="binding-fields">
					${field("节点名称", `<input name="nodeName" value="${esc(node.name)}" maxlength="30" placeholder="请输入节点名称">`, false, true)}
					<div class="form-field"><span><i class="required">*</i>办理端</span><div class="check-group">${choices("client", model.clients, h.client)}</div></div>
					<div class="form-field"><span><i class="required">*</i>关联表单</span><div class="inline"><select aria-label="关联表单" name="formId">${options(model.forms, h.formId, "请选择关联表单")}</select>${button("binding-form", "查看表单", "eye", "small", h.formId ? "" : "disabled")}</div></div>
					${field("操作名称", `<input name="operationName" value="${esc(h.name)}" maxlength="40" placeholder="请输入操作名称">`, false, true)}
				</div>
				<div class="binding-states"><span><i class="required">*</i>可办理状态</span><div class="check-group">${checks("states", statuses, h.states) || '<span class="muted">暂无可办理状态</span>'}</div></div>
				<div class="section-header"><h3>流转规则</h3><span class="muted">${h.rules.length} 条</span><span class="spacer"></span>${button("binding-add", "添加规则", "plus", "small")}</div>
				<div class="table-scroll"><table class="data-table binding-rules"><thead><tr><th>表单结果</th><th>来源状态</th><th>目标节点 / 目标状态</th><th>操作</th></tr></thead>
					<tbody>${h.rules.map((rule, i) => renderRule(node, rule, i)).join("")}</tbody></table></div>
				<div class="field-error" id="bindingError" role="alert"${error ? "" : " hidden"}>${esc(error)}</div>
			</form>
		</section>
		${renderBusinessActions(h)}
		`;
	}

	function renderBusinessActions(h) {
		const selected = h.relatedBusinesses || [];
		return `<section class="section business-actions" data-testid="related-businesses"><div class="section-header">
			<h3>关联业务</h3><span class="muted">按履约节点配置</span>
		</div>
		<p class="section-help">关联业务独立于节点办理，不推进履约流程。</p>
		<div class="action-option-grid">${model.relatedBusinesses.map(item => `
			<label class="action-option${selected.includes(item.id) ? " selected" : ""}">
				<input type="checkbox" name="relatedBusinesses" value="${esc(item.id)}"${selected.includes(item.id) ? " checked" : ""}>
				<span><strong>${esc(item.name)}</strong><small>${esc(item.description)}</small><em>${esc(item.page)}</em></span>
			</label>`).join("")}
		</div>
		<p class="action-scope">发起入口按当前节点、页面范围和权限展示；已关联记录在详情中可继续查看。</p>
	</section>`;
	}

	function renderRule(node, result, i) {
		const h = node.handling;
		const statuses = node.statuses.filter(item => h.states.includes(item.id));
		return `<tr data-rule="${i}">
			<td><input name="result" aria-label="表单结果${i+1}" value="${esc(result.name)}" maxlength="30" placeholder="请输入表单结果">
				${result.condition ? `<div class="muted">${esc(result.condition)}</div>` : ""}</td>
			<td><div class="check-group">${checks("sources", statuses, model.sources(h, result)) || "—"}</div></td>
			<td>${result.transitions.map((target, j) => `<div class="binding-target" data-target="${j}">
				<select name="targetNode" aria-label="目标节点${i+1}-${j+1}">${options(getEditor().nodes, target.nodeId, "请选择目标节点")}</select>
				${icon("arrow-right")}<select name="targetState" aria-label="目标状态${i+1}-${j+1}">${options(getNode(target.nodeId)?.statuses || [], target.statusId, "请选择目标状态")}</select>
				${j ? iconButton("binding-drop-target", "移除目标", "x") : iconButton("binding-add-target", "添加目标", "plus")}</div>`).join("")}</td>
			<td>${iconButton("binding-remove", "删除规则", "trash-2")}</td>
		</tr>`;
	}

	function updateSummary(node) {
		const h = node.handling;
		const error = model.problem(getEditor(), node);
		const alert = document.getElementById("bindingError");
		alert.hidden = !error;
		alert.textContent = error;
		document.querySelector(".node-detail h2").textContent = node.name || "未命名节点";
		document.querySelector(".node-item.selected strong").textContent = node.name || "未命名节点";
		document.querySelector(".node-item.selected .node-meta").textContent = `${h.client} · ${h.name || "待配置"}`;
		document.querySelectorAll("[data-entry-state]").forEach(cell => {
			cell.textContent = h.states.includes(cell.dataset.entryState) ? h.name : "—";
		});
	}

	document.addEventListener("input", event => {
		const input = event.target;
		if (input.closest("#bindingRuntime")) document.getElementById("modalError")?.remove();
		if (!input.closest("#nodeBinding") || input.type !== "text") return;
		const node = selected();
		if (input.name === "nodeName") node.name = input.value.trim();
		if (input.name === "operationName") node.handling.name = input.value.trim();
		if (input.name === "result") node.handling.rules[input.closest("tr").dataset.rule].name = input.value.trim();
		api.setDirty();
		updateSummary(node);
	});

	document.addEventListener("change", event => {
		const input = event.target;
		if (input.name === "relatedBusinesses" && input.closest('[data-testid="related-businesses"]')) {
			api.mutate(() => model.toggleRelatedBusiness(selected().handling, input.value));
			return;
		}
		if (input.closest("#nodeBinding")) {
			const node = selected();
			const h = node.handling;
			const row = input.closest("[data-rule]");
			const result = h.rules[row?.dataset.rule];
			const target = result?.transitions[input.closest("[data-target]")?.dataset.target];
			const checked = root => [...root.querySelectorAll(`[name="${input.name}"]:checked`)].map(item => item.value);
			if (input.type === "text") {
				if (input.name === "nodeName") document.querySelectorAll('[name="targetNode"] option').forEach(option => {
					if (option.value === node.id) option.textContent = node.name;
				});
				return;
			}
			api.mutate(() => {
				switch (input.name) {
					case "client": h.client = input.value; break;
					case "formId": h.formId = input.value; break;
					case "states":
						h.states = checked(input.form);
						for (const result of h.rules) {
							if (result.sources) result.sources = result.sources.filter(id => h.states.includes(id));
						}
						break;
					case "sources":
						result.sources = checked(row);
						if (result.sources.length === h.states.length) delete result.sources;
						break;
					case "targetNode":
						target.nodeId = input.value;
						target.statusId = input.value ? model.initial(getNode(input.value)) : "";
						break;
					case "targetState": target.statusId = input.value; break;
				}
			});
		} else if (input.closest("#bindingPreview")) {
			if (input.name === "current") {
				test.node = getNode(input.value);
				test.status = model.initial(test.node);
				test.client = test.node.handling?.client || test.client;
			} else if (input.name === "status") test.status = input.value;
			else if (input.name === "previewClient") test.client = input.value;
			renderPreview();
		}
	});

	let test;
	function preview(node) {
		if (!node) return api.toast("请先添加流程节点", "error");
		test = { node, client: node.handling?.client || "管理后台", status: model.initial(node), logs: [], values: {} };
		renderPreview();
	}

	function renderPreview() {
		const { node, client, status, logs } = test;
		const allowed = model.available(node, status, client);
		const error = model.problem(getEditor(), node);
		api.showModal("预览办理", `<form id="bindingPreview" class="form-grid">
			${field("当前节点", `<select name="current">${options(getEditor().nodes, node.id)}</select>`)}
			${field("当前状态", `<select name="status">${options(node.statuses, status, "未开始")}</select>`)}
			<div class="form-field full"><span>办理端</span><div class="check-group">${choices("previewClient", model.clients, client)}</div></div>
			</form><hr><div class="section-header"><h3>办理入口</h3><span class="spacer"></span>
			${allowed && !error ? button("binding-run", node.handling.name, "file-text", "primary") : `<span class="muted">${esc(allowed ? error : "当前无可办理表单")}</span>`}</div>
			<hr><h3>办理记录</h3><div class="binding-history">${logs.slice().reverse().map(log => `<p>${esc(log)}</p>`).join("") || '<span class="muted">暂无办理记录</span>'}</div>`,
			`${button("binding-reset", "重置", "rotate-ccw")}${button("close-modal", "关闭")}`, { kind: "binding-preview" }, "wide");
	}

	function openForm() {
		const { node, status, client } = test;
		if (!model.available(node, status, client)) return;
		const h = node.handling;
		const form = api.form(h.formId);
		const values = test.values[node.id] || {};
		const mail = h.formId === "mail-confirmation" && test.values["es-client-mail"];
		const summary = mail ? `<div class="detail-meta">${Object.entries(mail).map(([label, value]) => `<span>${esc(label)} <b>${esc(value)}</b></span>`).join("")}</div>` : "";
		const buttons = h.rules.map((result, i) => model.sources(h, result).includes(status)
			? button("binding-submit", result.name, "", /驳回|异常|失败/.test(result.name) ? "danger" : "primary", `data-index="${i}"`) : "").join("");
		const fields = form.fields.map(item => {
			const value = esc(values[item.label] || "");
			const label = esc(item.label);
			const control = item.type === "多行文本" ? `<textarea name="${label}">${value}</textarea>`
				: `<input type="${item.type === "日期" ? "date" : "text"}" name="${label}" value="${value}" placeholder="请输入${label}">`;
			return field(item.label, control, item.type === "多行文本", item.required);
		}).join("");
		api.showModal(h.name, `<div class="detail-meta"><b>${esc(form.name)}</b>${badge(client, "teal")}</div>${summary}<form id="bindingRuntime" class="form-grid">${fields}</form>`,
			`${button("close-modal", "取消")}${button("binding-draft", "保存草稿", "save")}${buttons}`,
			{ kind: "binding-runtime" }, "wide", true);
	}

	function submit(index) {
		const { node, status, client } = test;
		const h = node.handling;
		const result = h.rules[index];
		const form = api.form(h.formId);
		const values = Object.fromEntries(new FormData(document.getElementById("bindingRuntime")));
		if (!model.available(node, status, client) || (result && !model.sources(h, result).includes(status))) return api.modalError("当前节点状态已变化");
		if (result) {
			const exception = /失败|异常/.test(result.name);
			const missing = form.fields.find(item => {
				if (values[item.label]?.trim()) return false;
				if (exception) return /失败|异常/.test(item.label);
				return item.required || (/驳回/.test(result.name) && item.label === "驳回原因");
			});
			if (missing) return api.modalError(`请填写${missing.label}`);
			const target = result.transitions.find(change => change.nodeId !== node.id) || result.transitions[0];
			test.node = getNode(target.nodeId);
			test.status = target.statusId;
			const destination = test.node.statuses.find(item => item.id === test.status);
			test.logs.push(`${client} · ${node.name} / ${h.name} · ${result.name} → ${test.node.name} / ${destination.name}`);
		}
		test.values[node.id] = values;
		api.closeModal();
		renderPreview();
		api.toast(result ? "办理结果已提交" : "表单草稿已保存，节点未变化");
	}

	document.addEventListener("click", event => {
		const target = event.target.closest("[data-action^='binding-']");
		if (!target || target.disabled) return;
		const node = selected();
		const h = node.handling;
		const index = target.closest("[data-rule]")?.dataset.rule;
		switch (target.dataset.action) {
			case "binding-start": api.mutate(() => { node.handling = model.blank(node); }); break;
			case "binding-form": api.showForm(h.formId); break;
			case "binding-add": api.mutate(() => h.rules.push(model.rule("", "", ""))); break;
			case "binding-remove": api.mutate(() => h.rules.splice(index, 1)); break;
			case "binding-add-target": api.mutate(() => h.rules[index].transitions.push({ nodeId: "", statusId: "" })); break;
			case "binding-drop-target": api.mutate(() => h.rules[index].transitions.splice(target.closest("[data-target]").dataset.target, 1)); break;
			case "binding-run": openForm(); break;
			case "binding-reset": preview(node); break;
			case "binding-draft": submit(); break;
			case "binding-submit": submit(target.dataset.index); break;
		}
	});
	window.FlowOperationEditor = { render, preview };
})();
