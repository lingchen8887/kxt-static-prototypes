(() => {
	"use strict";

	// 只转换静态原型的输入，原生示例继续使用共享的历史样本。
	const seed = window.FlowConfigSeed;
	const original = id => seed.forms.find(form => form.id === id);
	const forms = seed.forms.filter(form => !["ticket-application", "registration-failure", "number-exception-result"].includes(form.id)).map(form => {
		if (form.id === "mail-record") return { ...form, name: "邮寄信息表单" };
		if (form.id === "tax-number-result") return { ...form, fields: [...form.fields, ...optionalFields("number-exception-result")] };
		return form;
	});
	function optionalFields(id) {
		return original(id).fields.map(field => ({ ...field, required: false }));
	}
	forms.push({
		id: "accountant-receipt", name: "会计师关联及注册回执", object: "注册回执",
		fields: [...original("accountant-selection").fields, ...original("registration-receipt").fields, ...optionalFields("registration-failure")]
	}, {
		id: "mail-confirmation", name: "收件确认表单", object: "客户邮寄记录",
		fields: [{ label: "签收日期", type: "日期", required: false }, { label: "驳回原因", type: "多行文本", required: false }]
	});
	const clients = ["客户端", "管理后台"];
	const names = {
		submit: "填写资料", review: "审核资料", make: "维护资料包", "package-review": "复核资料包",
		"package-quality": "质检资料包", delivery: "确认递交", registration: "关联会计师",
		number: "录入税号", "tax-quality": "质检税号"
	};
	const resultNames = {
		"提交资料": "提交", "审核通过": "通过", "审核驳回": "驳回", "复核资料包通过": "通过",
		"复核资料包驳回": "驳回", "上传完整资料包": "提交", "确认注册": "确认回执"
	};
	const relatedBusinesses = [
		{ id: "allocation", name: "分单业务", page: "单据列表、单据详情", description: "关联分单记录；未分单时可分单，已分单时可变更。" },
		{ id: "ticket", name: "工单业务", page: "单据详情", description: "关联工单记录；在详情发起和查看工单。" }
	];
	const businessDefaults = {
		"de-submit": ["ticket"],
		"de-review": ["allocation", "ticket"],
		"de-make": ["allocation", "ticket"],
		"de-package-review": ["ticket"],
		"de-package-quality": ["ticket"],
		"de-delivery": ["allocation", "ticket"],
		"de-registration": ["allocation", "ticket"],
		"de-number": ["allocation", "ticket"],
		"de-tax-quality": ["ticket"]
	};
	const fromLegacyActions = actions => [
		...(actions.some(id => ["allocate", "change-allocation"].includes(id)) ? ["allocation"] : []),
		...(actions.some(id => ["create-ticket", "view-ticket"].includes(id)) ? ["ticket"] : [])
	];
	const rule = (name, nodeId, statusId) => ({ name, transitions: [{ nodeId, statusId }] });
	const initial = node => node.statuses.find(item => item.initial)?.id || "";
	const blank = node => ({
		client: node.role === "客户" ? "客户端" : "管理后台", formId: "", name: "",
		states: initial(node) ? [initial(node)] : [], rules: [rule("提交", "", "")],
		relatedBusinesses: (businessDefaults[node.id] || []).slice()
	});

	function upgradeMail(flow) {
		const mail = flow.nodes.find(node => node.id === "es-client-mail");
		if (!mail || flow.nodes.some(node => node.id === "es-mail-confirm")) return;
		const [pending, sent, received, rejected] = [1, 2, 3, 4].map(i => mail.statuses.find(item => item.id === `${mail.id}-status-${i}`));
		if (!pending || !sent || !received || !rejected) return;
		const confirmation = {
			id: "es-mail-confirm", name: "确认收件", stageId: mail.stageId, object: mail.object, role: "履约专员",
			statuses: [{ ...sent, initial: true }, { ...received, initial: false, terminal: true }],
			handling: {
				name: "核对邮寄信息", client: "管理后台", formId: "mail-confirmation", states: [sent.id],
				rules: [rule("确认收件", "es-mail-confirm", received.id), rule("驳回", mail.id, rejected.id)]
			}
		};
		mail.statuses = mail.statuses.filter(item => item !== sent && item !== received);
		mail.handling = {
			name: "填写邮寄信息", client: "客户端", formId: "mail-record", states: [pending.id, rejected.id],
			rules: [rule("提交", confirmation.id, sent.id)]
		};
		flow.nodes.splice(flow.nodes.indexOf(mail) + 1, 0, confirmation);
		for (const node of flow.nodes) {
			for (const result of node.handling?.rules || []) {
				for (const target of result.transitions) {
					if (target.nodeId === mail.id && [sent.id, received.id].includes(target.statusId)) target.nodeId = confirmation.id;
				}
				if (node.id === "es-make" && result.transitions.length === 1 && result.transitions[0].statusId === "es-make-done") {
					result.transitions.push({ nodeId: mail.id, statusId: pending.id });
				}
			}
		}
	}

	function normalize(flow) {
		if (!flow) return flow;
		if (flow.bindingVersion) {
			for (const node of flow.nodes || []) {
				const handling = node.handling;
				if (!handling) {
					if (businessDefaults[node.id]?.length) node.handling = { relatedBusinesses: businessDefaults[node.id].slice() };
					continue;
				}
				if (!Object.prototype.hasOwnProperty.call(handling, "relatedBusinesses")) {
					if (Array.isArray(handling.businessActions) || businessDefaults[node.id]) {
						handling.relatedBusinesses = Array.isArray(handling.businessActions)
							? fromLegacyActions(handling.businessActions) : businessDefaults[node.id].slice();
					}
				}
				delete handling.businessActions;
			}
			flow.bindingVersion = 2;
			return flow;
		}
		for (const node of flow.nodes) {
			const key = node.id.replace(/^(de|es|uk)-/, "");
			const legacy = (node.operations || []).map(item => {
				const definition = flow.operationDefinitions?.find(def => def.id === item.definitionId);
				return definition ? { ...item, name: definition.name, capability: definition.capability } : item;
			});
			const entries = legacy.filter(item => item.capability !== "view" && item.capability !== "relate" && !/^(查看|预览|下载|发起工单|分单|变更分单)/.test(item.name));
			const results = entries.filter(item => item.transitions?.length);
			const primary = [...results, ...entries].find(item => item.formId);
			if (key === "submit") {
				if (node.name === "提交资料") node.name = "上传资料";
				const status = node.statuses.find(item => item.name === "待提交");
				if (status) status.name = "待上传资料";
				const stage = flow.stages.find(item => item.id === node.stageId);
				if (stage?.name === "提交资料") stage.name = "上传资料";
			}
			const defaults = (businessDefaults[node.id] || []).slice();
			if (primary || results.length) {
				const states = node.statuses.filter(status => entries.some(item => item.states?.includes(status.id))).map(status => status.id);
				const rules = results.map(item => ({
					name: resultNames[item.name] || item.name, transitions: item.transitions,
					...(item.states?.length && !states.every(id => item.states.includes(id)) ? { sources: item.states } : {}),
					...(item.condition ? { condition: item.condition } : {})
				}));
				node.handling = {
					client: node.role === "客户" || primary?.clients?.length === 1 && primary.clients[0] === "客户端" ? "客户端" : "管理后台",
					name: names[key] || primary?.name || node.name,
					formId: key === "registration" ? "accountant-receipt" : primary?.formId || "",
					states, rules, relatedBusinesses: defaults
				};
			} else node.handling = defaults.length ? { relatedBusinesses: defaults } : null;
			delete node.operations;
		}
		upgradeMail(flow);
		delete flow.operationDefinitions;
		flow.bindingVersion = 2;
		return flow;
	}

	const sources = (handling, result) => handling.states.filter(id => !result.sources || result.sources.includes(id));
	const routes = flow => flow.nodes.flatMap(node => (node.handling?.rules || []).map(result => ({
		node, result, states: sources(node.handling, result)
	})));
	const available = (node, status, client) => node.handling?.client === client && node.handling.states.includes(status)
		&& node.statuses.some(item => item.id === status && !item.terminal);
	function problem(flow, node) {
		const h = node.handling;
		if (!node.name.trim()) return "请填写节点名称";
		if (!h) return "";
		if (!clients.includes(h.client)) return "请选择办理端";
		if (!forms.some(form => form.id === h.formId)) return "请选择关联表单";
		if (!h.name.trim()) return "请填写操作名称";
		if (!h.states.length) return "请至少选择一个可办理状态";
		if (h.states.some(id => !node.statuses.some(status => status.id === id && !status.terminal))) return "可办理状态必须是本节点的非完成状态";
		if (!h.rules.length) return "请至少添加一条流转规则";
		const labels = new Set();
		for (const result of h.rules) {
			if (!result.name.trim()) return "请填写表单结果";
			if (labels.has(result.name.trim())) return "表单结果不能重复";
			labels.add(result.name.trim());
			if (!sources(h, result).length) return `请为“${result.name}”选择有效的来源状态`;
			const targets = new Set();
			for (const change of result.transitions) {
				const destination = flow.nodes.find(item => item.id === change.nodeId);
				if (!destination?.statuses.some(item => item.id === change.statusId)) return `请为“${result.name}”选择目标节点和目标状态`;
				if (targets.has(destination.id)) return "同一结果不能为同一节点指定多个状态";
				targets.add(destination.id);
			}
			if (!targets.size) return "请选择流转目标";
		}
		if (h.states.some(id => !h.rules.some(result => sources(h, result).includes(id)))) return "每个可办理状态都需要对应的流转规则";
		return "";
	}

	function describe(flow, node) {
		const h = node.handling;
		if (!h) return "无人工办理";
		const label = (target, id) => target?.statuses.find(item => item.id === id)?.name || "待配置";
		const rules = h.rules.map(result => {
			const targets = result.transitions.map(change => {
				const target = flow.nodes.find(item => item.id === change.nodeId);
				return `${target?.name || "待配置"} / ${label(target, change.statusId)}`;
			});
			return `${result.name}（${sources(h, result).map(id => label(node, id)).join("、")}）→ ${targets.join("、")}${result.condition ? `，${result.condition}` : ""}`;
		});
		return [h.client, forms.find(form => form.id === h.formId)?.name, h.name, ...rules].join(" · ");
	}
	function toggleRelatedBusiness(handling, id) {
		if (!relatedBusinesses.some(item => item.id === id)) return;
		const values = new Set(handling.relatedBusinesses || []);
		if (values.has(id)) values.delete(id);
		else values.add(id);
		handling.relatedBusinesses = relatedBusinesses.filter(item => values.has(item.id)).map(item => item.id);
	}
	window.FlowOperationModel = {
		normalize, forms, clients, blank, initial, rule, routes, sources, available, problem, describe,
		relatedBusinesses, businessDefaults, toggleRelatedBusiness
	};
})();
