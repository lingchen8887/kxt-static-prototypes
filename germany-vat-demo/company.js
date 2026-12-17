(() => {
	'use strict';
	const data = window.CompanyData;
	const host = document.getElementById('companyWorkspace');
	const home = document.getElementById('workbench');
	const dashboard = document.getElementById('dashboard');
	const assetsWorkspace = document.getElementById('assetsWorkspace');
	const assetsGrid = document.querySelector('.dashboard-grid');
	const homeTitle = document.title;
	const filters = new Map();
	const submittedKey = 'kxt-company-demo.submitted.v1';
	const profileKey = 'kxt-company-profile-demo.v1';
	let submittedIds;
	try { submittedIds = new Set(JSON.parse(sessionStorage.getItem(submittedKey) || '[]')); }
	catch { submittedIds = new Set(); }
	let savedProfiles = {};
	try { savedProfiles = JSON.parse(localStorage.getItem(profileKey) || '{}'); }
	catch { savedProfiles = {}; }
	let homeTrigger = null, editorOrigin = null, pendingFocus = null;
	let profileEditing = false, profileDraft = {}, profileErrors = {};
	const tabs = [
		['profile','主体资料','id-card'],['orders','服务单','layers'],['shops','店铺','store'],
		['taxes','VAT 税号','file-badge']
	];
	const parents = {order:'orders',materials:'orders',shop:'shops',tax:'taxes',tasks:'orders'};
	const allowed = new Set([...tabs.map(tab=>tab[0]),...Object.keys(parents)]);
	const esc = value => String(value ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
	const symbol = name => `<svg class="icon" aria-hidden="true"><use href="#icon-${esc(name)}"></use></svg>`;
	const makeUrl = (c,section='profile',id) => '#co/'+[c,section,...(id==null?[]:[id])].map(encodeURIComponent).join('/');
	function route() {
		if (!location.hash.startsWith('#co/')) return null;
		try {
			const [company,section='profile',id,...extra]=location.hash.slice(4).split('/').map(decodeURIComponent);
			return {company,section,id,valid:!extra.length && allowed.has(section) && (['order','materials','shop','tax'].includes(section)?!!id:id==null)};
		} catch { return {valid:false}; }
	}
	function badge(text,tone='neutral') {
		const style=['todo','bad','good','work','neutral'].includes(tone)?tone:'neutral';
		return `<span class="co-badge co-b-${style}"><i aria-hidden="true"></i>${esc(text || '未记录')}</span>`;
	}
	function tone(o) {
		if (/失败|未成功|异常|驳回|退回|需更正/.test(o.status)) return 'bad';
		if (o.attention || /待上传|待提交$/.test(o.status)) return 'todo';
		if (/^已下号$|已完成|已交付|已办结|续费完成|已生效/.test(o.status)) return 'good';
		return 'work';
	}
	const flag = country => `<span class="co-country"><i class="co-flag ${country==='德国'?'co-de':country==='法国'?'co-fr':'co-world'}" aria-hidden="true">${['德国','法国'].includes(country)?'':symbol('globe')}</i>${esc(country||'未记录')}</span>`;
	const pill = (text,color) => `<span class="co-kind co-k-${color}">${esc(text)}</span>`;
	const categoryColors = {'基础服务':'base','增值服务':'extra','追加服务':'append','续费服务':'renew'};
	function stepper(o) {
		const steps=o.steps || [], active=steps.indexOf(o.stage);
		if (!steps.length || active<0) return '<p class="co-muted">暂无可展示的履约节点</p>';
		const finished=active===steps.length-1 && tone(o)==='good';
		return `<ol class="co-steps" aria-label="本服务单履约进度">${steps.map((step,i)=>{
			const done=i<active || finished, here=i===active && !finished;
			return `<li class="${done?'co-done':here?'co-here '+(tone(o)==='bad'?'co-exception':''):'co-future'}"${here?' aria-current="step"':''}><span class="co-point">${done?symbol('check'):here?'<b></b>':i+1}</span><span class="co-step-label">${esc(step)}</span></li>`;
		}).join('')}</ol>`;
	}
	function empty(label,detail='') {
		return `<div class="co-empty">${symbol('inbox')}<strong>${esc(label)}</strong>${detail?`<p>${esc(detail)}</p>`:''}</div>`;
	}
	function ctxFor(c) {
		const url=(section,id)=>makeUrl(c.id,section,id);
		const effective={...c,...(profileEditing&&route()?.company===c.id?{...profileDraft,profileDraft:undefined}:savedProfiles[c.id]||{})};
		const orders=data.orders.filter(o=>o.companyId===c.id).map(o=>submittedIds.has(o.id)?{
			...o,stage:'审核',status:'待审核',uploadIndex:null,attention:'',publicNote:'已收到本次演示提交的注册资料。',updated:'2026-12-09'
		}:o).sort((a,b)=>b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id));
		const ctx={c:effective,orders,shops:data.shops.filter(s=>s.companyId===c.id),taxes:data.taxes.filter(t=>t.companyId===c.id),url,esc,icon:symbol,badge,stepper,profileData:savedProfiles[c.id]||{},profileEditing,profileDraft,profileErrors};
		ctx.todo=orders.filter(o=>o.attention).sort((a,b)=>Number(b.uploadIndex!=null)-Number(a.uploadIndex!=null));
		ctx.orderTable=(rows,compact=false)=>table(ctx,rows,compact);
		ctx.materialsFor=o=>data.orders.find(row=>row.companyId===c.id && row.id===o.id)?.materialSnapshot||null;
		return ctx;
	}
	function table(ctx,rows,compact) {
		if (!rows.length) return empty('暂无符合条件的服务单');
		return `<div class="co-table-wrap"><table class="co-table co-orders-table"><thead><tr><th>服务项目 / 服务单号</th><th>服务分类</th><th>国家/地区</th><th>办理状态</th>${compact?'':'<th>最近更新</th>'}<th>操作</th></tr></thead><tbody>${rows.map(o=>{
			const href=ctx.url('order',o.id),materials=ctx.url('materials',o.id),group=o.product==='WEEE'?'co-prod-epr':o.category==='续费服务'?'co-prod-renew':o.category==='基础服务'?'co-prod-vat':'co-prod-extra';
			const canShowMaterials=!!ctx.materialsFor(o);
			const action=canShowMaterials?`<a class="co-row-material${compact?' is-compact':''}" href="${materials}" aria-label="查看${esc(o.id)}详情"${compact?' title="查看详情"':''}>${symbol('folder-open')}<span>${compact?'详情':'查看详情'}</span></a>`:`<span class="co-row-material is-disabled" aria-disabled="true"${compact?' title="该服务单暂无可查看详情"':''}>${symbol('folder-open')}<span>${compact?'详情':'查看详情'}</span></span>`;
			return `<tr><td><a class="co-order-ref" href="${href}"><span class="co-prod ${group}">${symbol(o.product==='WEEE'?'layers':o.category==='续费服务'?'refresh-cw':'file-text')}</span><span><strong>${esc(o.title)}</strong><small class="co-mono">${esc(o.id)}</small></span></a></td><td>${pill(o.category,categoryColors[o.category]||'base')}</td><td>${flag(o.country)}</td><td>${badge(o.status,tone(o))}</td>${compact?'':`<td class="co-date">${esc(o.updated.slice(0,10))}</td>`}<td><div class="co-row-actions">${action}<a class="co-row-go" href="${href}" aria-label="查看${esc(o.id)}详情" title="查看服务单详情">${symbol('chevron-right')}</a></div></td></tr>`;
		}).join('')}</tbody></table></div>`;
	}
	function summary(ctx,leaf) {
		const c=ctx.c;
		return `<header class="co-summary${leaf?' co-summary-small':''}">
			<div class="co-identity"><div class="co-company-mark" aria-hidden="true">${symbol('building')}</div><div class="co-title-block"><div class="co-title-line"><h1 tabindex="-1">${esc(c.name)}</h1><span class="co-region">${esc(c.region)}</span></div><div class="co-identity-meta"><span lang="en">${esc(c.english)}</span><i></i><span>主体编号 <b class="co-mono">${esc(c.code)}</b></span></div></div><span class="co-demo-mark">${symbol('circle-dot')} 演示数据</span></div>
		</header>`;
	}
	function panelHead(name,ico,actions='') {
		return `<header class="co-heading"><h2>${symbol(ico)}${name}</h2>${actions}</header>`;
	}
	const more = (url,label='查看全部') => `<a href="${url}" class="co-more">${label}${symbol('chevron-right')}</a>`;
	const blankFilter = ()=>({q:'',category:''});
	function serviceList(ctx,tasks) {
		const key=ctx.c.id+(tasks?':tasks':':orders'), f=filters.get(key) || blankFilter();
		const pool=tasks?ctx.todo:ctx.orders;
		const term=f.q.toLowerCase();
		const rows=pool.filter(o=>(!f.category||f.category===o.category) && (!term||[o.title,o.id,o.country,o.status].some(value=>value.toLowerCase().includes(term))));
		return `<section class="co-list-pane">${panelHead(tasks?'待我处理':'全部服务单',tasks?'list-todo':'layers',`<span class="co-quiet">共 ${rows.length} 单</span>`)}
			<div class="co-list-tools"><div class="co-switch"><a href="${ctx.url('orders')}"${tasks?'':' aria-current="page"'}>全部</a><a href="${ctx.url('tasks')}"${tasks?' aria-current="page"':''}>我的待办 <span>${ctx.todo.length}</span></a></div>
			<form id="co-filter-form"><label class="co-search">${symbol('search')}<input id="co-order-search" aria-label="搜索服务名称或单号" placeholder="服务名称 / 服务单号" type="search" value="${esc(f.q)}"></label><select id="co-order-category" aria-label="服务分类"><option value="">全部服务分类</option>${Object.keys(categoryColors).map(k=>`<option${k===f.category?' selected':''}>${k}</option>`).join('')}</select><button class="co-primary" type="submit">查询</button><button id="co-filter-reset" type="button">重置</button></form></div>
			${rows.length?ctx.orderTable(rows):empty(pool.length?'没有匹配的服务单':tasks?'当前没有待办':'暂无服务单',pool.length?'请调整搜索条件。':'')}</section>`;
	}
	function backBar(leafName) {
		return `<div class="co-bar"><nav aria-label="面包屑"><button data-co-home>工作台</button>${symbol('chevron-right')}<span>合规资产</span>${symbol('chevron-right')}<span>公司详情</span>${leafName?`${symbol('chevron-right')}<span>${leafName}</span>`:''}</nav><button class="co-backlink" data-co-home>${symbol('arrow-left')}返回合规资产</button></div>`;
	}
	function safeError(c) {
		return `<section class="co-unavailable"><span class="co-error-ico">${symbol('shield-check')}</span><h1 tabindex="-1">${c?'这条记录不可查看':'公司档案不可查看'}</h1><p>${c?'当前主体下未找到此记录，或您无权查看。':'未找到该主体，或当前账号无权查看。'}</p>${c?`<a class="co-primary" href="${makeUrl(c.id)}">返回主体资料</a>`:'<button class="co-primary" data-co-home>返回工作台</button>'}</section>`;
	}
	function render() {
		const r=route(), open=!!r;
		home.hidden=open;host.hidden=!open;
		if(open){
			assetsWorkspace.hidden=true;
			assetsGrid.hidden=false;
			dashboard.classList.remove('assets-mode');
		}
		dashboard.classList.toggle('co-mode',open);
		if (!r) {document.title=homeTitle;return;}
		if(r.section!=='profile'){profileEditing=false;profileDraft={};profileErrors={};}
		const c=data.companies.find(co=>co.id===r.company);
		if(!c || !r.valid){document.title='跨信通 · 公司详情';host.innerHTML=backBar('')+safeError(c);return;}
		const ctx=ctxFor(c), section=r.section, leaf=['order','materials','shop','tax'].includes(section);
		const leafName={order:'服务单详情',materials:'查看详情',shop:'店铺详情',tax:'税号详情'}[section]||'';
		const active=parents[section]||section, title=leafName||tabs.find(t=>t[0]===active)?.[1];
		document.title=`${title} · ${c.name} · 跨信通`;
		let body;
		if(leaf){
			const pool={order:ctx.orders,materials:ctx.orders,shop:ctx.shops,tax:ctx.taxes}[section];
			const rec=pool.find(o=>o.id===r.id);
			body=rec?CompanyRecords[section](ctx,rec):safeError(c);
		} else if (section==='orders'||section==='tasks') body=serviceList(ctx,section==='tasks');
		else body=CompanyRecords[section](ctx);
		const profileNotice=active==='profile'?`<div class="co-profile-notice">${symbol('badge-info')}<span>资料用于德国 VAT 注册申请，请确保信息与证件一致。</span></div>`:'';
		host.innerHTML=backBar(leafName)+profileNotice+summary(ctx,leaf)+`<nav class="co-tabs" aria-label="公司档案栏目">${tabs.map(([key,name,ico])=>`<a href="${ctx.url(key)}"${key===active?' aria-current="page"':''}>${symbol(ico)}${name}</a>`).join('')}</nav><div class="co-content">${body}</div>`;
	}
	function imageData(file) {
		return new Promise((resolve,reject)=>{
			const reader=new FileReader();
			reader.onload=()=>resolve(String(reader.result||''));
			reader.onerror=()=>reject(reader.error||new Error('图片读取失败'));
			reader.readAsDataURL(file);
		});
	}
	function rememberScroll(){history.replaceState({...history.state,coY:window.scrollY},'');}
	function paint(y=0,focus=true) {
		render();
		window.scrollTo(0,y);
		if(!focus)return;
		const target=host.hidden?homeTrigger:pendingFocus?[...host.querySelectorAll('[data-co-upload]')].find(b=>b.dataset.coUpload===pendingFocus):null;
		(target?.isConnected?target:host.querySelector('h1'))?.focus({preventScroll:true});
		pendingFocus=null;
	}
	function go(hash) {
		if(!hash || hash===location.hash)return;
		if(profileEditing){
			profileEditing=false;profileDraft={};profileErrors={};
		}
		const inCo=!!route();
		rememberScroll();
		history.pushState({coDepth:(inCo?(history.state?.coDepth||0):0)+1,coHasHome:inCo?!!history.state?.coHasHome:true,coY:0},'',hash);
		paint();
	}
	function goHome() {
		if(!route())return;
		const s=history.state || {};
		if(s.coHasHome && s.coDepth>0) {history.go(-s.coDepth);return;}
		if(s.assetsOrigin){
			rememberScroll();
			history.pushState({coDepth:0,coY:0,assetsFilter:s.assetsOrigin},'','#assets');
			paint();
			AssetsWorkspace?.show?.(s.assetsOrigin);
			return;
		}
		rememberScroll();history.pushState({coDepth:0,coY:0},'','#workbench');paint();
	}
	function goBack() {
		const r=route();if(!r)return;
		if(history.state?.coDepth>0){history.back();return;}
		if(data.companies.some(c=>c.id===r.company))go(makeUrl(r.company,parents[r.section]||'profile'));
		else goHome();
	}
	document.addEventListener('click',e=>{
		if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
		if(!$('#editor').hidden)return;
		const anchor=e.target.closest('a[href^="#co/"]');
		if(anchor){
			e.preventDefault();if(!route())homeTrigger=anchor;
			go(anchor.getAttribute('href'));return;
		}
		if(!route())return;
		if(e.target.closest('[data-co-home],#portalMenu [data-menu="工作台"]')){e.preventDefault();goHome();return;}
		if(e.target.closest('[data-co-back]')){e.preventDefault();goBack();return;}
		const materialPreview=e.target.closest('[data-material-preview]');
		if(materialPreview){
			e.preventDefault();
			modal('资料预览',`<div class="co-material-preview"><img src="${esc(materialPreview.dataset.materialPreview)}" alt="${esc(materialPreview.dataset.materialLabel)}"><div><strong>${esc(materialPreview.dataset.materialLabel)}</strong><p>${esc(materialPreview.dataset.materialName)}</p><p>当前资料为只读快照，不提供替换或重新上传。</p></div></div>`,[['关闭',closeModal,true]]);
			$('#genericModal .small-dialog').classList.add('co-material-preview-dialog');
			return;
		}
		const profilePreview=e.target.closest('[data-profile-preview]');
		if(profilePreview){
			e.preventDefault();e.stopPropagation();
			modal('图片预览',`<div class="co-material-preview"><img src="${esc(profilePreview.dataset.profilePreview)}" alt="${esc(profilePreview.dataset.profileLabel)}"><div><strong>${esc(profilePreview.dataset.profileLabel)}</strong><p>主体资料图片为当前演示数据，仅用于验证查看与编辑流程。</p></div></div>`,[['关闭',closeModal,true]]);
			$('#genericModal .small-dialog').classList.add('co-material-preview-dialog');
			return;
		}
		if(e.target.closest('[data-profile-edit]')){
			e.preventDefault();
			const c=data.companies.find(item=>item.id===route()?.company);
			if(!c)return;
			profileEditing=true;profileDraft={...c,...(savedProfiles[c.id]||{})};profileErrors={};render();
			for(const [key,src] of Object.entries(profileDraft.documentImages||{})){
				const slot=host.querySelector(`[data-profile-preview][data-profile-slot="${key}"]`);
				if(slot){slot.dataset.profilePreview=src;slot.dataset.profileLabel=key==='license'?'营业执照':key==='front'?'身份证人像面':'身份证国徽面';}
			}
			host.querySelector('[data-profile-save]')?.focus({preventScroll:true});
			return;
		}
		if(e.target.closest('[data-profile-cancel]')){
			e.preventDefault();profileEditing=false;profileDraft={};profileErrors={};render();
			host.querySelector('[data-profile-edit]')?.focus({preventScroll:true});
			return;
		}
		if(e.target.closest('[data-profile-save]')){
			e.preventDefault();
			const form=host.querySelector('.co-r-profile-form');
			if(!form)return;
			const fields=['name','english','entityType','registered','credit','address','legal','documentType','validPeriod','birthday','contact'];
			const next={};
			for(const name of fields) next[name]=form.elements[name]?.value?.trim?.() ?? '';
			const errors={};
			if(!next.name)errors.name='请输入主体名称';
			if(!next.english)errors.english='请输入主体名称（英文）';
			if(!next.legal)errors.legal='请输入法人姓名';
			if(!next.contact)errors.contact='请输入联系人姓名';
			if(next.phone&&!/^[+\d\s*-]{6,}$/.test(next.phone))errors.phone='请输入有效联系电话';
			if(next.email&&(!next.email.includes('@')||!next.email.includes('.')))errors.email='请输入有效邮箱';
			if(Object.keys(errors).length){profileDraft=next;profileErrors=errors;render();host.querySelector('.co-r-profile-form')?.focus?.({preventScroll:true});requestAnimationFrame(()=>host.querySelector('.is-error input,.is-error select')?.focus({preventScroll:true}));return;}
			savedProfiles[route().company]={...savedProfiles[route().company],...next,documentImages:{...(profileDraft.documentImages||{})}};
			try{
				localStorage.setItem(profileKey,JSON.stringify(savedProfiles));
			}catch{
				const fallback={...savedProfiles[route().company]};
				delete fallback.documentImages;
				savedProfiles[route().company]=fallback;
				try{localStorage.setItem(profileKey,JSON.stringify(savedProfiles));}catch{}
				profileDraft.documentImages={};
			}
			profileEditing=false;profileDraft={};profileErrors={};render();notify('主体资料已保存');
			host.querySelector('[data-profile-edit]')?.focus({preventScroll:true});
			return;
		}
		const upload=e.target.closest('[data-co-upload]');
		if(upload){
			const o=data.orders.find(row=>row.companyId===route()?.company && row.id===upload.dataset.coUpload);
			if(o?.uploadIndex!=null && !submittedIds.has(o.id))startServiceUpload(o.uploadIndex,upload);
		}
	});
	host.addEventListener('submit',e=>{
		if(e.target.id!=='co-filter-form')return;
		e.preventDefault();const r=route();
		filters.set(`${r.company}:${r.section}`,{q:$('#co-order-search').value.trim(),category:$('#co-order-category').value});render();
		$('#co-order-search').focus({preventScroll:true});
	});
	host.addEventListener('click',e=>{
		if(!e.target.closest('#co-filter-reset'))return;
		const r=route();filters.delete(`${r.company}:${r.section}`);render();$('#co-order-search')?.focus({preventScroll:true});
	});
	host.addEventListener('change',e=>{
		if(e.target.id==='co-order-category'){
			$('#co-filter-form').requestSubmit();$('#co-order-category')?.focus({preventScroll:true});return;
		}
		if(!profileEditing)return;
		const file=e.target.files?.[0];
		if(!file)return;
		const name=e.target.name;
		const group=name==='licenseFile'?e.target.closest('[data-profile-media="license"]'):e.target.closest('[data-profile-media="document"]');
		if(!group)return;
		imageData(file).then(src=>{
			const slotKey=name==='licenseFile'?'license':name==='documentBackFile'?'back':'front';
			const slot=group.querySelector(`[data-profile-slot="${slotKey}"]`);
			if(!slot)return;
			slot.dataset.profilePreview=src;
			slot.dataset.profileLabel=file.name;
			const fileName=slot.querySelector('.co-r-profile-file-name');
			if(fileName)fileName.textContent=file.name;
			profileDraft.documentImages={...(profileDraft.documentImages||{}),[slotKey]:src};
		}).catch(()=>notify('图片读取失败，请重新选择'));
	});
	window.addEventListener('popstate',()=>{
		if(editorOrigin && !$('#editor').hidden){
			if(dirty){history.pushState({...history.state,coEdit:true},'',editorOrigin.hash);requestLeave();return;}
			leaveEditor();return;
		}
		if(!$('#editor').hidden)return;
		if(location.hash==='#assets'){
			host.hidden=true;home.hidden=false;
			AssetsWorkspace?.show?.(history.state?.assetsFilter);
			return;
		}
		paint(history.state?.coY||0);
	});
	$('#sectionNav').addEventListener('click',e=>{
		const a=e.target.closest('a[href^="#"]');if(!editorOrigin||!a)return;
		e.preventDefault();document.getElementById(a.hash.slice(1))?.scrollIntoView({behavior:'smooth'});
	});
	window.CompanyWorkspace={
		isOpen:()=>!!route(),
		hasSubmitted:id=>submittedIds.has(id),
		submitted(index) {
			const record=data.homeTodos[index];if(!record)return;
			submittedIds.add(record.id);
			try{sessionStorage.setItem(submittedKey,JSON.stringify([...submittedIds]));}catch{}
			renderRecords();
		},
		beginEdit(){
			if(!route())return;
			rememberScroll();editorOrigin={hash:location.hash,y:window.scrollY,id:data.homeTodos[activeService]?.id};
			history.pushState({...history.state,coEdit:true},'',location.hash);
		},
		resume(){
			if(!editorOrigin)return false;
			const origin=editorOrigin;editorOrigin=null;pendingFocus=origin.id;
			if(history.state?.coEdit){history.back();return true;}
			paint(origin.y);return true;
		}
	};
	if('scrollRestoration' in history)history.scrollRestoration='manual';
	if(location.hash.startsWith('#co/'))paint(history.state?.coY||0,false);
	if(submittedIds.size)renderRecords();
})();
