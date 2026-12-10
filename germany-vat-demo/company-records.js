(() => {
	'use strict';

	const hasValue = value => value != null && String(value).trim() !== '' && value !== '-';
	const owned = (ctx, records) => (records || []).filter(record => record.companyId === ctx.c.id);
	const isOwned = (ctx, record) => record && record.companyId === ctx.c.id;
	const display = (ctx, value) => hasValue(value) ? ctx.esc(String(value)) : '<span class="co-r-muted">未记录</span>';
	const url = (ctx, section, id) => ctx.esc(ctx.url(section, id));
	const refIds = asset => new Set(Array.isArray(asset.serviceIds) ? asset.serviceIds : []);
	const linkedOrders = (ctx, asset) => {
		const ids = refIds(asset);
		return owned(ctx, ctx.orders).filter(order => ids.has(order.id));
	};

	function period(start, end) {
		if (hasValue(start) && hasValue(end)) return `${start} 至 ${end}`;
		if (hasValue(start)) return `${start} 起，结束日期未记录`;
		if (hasValue(end)) return `开始日期未记录，至 ${end}`;
		return null;
	}

	function tone(status) {
		if (['有效', '已核验', '已授权', '营业中', '经营中', '已下号', '已完成', '已交付'].includes(status)) return 'good';
		if (['已驳回', '注册失败', '下号异常', '已失效'].includes(status)) return 'bad';
		if (['待上传资料', '待提交', '待客户处理'].includes(status)) return 'todo';
		if (!hasValue(status) || ['未记录', '未知', '未核验', '未授权', '未关联', '暂停经营', '已停业', '已终止'].includes(status)) return 'neutral';
		return 'work';
	}

	const badge = (ctx, value) => hasValue(value) ? ctx.badge(value, tone(value)) : display(ctx, value);
	const back = ctx => `<button type="button" class="co-backlink" data-co-back>${ctx.icon('arrow-left')}返回上一级</button>`;

	function empty(ctx, icon, text, compact = false) {
		return `<div class="co-r-empty${compact ? ' is-compact' : ''}"><span class="co-r-empty-icon" aria-hidden="true">${ctx.icon(icon)}</span><span>${ctx.esc(text)}</span></div>`;
	}

	function missing(ctx, label) {
		return `<div class="co-r-surface"><div class="co-r-crumb">${back(ctx)}</div>${empty(ctx, 'file-text', `当前公司下暂无该${label}记录`)}</div>`;
	}

	function section(ctx, title, content, meta = '') {
		return `<section class="co-r-section"><header class="co-r-heading"><h3>${ctx.esc(title)}</h3>${meta ? `<span class="co-r-count">${ctx.esc(meta)}</span>` : ''}</header>${content}</section>`;
	}

	function fields(ctx, entries) {
		return `<dl class="co-r-fields">${entries.map(([label, value, wide]) => `<div${wide ? ' class="is-wide"' : ''}><dt>${ctx.esc(label)}</dt><dd>${display(ctx, value)}</dd></div>`).join('')}</dl>`;
	}

	function panelTitle(ctx, icon, heading, length, unit) {
		return `<header class="co-r-panel-title"><span class="co-r-heading-icon" aria-hidden="true">${ctx.icon(icon)}</span><h2>${ctx.esc(heading)}</h2><span class="co-r-panel-count">${length} ${ctx.esc(unit)}</span></header>`;
	}

	function table(ctx, label, headers, rows, widths) {
		return `<div class="co-r-overflow"><table class="co-r-table" aria-label="${ctx.esc(label)}"><colgroup>${widths.map(width => `<col style="width:${width}%">`).join('')}</colgroup><thead><tr>${headers.map(header => `<th scope="col">${ctx.esc(header)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
	}

	function nameLink(ctx, type, rec, title, identifier = false) {
		return `<a class="co-r-name${identifier ? ' is-identifier' : ''}" href="${url(ctx, type, rec.id)}">${ctx.esc(title)}</a>`;
	}

	function detailLink(ctx, type, rec, title) {
		return `<a class="co-r-view-link" href="${url(ctx, type, rec.id)}" aria-label="${ctx.esc(`查看${title}详情`)}">查看详情${ctx.icon('chevron-right')}</a>`;
	}

	function shops(ctx) {
		const assets = owned(ctx, ctx.shops);
		const rows = assets.map(asset => `<tr><td>${nameLink(ctx, 'shop', asset, asset.name)}</td><td>${display(ctx, asset.platform)}</td><td>${display(ctx, asset.site)}</td><td>${badge(ctx, asset.operating)}</td><td>${badge(ctx, asset.authorization)}</td><td>${linkedOrders(ctx, asset).length} 笔</td><td>${detailLink(ctx, 'shop', asset, asset.name)}</td></tr>`);
		return `<div class="co-r-surface">${panelTitle(ctx, 'store', '店铺列表', assets.length, '家')}${assets.length ? table(ctx, '公司关联店铺', ['店铺名称', '所属平台', '经营站点', '经营状态', '平台授权', '关联服务单', '操作'], rows, [25, 14, 13, 13, 13, 12, 10]) : empty(ctx, 'store', '该公司暂无关联店铺')}</div>`;
	}

	function taxes(ctx) {
		const assets = owned(ctx, ctx.taxes);
		const rows = assets.map(asset => `<tr><td>${nameLink(ctx, 'tax', asset, asset.number || '查看税号记录', true)}</td><td>${display(ctx, asset.country)}</td><td class="co-r-number">${display(ctx, asset.localNumber)}</td><td>${badge(ctx, asset.taxStatus)}</td><td>${display(ctx, asset.serviceEnd)}</td><td>${linkedOrders(ctx, asset).length} 笔</td><td>${detailLink(ctx, 'tax', asset, asset.number || '税号')}</td></tr>`);
		return `<div class="co-r-surface">${panelTitle(ctx, 'file-text', 'VAT 税号列表', assets.length, '个')}${assets.length ? table(ctx, '公司关联VAT税号', ['VAT 税号', '国家 / 地区', '本土税号', '税号状态', '服务到期日', '关联服务单', '操作'], rows, [20, 13, 19, 14, 14, 10, 10]) : empty(ctx, 'file-text', '该公司暂无关联 VAT 税号')}</div>`;
	}

	function recordHead(ctx, options) {
		const { kind, icon, title, subtitle, statusLabel, status, accent } = options;
		return `<div class="co-r-crumb">${back(ctx)}<span>${ctx.esc(kind)}</span></div>
			<header class="co-r-identity">
				<span class="co-r-record-icon is-${accent}" aria-hidden="true">${ctx.icon(icon)}</span>
				<div class="co-r-identity-copy"><h2>${ctx.esc(title)}</h2><p>${ctx.esc(subtitle)}</p></div>
				<div class="co-r-current"><span>${ctx.esc(statusLabel)}</span>${badge(ctx, status)}</div>
			</header>`;
	}

	function assetOrders(ctx, asset) {
		const rows = linkedOrders(ctx, asset);
		return section(ctx, '关联服务单', rows.length ? ctx.orderTable(rows) : empty(ctx, 'layers', '暂无关联服务单', true), `${rows.length} 笔`);
	}

	function shop(ctx, asset) {
		if (!isOwned(ctx, asset)) return missing(ctx, '店铺');
		const heading = recordHead(ctx, {kind:'店铺详情',icon:'store',title:asset.name,subtitle:ctx.c.name,statusLabel:'经营状态',status:asset.operating,accent:'shop'});
		const info = fields(ctx, [['所属平台', asset.platform], ['经营站点', asset.site], ['卖家 ID', asset.seller], ['平台授权状态', asset.authorization]]);
		return `<div class="co-r-surface">${heading}${section(ctx, '店铺信息', info)}${assetOrders(ctx, asset)}</div>`;
	}

	function tax(ctx, asset) {
		if (!isOwned(ctx, asset)) return missing(ctx, '税号');
		const heading = recordHead(ctx, {kind:'VAT 税号详情',icon:'file-text',title:asset.number || 'VAT 税号',subtitle:ctx.c.name,statusLabel:'税号状态',status:asset.taxStatus,accent:'tax'});
		const registration = fields(ctx, [['国家 / 地区', asset.country], ['VAT 税号', asset.number], ['本土税号', asset.localNumber], ['税号生效日期', asset.validFrom]]);
		const service = fields(ctx, [['服务有效期', period(asset.serviceStart, asset.serviceEnd), true], ['申报周期', asset.cycle]]);
		return `<div class="co-r-surface">${heading}${section(ctx, '税号信息', registration)}${section(ctx, '服务与申报', service)}${assetOrders(ctx, asset)}</div>`;
	}

	function orderRelations(ctx, rec) {
		const orders = owned(ctx, ctx.orders);
		const parent = rec.parentId ? orders.find(item => item.id === rec.parentId && item.id !== rec.id) : null;
		const children = orders.filter(item => item.parentId === rec.id && item.id !== rec.id);
		if (!parent && !children.length) return empty(ctx, 'layers', '本单暂无关联服务单', true);
		const parentBlock = parent ? `<div class="co-r-parent"><span>${parent.category === '基础服务' ? '所属基础服务单' : '所属服务单'}</span><a class="co-r-parent-link" href="${url(ctx, 'order', parent.id)}">${ctx.esc(parent.title)}<small>${ctx.esc(parent.id)}</small>${ctx.icon('chevron-right')}</a></div>` : '';
		return parentBlock + (children.length ? `<div class="co-r-children"><h4>本单下的服务单 <span>${children.length} 笔</span></h4>${ctx.orderTable(children)}</div>` : '');
	}

	function order(ctx, rec) {
		if (!isOwned(ctx, rec)) return missing(ctx, '服务单');
		const heading = recordHead(ctx, {kind:'服务单详情',icon:'layers',title:rec.title,subtitle:`服务单号 ${rec.id}`,statusLabel:'办理状态',status:rec.status,accent:'order'});
		const info = fields(ctx, [['所属公司', ctx.c.name], ['服务分类', rec.category], ['国家 / 地区', rec.country], ['服务有效期', period(rec.periodStart, rec.periodEnd)]]);
		const progress = Array.isArray(rec.steps) && rec.steps.length ? ctx.stepper(rec) : empty(ctx, 'layers', '暂无可展示的办理节点', true);
		const note = hasValue(rec.publicNote) && rec.publicNote !== rec.attention ? `<div class="co-r-public-note"><strong>${rec.status === '已驳回' ? '退回意见' : '办理说明'}</strong><span>${ctx.esc(rec.publicNote)}</span></div>` : '';
		const upload = Number.isInteger(rec.uploadIndex) && rec.uploadIndex >= 0 ? `<button type="button" class="co-primary" data-co-upload="${ctx.esc(rec.id)}">去填写资料</button>` : '';
		const action = hasValue(rec.attention) || upload ? `<div class="co-r-action"><div><strong>${rec.status==='已驳回' && rec.publicNote===rec.attention?'退回意见':'待我处理'}</strong>${hasValue(rec.attention) ? `<span>${ctx.esc(rec.attention)}</span>` : ''}</div>${upload}</div>` : '';
		const materials = ctx.materialsFor(rec) ? `<a class="co-r-material-entry" href="${url(ctx, 'materials', rec.id)}">${ctx.icon('folder-open')}<span><strong>查看资料</strong><small>只读查看本服务单已提交资料</small></span>${ctx.icon('chevron-right')}</a>` : `<div class="co-r-material-empty is-inline"><span class="co-r-material-empty-icon">${ctx.icon('folder-open')}</span><div><h3>本服务单暂无可查看资料</h3><p>本单尚未生成已提交资料快照，服务单状态与办理进度不受影响。</p>${upload}</div></div>`;
		return `<div class="co-r-surface">${heading}${action}${section(ctx, '本单资料', materials)}${section(ctx, '办理进度', progress + note, hasValue(rec.updated) ? `更新于 ${String(rec.updated).replace('T', ' ')}` : '')}${section(ctx, '服务单信息', info)}${section(ctx, '关联服务单', orderRelations(ctx, rec))}</div>`;
	}

	function materialsFiles(ctx, files) {
		if (!files?.length) return '';
		return `<div class="co-r-material-files">${files.map((file, index) => `<button type="button" class="co-r-material-file" data-material-preview="${ctx.esc(file.src)}" data-material-name="${ctx.esc(file.name)}" data-material-label="${ctx.esc(file.label)}"><span class="co-r-material-thumb"><img src="${ctx.esc(file.src)}" alt="${ctx.esc(file.label)}" data-material-index="${index}"></span><span class="co-r-material-file-copy"><strong>${ctx.esc(file.label)}</strong><small>${ctx.esc(file.name)}</small></span><span class="co-r-material-preview-link">预览${ctx.icon('eye')}</span></button>`).join('')}</div>`;
	}

	function materialsEmpty(ctx, rec) {
		const upload = Number.isInteger(rec.uploadIndex) && rec.uploadIndex >= 0 ? `<button type="button" class="co-primary" data-co-upload="${ctx.esc(rec.id)}">去填写资料</button>` : '';
		return `<div class="co-r-material-empty"><span class="co-r-material-empty-icon">${ctx.icon('folder-open')}</span><div><h3>尚未收到本服务单资料</h3><p>仅显示当前服务单已提交的资料。填写过程中尚未保存或仅保存在本页的内容不会出现在这里。</p>${upload}</div></div>`;
	}

	function materials(ctx, rec) {
		if (!isOwned(ctx, rec)) return missing(ctx, '服务单');
		const heading = recordHead(ctx, {kind:'查看资料',icon:'folder-open',title:`${rec.title} · 资料详情`,subtitle:`服务单号 ${rec.id} · 所属公司 ${ctx.c.name}`,statusLabel:'办理状态',status:rec.status,accent:'materials'});
		const snapshot = rec.materialSnapshot;
		if (!snapshot) {
			const progress=Array.isArray(rec.steps)&&rec.steps.length?`<div class="co-r-material-progress">${ctx.stepper(rec)}</div>`:'';
			return `<div class="co-r-surface">${heading}<div class="co-r-material-meta"><div><span>资料状态</span>${badge(ctx, '待上传资料')}</div><div><span>关联服务单</span><a href="${url(ctx, 'order', rec.id)}">${ctx.esc(rec.id)}</a></div><div><span>资料归属</span><strong>${ctx.esc(ctx.c.name)}</strong></div></div>${section(ctx, '办理概况', progress || empty(ctx, 'layers', '暂无可展示的办理节点', true))}${materialsEmpty(ctx, rec)}</div>`;
		}
		const overview = `<div class="co-r-material-meta"><div><span>资料状态</span>${badge(ctx, snapshot.status||'待上传资料')}</div><div><span>提交时间</span><strong>${ctx.esc(snapshot.providedAt)}</strong></div><div><span>资料归属</span><strong>${ctx.esc(ctx.c.name)}</strong></div></div>`;
		const groups = snapshot.groups.map((group, index) => {
			const rows = group.fields.map(([label, value]) => `<div class="co-r-material-row"><dt>${ctx.esc(label)}</dt><dd>${ctx.esc(value)}</dd></div>`).join('');
			const attachments = materialsFiles(ctx, group.files);
			return `<section class="co-r-material-group" data-material-group="${ctx.esc(group.name)}"><header><span class="co-r-material-group-icon">${ctx.icon(group.icon)}</span><div><h3>${ctx.esc(group.name)}</h3><small>${group.files?.length ? `${group.files.length} 份附件` : '仅资料字段'}</small></div><span class="co-r-material-order">${String(index + 1).padStart(2, '0')}</span></header><div class="co-r-material-grid"><dl class="co-r-material-fields">${rows}</dl>${attachments}</div></section>`;
		}).join('');
		return `<div class="co-r-surface">${heading}${overview}${groups}</div>`;
	}

	function masked(value, kind) {
		if (!hasValue(value) || /[*•×]/.test(value)) return value;
		const text = String(value);
		if (kind === 'phone') return text.length > 7 ? `${text.slice(0, 3)}****${text.slice(-4)}` : '已脱敏';
		if (kind === 'email') {
			const at = text.indexOf('@');
			return at > 0 ? `${text[0]}***${text.slice(at)}` : '已脱敏';
		}
		return text.length > 6 ? `${text.slice(0, 2)}********${text.slice(-2)}` : '已脱敏';
	}

	function profileValue(ctx, value) {
		return hasValue(value) ? ctx.esc(String(value)) : '<span class="co-r-muted">未记录</span>';
	}

	function profileField(ctx, options) {
		const { label, value, wide = false } = options;
		return `<div class="co-r-profile-field${wide ? ' is-wide' : ''}"><dt>${ctx.esc(label)}</dt><dd>${profileValue(ctx, value)}</dd></div>`;
	}

	function profileEditField(ctx, options) {
		const { name, label, value, type = 'text', wide = false, error = '' } = options;
		const control = type === 'select'
			? `<select class="co-r-profile-select" id="co-profile-${ctx.esc(name)}" name="${ctx.esc(name)}" aria-label="${ctx.esc(label)}"${error ? ' aria-invalid="true"' : ''}>${options.options}</select>`
			: `<input class="co-r-profile-input" id="co-profile-${ctx.esc(name)}" name="${ctx.esc(name)}" type="${type}" value="${ctx.esc(value ?? '')}" aria-label="${ctx.esc(label)}" autocomplete="off" aria-label="${ctx.esc(label)}"${error ? ' aria-invalid="true"' : ''}>`;
		return `<div class="co-r-profile-field${wide ? ' is-wide' : ''}${error ? ' is-error' : ''}" data-profile-field="${ctx.esc(name)}"><dt><label for="co-profile-${ctx.esc(name)}">${ctx.esc(label)}</label></dt><dd>${control}<small${error ? '' : ' hidden'}>${ctx.esc(error)}</small></dd></div>`;
	}

	function profile(ctx) {
		const c = ctx.c;
		const data = ctx.profileEditing ? { ...c, ...(ctx.profileDraft || {}) } : c;
		const editing = ctx.profileEditing === true;
		const field = editing ? profileEditField : profileField;
		const errors = ctx.profileErrors || {};
		const valueFor=(name,label,value,kind='')=>{
			if(!editing)return kind?masked(value,kind):value;
			const draft=ctx.profileDraft||{};
			return Object.prototype.hasOwnProperty.call(draft,name)&&String(draft[name])!==String(kind?masked(value,kind):value)
				? draft[name]
				: (draft[name] ?? value);
		};
		const displayFields = [['name','主体名称',data.name,false],['english','主体名称（英文）',data.english,false],['entityType','主体类型',data.entityType,false],['registered','主体注册日期',data.registered,false],['credit','营业执照号码',data.credit,false],['address','注册地址',data.address,true]];
		const licenseFields = editing
			? displayFields.map(([name,label,value,wide])=>profileEditField(ctx,{name,label,value,type:name==='registered'?'date':'text',wide,error:errors[name]})).join('')
			: displayFields.map(([name,label,value,wide])=>profileField(ctx,{name,label,value,wide})).join('');
		const legalDisplay = [['legal','法人姓名',data.legal,false],['documentType','证件类型',data.documentType,false],['documentNo','身份证 / 护照号码',masked(data.documentNo,'document'),false],['validPeriod','证件有效期',data.validPeriod||'2024-08-12 至 2044-08-12',false],['birthday','出生日期',data.birthday||'1988-06-18',false]];
		const legalFields = editing
			? legalDisplay.map(([name,label,value,wide])=>profileEditField(ctx,{name,label,value,type:name==='birthday'?'date':'text',wide,error:errors[name],options:`<option selected>${ctx.esc(data.documentType)}</option><option>护照</option>`})).join('')
			: legalDisplay.map(([name,label,value,wide])=>profileField(ctx,{name,label,value,wide})).join('');
		const contactDisplay = [['contact','联系人姓名',data.contact],['phone','联系人电话',masked(data.phone,'phone')],['email','联系人邮箱',masked(data.email,'email')]];
		const contactFields = editing
			? contactDisplay.map(([name,label,value])=>profileEditField(ctx,{name,label,value,error:errors[name]})).join('')
			: contactDisplay.map(([name,label,value])=>profileField(ctx,{name,label,value})).join('');
		const savedImages=data.documentImages||{};
		const licenseSrc=savedImages.license||'assets/license.png';
		const license = `<div class="co-r-profile-card-body"><dl class="co-r-profile-fields">${licenseFields}</dl><div class="co-r-profile-media" data-profile-media="license"><button type="button" class="co-r-profile-media-file" data-profile-slot="license" data-profile-preview="${ctx.esc(licenseSrc)}" data-profile-label="营业执照"><img src="${ctx.esc(licenseSrc)}" alt="营业执照"><span>营业执照</span></button>${editing?'<label class="co-r-profile-upload">更换图片<input type="file" name="licenseFile" accept="image/png,image/jpeg"></label>':''}</div></div>`;
		const legal = `<div class="co-r-profile-card-body"><dl class="co-r-profile-fields">${legalFields}</dl><div class="co-r-profile-media" data-profile-media="document">${profileMediaFiles(ctx,[savedImages.front||'assets/id-front-ai-v1.png',savedImages.back||'assets/id-back-ai-v1.png'],editing)}</div></div>`;
		const contact = `<div class="co-r-profile-card-body"><dl class="co-r-profile-fields">${contactFields}</dl><div class="co-r-profile-media"><div class="co-r-profile-media-empty">${ctx.icon('user-round')}<span>业务联系人资料</span><small class="co-r-profile-document-caption">当前信息由客户维护</small></div></div></div>`;
		const licenseCard = `<article class="co-r-profile-card co-r-profile-wide"><header>${ctx.icon('building')}<span>企业主体信息</span></header>${license}</article>`;
		const legalCard = `<article class="co-r-profile-card co-r-profile-wide"><header>${ctx.icon('id-card')}<span>法人代表信息</span></header>${legal}</article>`;
		const contactCard = `<article class="co-r-profile-card co-r-profile-wide"><header>${ctx.icon('user-round')}<span>业务联系人</span></header>${contact}</article>`;
		return `<div class="co-r-surface co-r-profile"><form class="co-r-profile-form" novalidate><header class="co-r-profile-head"><span class="co-r-heading-icon" aria-hidden="true">${ctx.icon('building')}</span><h2>主体资料</h2><div class="co-r-profile-actions">${editing?`<button type="button" class="co-r-save" data-profile-save>保存</button><button type="button" class="co-r-cancel" data-profile-cancel>取消</button>`:`<button type="button" class="co-r-edit" data-profile-edit>${ctx.icon('badge-info')}编辑资料</button>`}</div></header><div class="co-r-profile-tip">${ctx.icon('badge-info')}<span>${editing?'修改后请点击保存；取消可恢复本次修改。':'资料用于德国 VAT 注册申请，请确保信息与证件一致；点击右侧图片可查看大图。'}</span></div><section class="co-r-profile-section"><h3>基本信息</h3><div class="co-r-profile-grid">${licenseCard}${legalCard}</div></section><section class="co-r-profile-section"><h3>联系人信息</h3><div class="co-r-profile-grid">${contactCard}</div></section></form></div>`;
	}

	function profileMediaFiles(ctx, sources, editable) {
		return `<div class="co-r-profile-documents">${sources.map((src,index)=>`<button type="button" class="co-r-profile-media-file" data-profile-slot="${index===0?'front':'back'}" data-profile-preview="${ctx.esc(src)}" data-profile-label="${index===0?'身份证人像面':'身份证国徽面'}"><img src="${ctx.esc(src)}" alt="${index===0?'身份证人像面':'身份证国徽面'}"><span>${index===0?'身份证人像面':'身份证国徽面'}</span></button>`).join('')}</div>${editable?'<label class="co-r-profile-upload">更换人像面<input type="file" name="documentFiles" accept="image/png,image/jpeg"></label><label class="co-r-profile-upload">更换国徽面<input type="file" name="documentBackFile" accept="image/png,image/jpeg"></label>':''}`;
	}

	window.CompanyRecords = {shops, taxes, shop, tax, order, materials, profile, fields, section, recordHead, badge};
})();
