(() => {
	'use strict';

	const companies = [
		['yuanhang', '深圳市远航贸易有限公司', 'Shenzhen Yuanhang Trading Co., Ltd.', 'KXT-01028', '2018-06-12', '广东省深圳市南山区', '陈', '林', '1028'],
		['xinghai', '深圳市星海科技有限公司', 'Shenzhen Xinghai Technology Co., Ltd.', 'KXT-01036', '2020-03-18', '广东省深圳市龙岗区', '许', '周', '1036'],
		['chenguang', '广州辰光电子有限公司', 'Guangzhou Chenguang Electronics Co., Ltd.', 'KXT-01054', '2019-09-02', '广东省广州市番禺区', '梁', '张', '1054'],
		['jinlai', '深圳市锦来计算机有限公司', 'Shenzhen Jinlai Computing Co., Ltd.', 'KXT-01067', '2021-02-25', '广东省深圳市宝安区', '顾', '陆', '1067'],
		['yunfan', '宁波云帆贸易有限公司', 'Ningbo Yunfan Trading Co., Ltd.', 'KXT-01081', '2017-11-06', '浙江省宁波市鄞州区', '沈', '徐', '1081']
	].map(([id, name, english, code, registered, address, legal, contact, suffix]) => ({
		id, name, english, code, registered, address, region: '中国大陆', entityType: '有限责任公司',
		legal: `${legal}**`, contact: `${contact}**`, phone: `138 **** ${suffix}`, email: `${id.slice(0, 2)}***@example.invalid`,
		credit: `91************${suffix}`, documentType: '居民身份证', documentNo: `****************${suffix.slice(-2)}`
	}));
	const companyById = new Map(companies.map(company => [company.id, company]));

	const phases = [
		{name: '提交资料', states: ['待提交', '已驳回']},
		{name: '审核', states: ['待审核', '待二审', '已通过', '交付驳回']},
		{name: '制单', states: ['待制单', '待复核资料包', '待质检']},
		{name: '递交资料', states: ['待递交']},
		{name: '注册', states: ['待注册', '注册失败']},
		{name: '下号', states: ['待下号', '下号异常', '部分下号', '待税号质检', '已下号']}
	];
	const germanVatSteps = phases.map(phase => phase.name);
	const weeeSteps = ['提交资料', '资料审核', '递交申请', '交付结果'];
	const brandSteps = ['提交资料', '核对品牌', '办理追加', '交付结果'];
	const jinlaiBase = 'SV20260304000004000001';

	function order(fields) {
		return Object.assign({
			category: '基础服务', product: 'VAT', country: '德国', steps: germanVatSteps, parentId: null,
			uploadIndex: null, attention: '', periodStart: '', periodEnd: '', publicNote: ''
		}, fields);
	}

	const homeOrders = [
		['SV20261201165657002096', '德国VAT注册+申报', 'yuanhang', '请上传公司和法人资料，提交德国 VAT 注册申请。'],
		['SV20261201165657123746', '德国VAT注册+申报', 'xinghai', '请确认公司信息并提交注册资料。'],
		['SV20261201154853166346', '新-德国WEEE注册+申报（2026年度）', 'chenguang', '请准备德国 WEEE 注册所需的公司和品牌资料。'],
		['SV20261201152140623306', '德国WEEE-追加品牌（2026年度）', 'jinlai', '请准备本次追加品牌的品牌信息。'],
		['SV20261201112056819671', '德国VAT注册+申报', 'yunfan', '请补全资料并提交德国 VAT 注册申请。']
	].map(([id, title, companyId, attention], index) => {
		const isVat = title.includes('VAT');
		const isBrand = companyId === 'jinlai';
		return order({
			id, title, companyId, product: isVat ? 'VAT' : 'WEEE', category: isBrand ? '追加服务' : '基础服务',
			steps: isVat ? germanVatSteps : isBrand ? brandSteps : weeeSteps, stage: '提交资料', status: '待上传资料',
			updated: '2026-12-08', parentId: isBrand ? jinlaiBase : null, uploadIndex: isVat ? index : null, attention
		});
	});
	const homeTodos = homeOrders.map(({id, title, companyId}) => ({id, title, companyId}));

	// 旧工作台保留原状态与排序；公司档案只读取单独投影的客户可见状态。
	const progressCompanies = ['yuanhang', 'xinghai', 'chenguang', 'yunfan', 'jinlai'];
	const progressRows = phases.flatMap(group => group.states).map((status, index) => {
		const companyId = progressCompanies[index % progressCompanies.length];
		const isComplete = status === '已下号';
		const estimatedDays = 3 + (index % 4);
		return {
			id: `SV2611${30000000 + index * 1023}`, companyId, company: companyById.get(companyId).name,
			country: '德国', type: 'VAT税号申请', status, phase: phases.findIndex(phase => phase.states.includes(status)),
			tax: status === '已下号' ? 'DE123456789' : status === '部分下号' ? '德国本土税号：12/345/67890' : '-',
			completionTime: isComplete ? '2026-12-08 16:20' : '',
			estimatedCompletion: isComplete ? '' : `2026-12-${String(10 + estimatedDays).padStart(2, '0')} 18:00`
		};
	});
	const customerStatus = {
		'待提交': '待提交', '已驳回': '已驳回', '待审核': '待审核', '待二审': '审核中', '已通过': '审核已通过',
		'交付驳回': '资料核对中', '待制单': '待制单', '待复核资料包': '制单中', '待质检': '制单中',
		'待递交': '待递交', '待注册': '待注册', '注册失败': '注册未成功', '待下号': '待下号',
		'下号异常': '结果核实中', '部分下号': '部分下号', '待税号质检': '税号核对中', '已下号': '已下号'
	};
	const returnedNotice = '营业执照图片右下角缺失，请补充一张四角完整的图片。';
	const progressOrders = progressRows.map(row => order({
		id: row.id, companyId: row.companyId, title: '德国 VAT 税号申请', stage: phases[row.phase].name,
		status: customerStatus[row.status], updated: '2026-12-02',
		attention: row.status === '已驳回' ? returnedNotice : row.status === '待提交' ? '请按本单材料清单准备注册资料。' : '',
		publicNote: row.status === '已驳回' ? returnedNotice : row.status === '部分下号' ? '已收到本土税号，VAT 税号尚未确认。' : ''
	}));

	// 服务组和资产仅按这里明确登记的编号关联，不按公司名称、市场或相似商品名拼接。
	const franceBase = 'SV20251210000128000001';
	const franceExtra = 'SV20261124000128000002';
	const franceAppend = 'SV20261127000128000003';
	const franceRenewal = 'SV20261203000128000004';
	const frenchService = fields => order({companyId: 'yuanhang', country: '法国', ...fields});
	const linkedOrders = [
		frenchService({
			id: franceBase, title: '法国 VAT 注册及申报', steps: ['提交资料', '递交申请', '下号'], stage: '下号',
			status: '已下号', updated: '2026-01-08', periodStart: '2026-01-01', periodEnd: '2026-12-31',
			publicNote: '法国 VAT 税号已归入本公司档案。'
		}),
		frenchService({
			id: franceExtra, title: '法国 VAT 信件解读', category: '增值服务', parentId: franceBase,
			steps: ['接收信件', '解读信件', '交付结果'], stage: '交付结果', status: '已交付', updated: '2026-12-07',
			publicNote: '本次信件解读已交付。'
		}),
		frenchService({
			id: franceAppend, title: '法国 VAT 追加申报', category: '追加服务', parentId: franceBase,
			steps: ['提交资料', '办理申报', '交付结果'], stage: '办理申报', status: '申报中', updated: '2026-12-05',
			publicNote: '已收到本次追加申报的资料。'
		}),
		frenchService({
			id: franceRenewal, title: '法国 VAT 年度申报续费', category: '续费服务', parentId: franceBase,
			steps: ['确认续费', '等待生效', '服务生效'], stage: '等待生效', status: '待生效', updated: '2026-12-06',
			periodStart: '2027-01-01', periodEnd: '2027-12-31', publicNote: '续费已确认，新服务期自 2027-01-01 起生效。'
		}),
		order({
			id: jinlaiBase, companyId: 'jinlai', title: '德国 WEEE 注册及申报', product: 'WEEE', steps: weeeSteps,
			stage: '交付结果', status: '已完成', updated: '2026-03-17', periodStart: '2026-03-01', periodEnd: '2027-02-28'
		})
	];
	const orders = [...homeOrders, ...progressOrders, ...linkedOrders];

	const issuedGermanOrder = progressRows.find(row => row.status === '已下号');
	const materialCompanyOrders = progressOrders.filter(row =>
		row.companyId === 'yuanhang' &&
		row.status === '待注册'
	);
	const materialSamples = {
		'待注册': {
			status: '待上传资料',
			providedAt: '2026-11-25 14:20:00',
			groups: [
				{
					name: '公司信息',
					icon: 'building',
					fields: [
						['公司注册地', '中国大陆'],
						['公司注册国家', '德国'],
						['公司名称', '深圳市远航贸易有限公司'],
						['统一社会信用编码', '9144**********1028'],
						['公司登记机关', '深圳市市场监督管理局'],
						['公司成立日期', '2018-06-12'],
						['公司常用联系邮箱', 'yu***@example.invalid'],
						['公司常用联系电话', '+86 138 **** 1028'],
						['公司注册地址', '广东省深圳市南山区示例路 18 号'],
						['公司注册资本', 'CNY 2,000,000 元'],
						['公司类型', '有限责任公司']
					],
					files: [
						{label: '营业执照', name: '远航_营业执照_演示.png', src: 'assets/license.png'}
					]
				},
				{
					name: '法人代表信息',
					icon: 'user-round',
					fields: [
						['法人代表中文名', '陈**'],
						['法人代表身份证', '4403**********1028'],
						['法人代表出生日期', '1988-06-18'],
						['民族', '汉'],
						['性别', '男'],
						['法人身份证地址', '广东省深圳市南山区示例路 18 号'],
						['法人代表联系电话', '+86 139 **** 1028'],
						['证件类型', '居民身份证'],
						['证件有效期', '2024-08-12 至 2044-08-12']
					],
					files: [
						{label: '身份证人像面', name: '远航_法人身份证_人像面_演示.png', src: 'assets/id-front-ai-v1.png'},
						{label: '身份证国徽面', name: '远航_法人身份证_国徽面_演示.png', src: 'assets/id-back-ai-v1.png'},
						{label: '法人签字', name: '远航_法人签字_演示.png', src: 'assets/signature-example.png'}
					]
				},
				{
					name: '店铺信息',
					icon: 'store',
					fields: [
						['主要销售平台', '亚马逊'],
						['店铺名称', '远航生活馆'],
						['卖家/商家记号 (seller ID)', 'A3••••••YH26'],
						['店铺链接', 'https://www.amazon.de/stores/********'],
						['店铺后台公司名称（拼音/英文）', 'Shenzhen Yuanhang Trading Co., Ltd.'],
						['德国店铺地址', 'Kurfürstendamm 88, 10709 Berlin, Germany'],
						['预估第一年销售额', '150,000 元'],
						['预估第二年销售额', '240,000 元'],
						['商品履约模式', '普通']
					],
					files: [
						{label: '前台店铺信息截图', name: '远航_前台店铺信息_演示.png', src: 'assets/store.png'}
					]
				},
				{
					name: 'VAT 信息',
					icon: 'file-text',
					fields: [
						['期望税号生效日期', '2027-01-01'],
						['资料状态', '待上传资料'],
						['服务单号', materialCompanyOrders.find(row => row.status === '待注册')?.id || '-'],
						['服务品类', '德国 VAT 税号申请']
					],
					files: []
				}
			]
		}
	};
	for (const record of materialCompanyOrders) {
		record.materialSnapshot = materialSamples[record.status];
	}
	const progressOrdersById = new Map(progressOrders.map(order => [order.id, order]));
	for (const record of progressRows) {
		const order = progressOrdersById.get(record.id);
		if (order?.materialSnapshot) record.materialPath = `#co/${encodeURIComponent(order.companyId)}/materials/${encodeURIComponent(order.id)}`;
		if (order) record.orderId = order.id;
	}
	const credentialByStatus = {
		'待提交': [], '已驳回': [],
		'待审核': [{type: '客户资料快照', name: '德国VAT申请资料包 v1.0.pdf', version: 'v1.0', date: '2026-11-25 14:20:00', status: '可下载'}],
		'待二审': [{type: '资料审核意见', name: '初审意见与补充说明.pdf', version: 'v1.0', date: '2026-11-23 15:30:00', status: '可下载'}],
		'已通过': [{type: '客户资料快照', name: '德国VAT申请资料包 v1.0.pdf', version: 'v1.0', date: '2026-11-25 14:20:00', status: '可下载'}],
		'交付驳回': [{type: '申请资料包', name: '德国VAT申请资料包 v1.1.pdf', version: 'v1.1', date: '2026-11-24 11:42:16', status: '可下载'}],
		'待制单': [],
		'待复核资料包': [{type: '申请资料包', name: '德国VAT申请资料包 v1.0.pdf', version: 'v1.0', date: '2026-11-24 11:42:16', status: '可下载'}],
		'待质检': [{type: '申请资料包', name: '德国VAT申请资料包 v1.1.pdf', version: 'v1.1', date: '2026-11-25 09:12:00', status: '可下载'}],
		'待递交': [{type: '递交回执', name: '德国税局递交回执.pdf', version: 'v1.0', date: '2026-11-25 14:20:00', status: '可下载'}],
		'待注册': [{type: '递交回执', name: '德国税局递交回执.pdf', version: 'v1.0', date: '2026-11-25 14:20:00', status: '可下载'}],
		'注册失败': [{type: '税局通知', name: '注册未成功说明.pdf', version: 'v1.0', date: '2026-11-27 16:35:20', status: '可下载'}],
		'待下号': [{type: '递交回执', name: '德国税局递交回执.pdf', version: 'v1.0', date: '2026-11-25 14:20:00', status: '可下载'}],
		'下号异常': [{type: '税局通知', name: '下号异常核实通知.pdf', version: 'v1.0', date: '2026-11-27 16:35:20', status: '可下载'}],
		'部分下号': [{type: '税局通知', name: '本土税号确认通知.pdf', version: 'v1.0', date: '2026-11-27 16:35:20', status: '可下载'}, {type: '注册证明', name: '德国本土税号证明.pdf', version: 'v1.0', date: '2026-11-28 09:40:00', status: '可下载'}],
		'待税号质检': [{type: '注册证明', name: '德国VAT税号预确认文件.pdf', version: 'v1.0', date: '2026-11-28 10:20:00', status: '可下载'}],
		'已下号': [{type: '注册证明', name: '德国VAT注册证明.pdf', version: 'v1.0', date: '2026-12-02 09:15:08', status: '可下载'}]
	};
	for (const record of progressRows) {
		record.credentials = credentialByStatus[record.status] || [];
		const resultNote = {
			'待下号': '注册流程已进入下号环节，等待税号结果。',
			'下号异常': '下号结果存在异常，正在核实处理。',
			'待税号质检': '税号结果已收到，等待核对税号信息。'
		};
		record.taxResults = record.status === '部分下号' ? [
			{taxType: '本土税号', number: 'DE 12/345/67890', validFrom: '2026-12-02', status: '已下号', note: '结果已核对'},
			{taxType: 'VAT 税号', number: '-', validFrom: '-', status: '待下号', note: '等待税局返回'}
		] : ['待下号', '下号异常', '待税号质检'].includes(record.status) ? [{taxType: 'VAT 税号', number: '-', validFrom: '-', status: record.status, note: resultNote[record.status]}] : record.status === '已下号' ? [{taxType: 'VAT 税号', number: record.tax, validFrom: '2026-12-02', status: '已下号', note: '结果已核对'}] : [];
	}
	const shops = [
		{id: 'shop-yh-de', companyId: 'yuanhang', name: '远航生活馆', platform: 'Amazon', site: '德国', seller: 'A3••••••YH26', operating: '营业中', authorization: '未授权', serviceIds: [homeOrders[0].id]},
		{id: 'shop-yh-fr', companyId: 'yuanhang', name: '远航家居旗舰店', platform: 'Cdiscount', site: '法国', seller: 'CD•••••721', operating: '营业中', authorization: '已授权', serviceIds: [franceBase, franceAppend]},
		{id: 'shop-xh-de', companyId: 'xinghai', name: '星海数码', platform: 'Amazon', site: '德国', seller: 'A1••••••XH18', operating: '营业中', authorization: '已授权', serviceIds: [issuedGermanOrder.id]}
	];
	const taxes = [
		{id: 'tax-yh-fr', companyId: 'yuanhang', country: '法国', number: 'FR•••••••1842', localNumber: '••• ••• 842',
			taxStatus: '有效', validFrom: '2026-01-01', serviceStart: '2026-01-01', serviceEnd: '2026-12-31', cycle: '月度',
			serviceIds: [franceBase, franceRenewal]},
		{id: 'tax-xh-de', companyId: 'xinghai', country: '德国', number: issuedGermanOrder.tax, localNumber: '12/•••/••189',
			taxStatus: '未核验', validFrom: '2026-12-01', serviceStart: '2026-12-01', serviceEnd: '2027-11-30', cycle: '季度',
			serviceIds: [issuedGermanOrder.id]}
	];

	const assetsCompanies = [
		[companies[0], '91440300MA5F2K1028', null, null],
		[companies[1], '91440300MA5G6X1036', 1, null],
		[companies[2], '91440101MA9W3Y1054', null, 1],
		[companies[4], '91330212MA2C8H1081', 1, 2],
		[companies[3], '91440300MA5H7B1067', null, null]
	].map(([company, license, vat, compliance], index) => ({
		...company,
		license,
		vat,
		compliance,
		legal: `${company.legal.replace(/\*+$/,'')}先生`,
		sort: index
	}));

	window.CompanyData = {companies, assetsCompanies, homeTodos, progressRows, phases, orders, shops, taxes};
})();
