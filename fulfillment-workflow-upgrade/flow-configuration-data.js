(() => {
	"use strict";

	const operationTypes = ["表单操作项", "流转操作项", "关联单据操作项"];
	const copy = value => JSON.parse(JSON.stringify(value));
	const state = (id, name, initial = false, terminal = false) => ({ id, name, initial, terminal });
	const target = (nodeId, statusId) => ({ nodeId, statusId });
	const operation = (id, name, type, roles, states, formId, result, transitions = [], condition = "") => ({
		id, name, type, roles, states, formId, result, transitions, condition
	});

	// 节点及状态取自德国 3.2；规则仅记录已有明确依据的状态变化。
	function germanNodes(prefix) {
		const id = suffix => `${prefix}-${suffix}`;
		const op = (suffix, name, type, roles, states, formId, result, transitions, condition) =>
			operation(id(suffix), name, type, roles, states.map(id), formId, result, transitions, condition);
		const next = (node, status) => target(id(node), id(status));
		return [
			{
				id: id("submit"), name: "提交资料", stageId: id("preparation"), object: "注册资料", role: "客户",
				statuses: [
					state(id("submit-pending"), "待提交", true),
					state(id("submit-submitted"), "已提交", false, true),
					state(id("submit-rejected"), "已驳回")
				],
				operations: [
					op("view-material", "查看资料", "表单操作项", ["客户", "审核人员"], ["submit-pending", "submit-submitted", "submit-rejected"], "vat-registration", "查看本单注册资料"),
					op("edit-material", "编辑资料", "表单操作项", ["客户"], ["submit-pending", "submit-rejected"], "vat-registration", "保存本单资料；被驳回时按允许修改的字段维护"),
					op("submit-material", "提交资料", "流转操作项", ["客户"], ["submit-pending", "submit-rejected"], "vat-registration", "资料校验通过并提交成功", [
						next("submit", "submit-submitted"), next("review", "review-pending")
					]),
					op("create-ticket", "发起工单", "关联单据操作项", ["履约专员"], ["submit-pending", "submit-submitted", "submit-rejected"], "ticket-application", "创建工单并关联当前履约单")
				]
			},
			{
				id: id("review"), name: "审核", stageId: id("preparation"), object: "注册资料", role: "审核人员",
				statuses: [
					state(id("review-pending"), "待审核", true),
					state(id("review-approved"), "已通过", false, true),
					state(id("review-rejected"), "已驳回")
				],
				operations: [
					op("review-view", "查看资料", "表单操作项", ["审核人员"], ["review-pending", "review-approved", "review-rejected"], "vat-registration", "查看提交版本及审核依据"),
					op("review-approve", "审核通过", "流转操作项", ["审核人员"], ["review-pending"], "review-result", "首次资料审核通过", [
						next("review", "review-approved"), next("make", "make-pending")
					], "首次资料审核通过"),
					op("review-reject", "审核驳回", "流转操作项", ["审核人员"], ["review-pending"], "review-result", "记录错误字段和驳回原因，退回客户补充", [
						next("review", "review-rejected"), next("submit", "submit-rejected")
					]),
					op("review-resubmit", "重新提交审核", "流转操作项", ["审核人员"], ["review-rejected"], "review-result", "审核人员修改后重新送审", [
						next("review", "review-pending")
					])
				]
			},
			{
				id: id("make"), name: "制单", stageId: id("production"), object: "资料包", role: "制作＆递交专员",
				statuses: [
					state(id("make-pending"), "待制单", true),
					state(id("make-review"), "待复核"),
					state(id("make-done"), "制单完成", false, true),
					state(id("make-rejected"), "已驳回")
				],
				operations: [
					op("make-package", "制作资料包", "流转操作项", ["制作＆递交专员"], ["make-pending"], "", "资料包制作成功", [
						next("make", "make-review")
					]),
					op("upload-package", "上传完成资料包", "流转操作项", ["制作＆递交专员"], ["make-pending"], "package-upload", "资料包上传完成", [
						next("make", "make-review")
					]),
					op("preview-package", "预览资料包", "表单操作项", ["制作＆递交专员", "审核人员"], ["make-review", "make-done", "make-rejected"], "package-review", "查看本单实际采用方案生成的资料包"),
					op("package-review-pass", "复核通过", "流转操作项", ["制作＆递交专员"], ["make-review"], "package-review", "资料包复核通过", [
						next("make", "make-done"), next("delivery", "delivery-pending")
					]),
					op("package-review-reject", "复核驳回", "流转操作项", ["制作＆递交专员"], ["make-review"], "package-review", "记录资料包问题并退回调整", [
						next("make", "make-rejected")
					]),
					op("adjust-package", "调整资料包", "表单操作项", ["制作＆递交专员"], ["make-rejected"], "package-upload", "更换或修订资料包文件"),
					op("confirm-package", "确认资料包可用", "流转操作项", ["制作＆递交专员"], ["make-rejected"], "package-review", "调整后的资料包确认可用", [
						next("make", "make-done"), next("delivery", "delivery-pending")
					])
				]
			},
			{
				id: id("delivery"), name: "递交资料", stageId: id("production"), object: "资料包", role: "制作＆递交专员",
				statuses: [
					state(id("delivery-pending"), "待递交", true),
					state(id("delivery-done"), "已递交", false, true)
				],
				operations: [
					op("link-accountant", "关联会计师", "表单操作项", ["制作＆递交专员"], ["delivery-pending"], "accountant-selection", "保存当前履约单的会计师关联"),
					op("delivery-api", "API递交", "流转操作项", ["制作＆递交专员"], ["delivery-pending"], "", "确认 API 递交成功", [
						next("delivery", "delivery-done")
					], "自营非欧盟公司，且取得 API 递交成功结果"),
					op("delivery-email", "手动邮件递交", "流转操作项", ["制作＆递交专员"], ["delivery-pending"], "delivery-receipt", "确认邮件递交成功", [
						next("delivery", "delivery-done")
					]),
					op("delivery-result", "查看递交结果", "表单操作项", ["制作＆递交专员", "履约专员"], ["delivery-done"], "delivery-receipt", "查看本次递交回执和记录")
				]
			},
			{
				id: id("registration"), name: "注册", stageId: id("registration-stage"), object: "注册申请", role: "履约专员",
				statuses: [
					state(id("registration-pending"), "待注册", true),
					state(id("registration-done"), "已注册", false, true),
					state(id("registration-failed"), "API注册失败")
				],
				operations: [
					op("registration-receipt", "查看回执", "表单操作项", ["履约专员"], ["registration-pending", "registration-done", "registration-failed"], "delivery-receipt", "查看 API 回执或邮件处理结果"),
					op("registration-confirm", "确认注册成功", "流转操作项", ["履约专员"], ["registration-pending", "registration-failed"], "registration-result", "已取得注册成功的确认依据", [
						next("registration", "registration-done")
					], "取得注册成功的确认依据")
				]
			},
			{
				id: id("number"), name: "下号", stageId: id("registration-stage"), object: "下号结果", role: "履约专员",
				statuses: [
					state(id("number-pending"), "待下号", true),
					state(id("number-exception"), "下号异常"),
					state(id("number-partial"), "部分下号"),
					state(id("number-done"), "已下号", false, true)
				],
				operations: [
					op("number-view", "查看税号信息", "表单操作项", ["履约专员"], ["number-pending", "number-exception", "number-partial", "number-done"], "tax-number-result", "查看本单税号、证书及下号结果"),
					op("number-record-partial", "录入下号信息", "流转操作项", ["履约专员"], ["number-pending", "number-exception"], "tax-number-result", "已取得部分下号结果，尚未满足全部完成条件", [
						next("number", "number-partial")
					], "已取得部分下号结果，尚未满足全部完成条件"),
					op("number-certificate", "补充证书", "流转操作项", ["履约专员"], ["number-partial"], "tax-number-result", "补齐要求的下号结果，满足全部完成条件", [
						next("number", "number-done")
					], "补齐要求的下号结果，满足全部完成条件"),
					op("number-ticket", "发起工单", "关联单据操作项", ["履约专员"], ["number-pending", "number-exception", "number-partial"], "ticket-application", "创建协同工单并关联当前履约单")
				]
			}
		];
	}

	function baseFlow(id, prefix, name, country, packages) {
		return {
			id, name, countries: [country], categories: ["VAT"], types: ["注册"], document: "履约单", domain: "服务",
			version: "V1.0", status: "已发布", owner: "李晨浩", updatedAt: "2026-11-24 10:30:00",
			inFlight: 0, memo: "", demo: true,
			stages: [
				{ id: `${prefix}-preparation`, name: "资料准备" },
				{ id: `${prefix}-production`, name: "资料制作与递交" },
				{ id: `${prefix}-registration-stage`, name: "注册与下号" }
			],
			nodes: germanNodes(prefix), packageIds: packages,
			productNames: [`${country}VAT注册+申报`]
		};
	}

	const germany = baseFlow("2700", "de", "德国VAT注册流程", "德国", ["de-standard", "de-supplement"]);
	germany.memo = "德国VAT注册";
	germany.inFlight = 128;
	// 新模式只应用于德国；其他国家继续保留各自已有的配置。
	function newGermanNodes() {
		const id = suffix => `de-${suffix}`;
		const next = (node, status) => target(id(node), id(status));
		const op = (node, suffix, name, type, roles, states, formId, objectType, capability, extra = {}) => ({
			...operation(id(suffix), name, type, roles, states.map(id), formId, "", []),
			definitionId: `definition-${suffix}`, objectType, capability,
			lifecycle: "status", ruleNodeId: id(node),
			clients: ["管理后台"], dataPolicy: capability === "view" ? "currentConfirmed" : "roundDraft",
			dataCondition: "none", taskRequired: capability !== "view", ...extra
		});
		const viewMaterials = node => op(node, `view-material-${node}`, "查看资料", "表单操作项",
			["客户", "审核人员", "制作＆递交专员", "履约专员"], [], "vat-registration", "注册资料", "view", {
				definitionId: "definition-view-registration-material", lifecycle: "left", ruleNodeId: id("submit"),
				requiredResult: "资料已提交",
				dataCondition: "exists", clients: ["管理后台", "客户端"]
			});
		const viewPackage = node => op(node, `view-package-${node}`, "预览资料包", "表单操作项",
			["制作＆递交专员", "审核人员", "履约专员"], [], "package-upload", "资料包", "view", {
				definitionId: "definition-view-registration-package", lifecycle: "left", ruleNodeId: id("make"),
				requiredResult: "资料包已提交",
				dataCondition: "exists"
			});
		return [
			{
				id: id("submit"), name: "提交资料", stageId: id("submit-stage"), object: "注册资料", role: "客户",
				successResult: "资料已提交",
				statuses: [state(id("submit-pending"), "待提交", true), state(id("submit-rejected"), "已驳回")],
				operations: [
					viewMaterials("submit"),
					op("submit", "edit-material", "编辑资料", "表单操作项", ["客户"], ["submit-pending", "submit-rejected"],
						"vat-registration", "注册资料", "edit", { result: "保存本轮资料草稿，不推进流程" }),
					op("submit", "submit-material", "提交资料", "流转操作项", ["客户"], ["submit-pending", "submit-rejected"],
						"vat-registration", "注册资料", "transition", {
							result: "确认本轮提交版本并进入待审核", outcomeCode: "资料已提交", confirmObject: true,
							transitions: [next("review", "review-pending")]
						}),
					op("submit", "create-ticket", "发起工单", "关联单据操作项", ["履约专员"], [],
						"ticket-application", "工单", "relate", {
							definitionId: "definition-create-ticket", lifecycle: "always",
							taskRequired: false, targetDocument: "工单", relationMode: "创建并关联",
							result: "创建工单并关联当前履约单"
						})
				]
			},
			{
				id: id("review"), name: "审核", stageId: id("review-stage"), object: "注册资料", role: "审核人员",
				successResult: "审核通过",
				statuses: [state(id("review-pending"), "待审核", true)],
				operations: [
					op("review", "review-approve", "审核通过", "流转操作项", ["审核人员"], ["review-pending"],
						"review-result", "资料审核记录", "transition", {
							result: "记录审核通过并进入待制单；示例采用无需二审分支",
							outcomeCode: "审核通过", confirmObject: true, transitions: [next("make", "make-pending")],
							pendingDecision: "二审适用范围及返工后的二审规则待确认"
						}),
					op("review", "review-reject", "审核驳回", "流转操作项", ["审核人员"], ["review-pending"],
						"review-result", "资料审核记录", "transition", {
							result: "保存驳回原因并退回客户补充资料", outcomeCode: "审核驳回",
							transitions: [next("submit", "submit-rejected")]
						})
				]
			},
			{
				id: id("make"), name: "制单", stageId: id("make-stage"), object: "资料包", role: "制作＆递交专员",
				successResult: "资料包已提交",
				statuses: [state(id("make-pending"), "待制单", true)],
				operations: [
					viewPackage("make"),
					op("make", "edit-package", "维护资料包", "表单操作项", ["制作＆递交专员"], ["make-pending"],
						"package-upload", "资料包", "edit", { result: "保存本轮资料包草稿，不推进流程" }),
					op("make", "upload-package", "上传完整资料包", "流转操作项", ["制作＆递交专员"], ["make-pending"],
						"package-upload", "资料包", "transition", {
							result: "确认资料包版本并进入资料包复核", outcomeCode: "资料包已提交", confirmObject: true,
							transitions: [next("package-review", "package-review-pending")]
						})
				]
			},
			{
				id: id("package-review"), name: "资料包复核", stageId: id("make-stage"), object: "资料包", role: "审核人员",
				successResult: "资料包复核通过",
				statuses: [state(id("package-review-pending"), "待复核资料包", true)],
				operations: [
					op("package-review", "package-review-pass", "复核资料包通过", "流转操作项", ["审核人员"],
						["package-review-pending"], "package-review", "资料包复核记录", "transition", {
							result: "记录当前资料包复核结果并进入资料包质检", outcomeCode: "资料包复核通过",
							confirmObject: true, transitions: [next("package-quality", "package-quality-pending")]
						}),
					op("package-review", "package-review-reject", "复核资料包驳回", "流转操作项", ["审核人员"],
						["package-review-pending"], "package-review", "资料包复核记录", "transition", {
							result: "记录问题并退回制单，重新上传后再次复核", outcomeCode: "资料包复核驳回",
							transitions: [next("make", "make-pending")]
						})
				]
			},
			{
				id: id("package-quality"), name: "资料包质检", stageId: id("make-stage"), object: "资料包", role: "履约专员",
				successResult: "制单完成",
				statuses: [state(id("package-quality-pending"), "待质检", true)],
				operations: [
					op("package-quality", "package-quality-pass", "质检通过", "流转操作项", ["履约专员"],
						["package-quality-pending"], "package-quality-result", "资料包质检记录", "transition", {
							result: "记录质检通过及制单完成结果，进入待递交", outcomeCode: "制单完成",
							confirmObject: true, transitions: [next("delivery", "delivery-pending")]
						})
				]
			},
			{
				id: id("delivery"), name: "递交资料", stageId: id("delivery-stage"), object: "递交记录", role: "制作＆递交专员",
				successResult: "递交成功",
				statuses: [state(id("delivery-pending"), "待递交", true)],
				operations: [
					op("delivery", "link-accountant", "关联会计师", "表单操作项", ["制作＆递交专员"], ["delivery-pending"],
						"accountant-selection", "会计师关联", "edit", { result: "保存当前履约单的会计师关联" }),
					op("delivery", "confirm-delivery", "确认递交", "流转操作项", ["制作＆递交专员"], ["delivery-pending"],
						"delivery-receipt", "递交记录", "transition", {
							result: "确认递交成功依据及资料包版本，进入待注册", outcomeCode: "递交成功",
							confirmObject: true, transitions: [next("registration", "registration-pending")],
							pendingDecision: "请求受理、结果不明与明确递交成功的判据待确认"
						})
				]
			},
			{
				id: id("registration"), name: "注册", stageId: id("registration-stage"), object: "注册申请", role: "履约专员",
				successResult: "注册成功",
				statuses: [state(id("registration-pending"), "待注册", true), state(id("registration-failed"), "注册失败")],
				operations: [
					op("registration", "view-delivery", "查看递交结果", "表单操作项", ["履约专员"], [],
						"delivery-receipt", "递交记录", "view", {
							lifecycle: "left", ruleNodeId: id("delivery"), requiredResult: "递交成功",
							dataCondition: "confirmed"
						}),
					op("registration", "edit-registration-receipt", "录入注册回执", "表单操作项", ["履约专员"],
						["registration-pending"], "registration-receipt", "注册回执", "edit", {
							result: "保存本轮注册回执草稿，不确认注册、不推进流程"
						}),
					op("registration", "view-registration-receipt", "查看注册回执", "表单操作项", ["履约专员", "客户"], [],
						"registration-receipt", "注册回执", "view", {
							lifecycle: "left", requiredResult: "注册成功",
							dataCondition: "confirmed", dataPolicy: "currentConfirmed", clients: ["管理后台", "客户端"],
							result: "查看当前有效的已确认注册回执，后续节点持续可用"
						}),
					op("registration", "registration-confirm", "确认注册", "流转操作项", ["履约专员"],
						["registration-pending"], "registration-receipt", "注册回执", "transition", {
							result: "确认回执版本及注册成功依据，进入待下号", outcomeCode: "注册成功",
							dataCondition: "exists",
							confirmObject: true, transitions: [next("number", "number-pending")]
						}),
					op("registration", "registration-failure", "记录注册失败", "流转操作项", ["履约专员"],
						["registration-pending"], "registration-failure", "注册失败记录", "transition", {
							result: "记录明确失败原因及依据，进入注册失败；查询失败不等于注册失败",
							outcomeCode: "注册失败", transitions: [next("registration", "registration-failed")],
							pendingDecision: "人工确认与接口回执优先级、更换提交及重新审核规则待确认"
						})
				]
			},
			{
				id: id("number"), name: "下号", stageId: id("number-stage"), object: "下号结果", role: "履约专员",
				successResult: "下号结果齐备",
				statuses: [
					state(id("number-pending"), "待下号", true), state(id("number-partial"), "部分下号"),
					state(id("number-exception"), "下号异常")
				],
				operations: [
					op("number", "edit-tax-number", "录入税号", "表单操作项", ["履约专员"],
						["number-pending", "number-partial"], "tax-number-result", "下号结果", "edit", {
							result: "保存本轮税号资料，不自动解除异常或完成下号"
						}),
					op("number", "number-record-partial", "提交部分下号结果", "流转操作项", ["履约专员"],
						["number-pending"], "tax-number-result", "下号结果", "transition", {
							result: "保存已取得的部分结果，继续等待其他必备结果", outcomeCode: "部分下号",
							transitions: [next("number", "number-partial")]
						}),
					op("number", "number-submit-complete", "提交完整下号结果", "流转操作项", ["履约专员"],
						["number-pending", "number-partial"], "tax-number-result", "下号结果", "transition", {
							result: "确认结果齐备并进入税号质检，不直接完成下号", outcomeCode: "下号结果齐备",
							confirmObject: true, transitions: [next("tax-quality", "tax-quality-pending")],
							pendingDecision: "德国 VAT、欧盟税号及证书等具体必备项和完整判据待确认"
						}),
					op("number", "number-record-exception", "记录下号异常", "流转操作项", ["履约专员"],
						["number-pending", "number-partial"], "number-exception-result", "下号异常记录", "transition", {
							result: "记录明确异常原因及依据，停止自动推进", outcomeCode: "下号异常",
							transitions: [next("number", "number-exception")]
						})
				]
			},
			{
				id: id("tax-quality"), name: "税号质检", stageId: id("number-stage"), object: "下号结果", role: "履约专员",
				successResult: "税号质检通过",
				statuses: [state(id("tax-quality-pending"), "待税号质检", true)],
				operations: [
					op("tax-quality", "view-tax-number", "查看税号", "表单操作项", ["履约专员"], [],
						"tax-number-result", "下号结果", "view", {
							lifecycle: "left", ruleNodeId: id("number"), requiredResult: "下号结果齐备",
							dataCondition: "confirmed"
						}),
					op("tax-quality", "tax-quality-pass", "税号质检通过", "流转操作项", ["履约专员"],
						["tax-quality-pending"], "tax-quality-result", "税号质检记录", "transition", {
							result: "确认税号及必备结果准确完整，进入已下号", outcomeCode: "税号质检通过",
							confirmObject: true, transitions: [next("completed", "number-done")]
						})
				]
			},
			{
				id: id("completed"), name: "下号完成", stageId: id("number-stage"), object: "下号结果", role: "履约专员",
				successResult: "下号完成",
				statuses: [state(id("number-done"), "已下号", true, true)],
				operations: [
					op("completed", "view-final-tax-number", "查看税号", "表单操作项", ["履约专员", "客户"], [],
						"tax-number-result", "下号结果", "view", {
							definitionId: "definition-view-tax-number", lifecycle: "left", ruleNodeId: id("tax-quality"),
							requiredResult: "税号质检通过", dataCondition: "confirmed",
							clients: ["管理后台", "客户端"]
						}),
					op("completed", "view-tax-quality-record", "查看税号质检记录", "表单操作项", ["履约专员"], [],
						"tax-quality-result", "税号质检记录", "view", {
							lifecycle: "left", ruleNodeId: id("tax-quality"), requiredResult: "税号质检通过",
							dataCondition: "confirmed"
						})
				]
			}
		];
	}
	germany.operationModelVersion = 2;
	germany.memo = "德国VAT新模式：单一当前状态，办理结果留历史，复核与质检独立待办";
	germany.stages = [
		{ id: "de-submit-stage", name: "提交资料" }, { id: "de-review-stage", name: "审核" },
		{ id: "de-make-stage", name: "制单" }, { id: "de-delivery-stage", name: "递交资料" },
		{ id: "de-registration-stage", name: "注册" }, { id: "de-number-stage", name: "下号" }
	];
	germany.nodes = newGermanNodes();
	germany.pendingDecisions = [
		"二审适用范围、返工后是否重新二审，以及交付驳回的发起节点与复审返回位置待确认。",
		"资料包复核和质检的责任分工、质检驳回分类及回退目标待确认，示例暂不开放质检驳回。",
		"递交成功、注册成功及失败的明确判据，人工确认与接口回执的优先级待确认。",
		"注册失败后的更换提交、资料修改所需重审或重制单规则待确认，示例暂不开放自动重试。",
		"下号完整判据、异常解除方式及税号质检驳回目标待确认，示例暂不开放异常解除与质检驳回。"
	];
	const uk = baseFlow("demo-uk", "uk", "英国VAT注册流程", "英国", ["uk-standard", "uk-supplement"]);
	uk.memo = "英国VAT注册";
	uk.inFlight = 86;

	const spain = baseFlow("2680", "es", "西班牙VAT注册流程", "西班牙", ["es-standard", "es-supplement"]);
	spain.inFlight = 52;
	spain.memo = "西班牙VAT注册";
	spain.stages = [
		{ id: "es-preparation", name: "资料准备" },
		{ id: "es-production", name: "资料制作" },
		{ id: "es-mail-stage", name: "邮寄与海牙认证" },
		{ id: "es-registration-stage", name: "注册与下号" }
	];
	spain.nodes = spain.nodes.slice(0, 3);
	// 西班牙制单后的流转尚未确认，不沿用德国的递交资料节点。
	spain.nodes[2].operations.forEach(item => {
		item.transitions = item.transitions.filter(change => change.nodeId !== "es-delivery");
	});
	const spanishNode = (id, name, stageId, object, role, names, completed) => ({
		id, name, stageId, object, role,
		statuses: names.map((name, index) => state(`${id}-status-${index + 1}`, name, index === 0, completed === name)),
		operations: []
	});
	spain.nodes.push(
		spanishNode("es-client-mail", "客户邮寄", "es-mail-stage", "客户邮寄记录", "客户", ["客户待邮寄", "邮寄中", "已确认", "已驳回"], "已确认"),
		spanishNode("es-apostille", "香港海牙", "es-mail-stage", "海牙认证记录", "履约专员", ["海牙待邮寄", "认证中", "认证成功", "认证失败"], "认证成功"),
		spanishNode("es-registration", "注册", "es-registration-stage", "注册申请", "履约专员", ["西班牙待邮寄", "邮寄中", "官方翻译中", "待注册法人税号", "法人税号注册中"], ""),
		spanishNode("es-number", "下号", "es-registration-stage", "下号结果", "履约专员", ["本土税号待注册", "本土税号注册中", "电子签申请中", "授信授权中", "已完成"], "已完成")
	);

	const listExample = (id, name, country) => ({
		id, name, countries: [country], categories: ["VAT"], types: ["注册"], document: "履约单", domain: "服务",
		version: "V1.0", status: "草稿", owner: "李晨浩", updatedAt: "2026-11-24 09:00:00",
		inFlight: 0, memo: "", demo: true, stages: [], nodes: [], packageIds: [],
		productNames: [`${country}VAT注册+申报`]
	});

	const forms = [
		{
			id: "vat-registration", name: "VAT注册资料", object: "注册资料",
			fields: [
				{ label: "公司名称", type: "单行文本", required: true },
				{ label: "统一社会信用代码", type: "单行文本", required: true },
				{ label: "公司注册地址", type: "地址", required: true },
				{ label: "法人姓名", type: "单行文本", required: true },
				{ label: "营业执照", type: "附件", required: true },
				{ label: "法人身份证明", type: "附件", required: true }
			]
		},
		{
			id: "review-result", name: "资料审核", object: "注册资料",
			fields: [
				{ label: "审核结果", type: "单选", required: true },
				{ label: "错误字段", type: "多选", required: false },
				{ label: "驳回原因", type: "多行文本", required: false }
			]
		},
		{
			id: "package-upload", name: "资料包文件", object: "资料包",
			fields: [
				{ label: "采用方案", type: "单选", required: true },
				{ label: "资料文件", type: "附件", required: true },
				{ label: "备注", type: "多行文本", required: false }
			]
		},
		{
			id: "package-review", name: "资料包复核", object: "资料包",
			fields: [
				{ label: "资料文件", type: "附件", required: true },
				{ label: "复核结果", type: "单选", required: true },
				{ label: "问题说明", type: "多行文本", required: false }
			]
		},
		{
			id: "accountant-selection", name: "会计师关联", object: "履约单",
			fields: [
				{ label: "会计师", type: "关联选择", required: true },
				{ label: "渠道", type: "单选", required: true }
			]
		},
		{
			id: "delivery-receipt", name: "递交记录", object: "递交记录",
			fields: [
				{ label: "递交方式", type: "单选", required: true },
				{ label: "递交时间", type: "日期时间", required: true },
				{ label: "递交回执", type: "附件", required: true }
			]
		},
		{
			id: "registration-result", name: "注册结果", object: "注册申请",
			fields: [
				{ label: "确认日期", type: "日期", required: true },
				{ label: "确认依据", type: "附件", required: true }
			]
		},
		{
			id: "registration-receipt", name: "注册回执", object: "注册回执",
			fields: [
				{ label: "注册回执编号", type: "单行文本", required: true },
				{ label: "回执日期", type: "日期", required: true },
				{ label: "注册回执文件", type: "附件", required: true },
				{ label: "备注", type: "多行文本", required: false }
			]
		},
		{
			id: "registration-failure", name: "注册失败依据", object: "注册失败记录",
			fields: [
				{ label: "失败原因", type: "多行文本", required: true },
				{ label: "失败回执", type: "附件", required: true }
			]
		},
		{
			id: "package-quality-result", name: "资料包质检", object: "资料包质检记录",
			fields: [
				{ label: "资料包版本", type: "单行文本", required: true },
				{ label: "质检结果", type: "单选", required: true },
				{ label: "质检说明", type: "多行文本", required: false }
			]
		},
		{
			id: "tax-quality-result", name: "税号质检", object: "税号质检记录",
			fields: [
				{ label: "下号结果版本", type: "单行文本", required: true },
				{ label: "质检结果", type: "单选", required: true },
				{ label: "质检说明", type: "多行文本", required: false }
			]
		},
		{
			id: "number-exception-result", name: "下号异常依据", object: "下号异常记录",
			fields: [
				{ label: "异常原因", type: "多行文本", required: true },
				{ label: "异常依据", type: "附件", required: true }
			]
		},
		{
			id: "tax-number-result", name: "下号信息", object: "下号结果",
			fields: [
				{ label: "税号", type: "单行文本", required: true },
				{ label: "税号生效日期", type: "日期", required: true },
				{ label: "税号证书", type: "附件", required: false },
				{ label: "下号日期", type: "日期", required: true }
			]
		},
		{
			id: "ticket-application", name: "工单申请", object: "工单",
			fields: [
				{ label: "工单类型", type: "单选", required: true },
				{ label: "问题描述", type: "多行文本", required: true },
				{ label: "附件", type: "附件", required: false }
			]
		},
		{
			id: "mail-record", name: "邮寄记录", object: "邮寄记录",
			fields: [
				{ label: "物流公司", type: "单行文本", required: true },
				{ label: "物流单号", type: "单行文本", required: true },
				{ label: "寄出日期", type: "日期", required: true }
			]
		}
	];

	// 模板文件及占位符为原型示例，具体来源映射需随正式资料包方案确认。
	const makePackage = (id, name, files) => ({
		id, name, version: "V1.0", files,
		placeholders: [
			{ key: "companyName", label: "公司名称", source: "注册资料.公司名称" },
			{ key: "companyAddress", label: "公司注册地址", source: "注册资料.公司注册地址" },
			{ key: "legalRepresentative", label: "法人姓名", source: "注册资料.法人姓名" }
		]
	});
	const packages = [
		makePackage("de-standard", "德国VAT注册标准资料包", ["注册申请表.docx", "税务授权书.docx", "营业执照.pdf"]),
		makePackage("de-supplement", "德国VAT注册补充资料包", ["注册申请表.docx", "补充材料清单.docx"]),
		makePackage("uk-standard", "英国VAT注册标准资料包", ["注册申请表.docx", "税务授权书.docx"]),
		makePackage("uk-supplement", "英国VAT注册补充资料包", ["注册申请表.docx", "补充材料清单.docx"]),
		makePackage("es-standard", "西班牙VAT注册标准资料包", ["注册申请表.docx", "授权书.docx", "邮寄材料清单.docx"]),
		makePackage("es-supplement", "西班牙VAT注册补充资料包", ["注册申请表.docx", "补充材料清单.docx"])
	];

	const seed = {
		flows: [
			germany,
			uk,
			spain,
			listExample("3", "法国VAT注册流程", "法国"),
			listExample("5", "波兰／捷克VAT注册流程", "波兰")
		],
		forms: copy(forms),
		packages: copy(packages),
		operationTypes: copy(operationTypes)
	};
	if (typeof window !== "undefined") window.FlowConfigSeed = seed;
	if (typeof module !== "undefined" && module.exports) module.exports = seed;
})();
