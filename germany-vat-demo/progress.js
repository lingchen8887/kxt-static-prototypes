(() => {
	const phases=CompanyData.phases;
	const exceptions=new Set(['已驳回','交付驳回','注册失败','下号异常']);
	const records=CompanyData.progressRows;
	let currentPage=1,results=records,selectedRecord=null,returnFocus=null,currentDesign='strip';
	const remindedRecords=new Set();
	let conditions={type:'',country:'',status:'',keyword:''};
	$('#progressStatus').innerHTML='<option value="">状态</option>'+phases.map(phase=>`<optgroup label="${phase.name}">${phase.states.map(status=>`<option>${status}</option>`).join('')}</optgroup>`).join('');
	function statusClass(status){return exceptions.has(status)?'exception':status==='已下号'?'complete':'';}
	function materialHref(record){
		if(!record.orderId)return `#co/${encodeURIComponent(record.companyId)}/materials/${encodeURIComponent(record.id)}`;
		return `#co/${encodeURIComponent(record.companyId)}/materials/${encodeURIComponent(record.id)}`;
	}
	function openMaterial(event,record){
		if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
		const order=CompanyData.orders.find(item=>item.companyId===record.companyId&&item.id===record.id);
		if(!order){notify('当前进度记录为独立演示数据，未关联可查看详情的服务单');return;}
		event.preventDefault();
		returnFocus=event.currentTarget;
		openMaterialProgress(order,record);
		const panel=document.querySelector('.progress-material-body');
		if(panel)panel.scrollTop=0;
		event.stopPropagation();
	}
	function materialContext(record){
		const company=CompanyData.companies.find(item=>item.id===record.companyId);
		const orders=CompanyData.orders.filter(item=>item.companyId===record.companyId);
		return {
			c:company,
			orders,
			shops:CompanyData.shops.filter(item=>item.companyId===record.companyId),
			taxes:CompanyData.taxes.filter(item=>item.companyId===record.companyId),
			url:(section,id)=>'#co/'+[record.companyId,section,...(id==null?[]:[id])].map(encodeURIComponent).join('/'),
			esc:value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),
			icon:name=>`<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`,
			badge:(text,tone='neutral')=>{const style=['todo','bad','good','work','neutral'].includes(tone)?tone:'neutral';return `<span class="co-badge co-b-${style}"><i aria-hidden="true"></i>${String(text??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}</span>`;},
			stepper:CompanyData.orders.find(item=>item.id===record.id)?.steps?.length?(()=>{
				const order=CompanyData.orders.find(item=>item.id===record.id),steps=order.steps,active=steps.indexOf(order.stage);
				return `<ol class="co-steps" aria-label="本服务单履约进度">${steps.map((step,index)=>`<li class="${index<active?'co-done':index===active?'co-here':''}"><span class="co-point">${index<active?'✓':index+1}</span><span class="co-step-label">${step}</span></li>`).join('')}</ol>`;
			}):()=>''
		};
	}
	function openMaterialProgress(order,record){
		const ctx=materialContext(record);
		const snapshot=order.materialSnapshot;
		let activeTab='basic';
		let rendered;
		if(snapshot){
			const meta=`<div class="drawer-info-bar"><div><span>资料状态</span><strong>${ctx.esc(snapshot.status||'待上传资料')}</strong></div><div><span>提交时间</span><strong>${ctx.esc(snapshot.providedAt)}</strong></div><div class="drawer-info-wide"><span>资料归属</span><strong>${ctx.esc(record.company)}</strong></div></div>`;
			const groups=snapshot.groups.map((group,index)=>{
				const fields=group.fields.map(([label,value])=>`<div class="drawer-field-row"><dt>${ctx.esc(label)}</dt><dd>${ctx.esc(value)}</dd></div>`).join('');
				const files=group.files?.length?`<div class="drawer-file-list">${group.files.map((file,fileIndex)=>`<button type="button" class="drawer-file-row" data-material-preview="${ctx.esc(file.src)}" data-material-name="${ctx.esc(file.name)}" data-material-label="${ctx.esc(file.label)}"><span class="drawer-file-icon"><img src="${ctx.esc(file.src)}" alt="${ctx.esc(file.label)}" data-material-index="${fileIndex}"></span><span class="drawer-file-name">${ctx.esc(file.name)}</span><span class="drawer-file-actions">${ctx.icon('eye')}${ctx.icon('download')}</span></button>`).join('')}</div>`:'';
				return `<section class="drawer-material-group" data-material-group="${ctx.esc(group.name)}"><header><h3>${ctx.esc(group.name)}</h3>${group.files?.length?`<small>共 ${group.files.length} 份</small>`:''}</header><div class="drawer-group-body">${files?files:''}<dl class="drawer-field-list">${fields}</dl></div></section>`;
			}).join('');
			rendered=`<div class="drawer-content">${meta}${groups}</div>`;
		} else {
			const upload=Number.isInteger(order.uploadIndex)&&order.uploadIndex>=0?`<button type="button" class="co-primary" data-co-upload="${ctx.esc(order.id)}">去填写资料</button>`:'';
			rendered=`<div class="co-r-surface"><div class="co-r-material-meta"><div><span>资料状态</span>${ctx.badge('待上传资料','todo')}</div><div><span>服务单号</span><a href="${ctx.url('order',order.id)}">${ctx.esc(order.id)}</a></div><div><span>资料归属</span><strong>${ctx.esc(record.company)}</strong></div></div><section class="co-r-section"><header class="co-r-heading"><h3>办理概况</h3></header><div class="co-r-material-empty"><span class="co-r-material-empty-icon">${ctx.icon('folder-open')}</span><div><h3>尚未收到本服务单资料</h3><p>仅显示当前服务单已提交的资料。填写过程中尚未保存或仅保存在本页的内容不会出现在这里。</p>${upload}</div></div></section></div>`;
		}
		const phaseIndex=Math.max(0,phases.findIndex(phase=>phase.states.includes(order.rawStatus||order.status))>=0?phases.findIndex(phase=>phase.states.includes(order.rawStatus||order.status)):order.steps?.indexOf(order.stage)||0);
		$('#progressMaterialTitle').textContent=`${order.title}——服务单档案`;
		$('#progressMaterialSubtitle').textContent=`服务单号 ${order.id} · ${record.company} · 当前节点 ${phases[phaseIndex]?.name||order.stage||'暂未记录'}`;
		$('#progressMaterialBody').innerHTML=rendered;
		renderMaterialTabs(record,activeTab);
		$('#progressMaterialModal').dataset.orderId=order.id;
		$('#progressMaterialModal').hidden=false;
		document.body.style.overflow='hidden';
		requestAnimationFrame(()=>$('#progressMaterialModal').classList.add('is-open'));
		$('#closeProgressMaterial').focus();
	}
	function renderMaterialTabs(record,tab){
		const labels={basic:'基础资料',credentials:'办理凭证',tax:'税号结果'};
		$('#progressMaterialTabs').innerHTML=Object.entries(labels).map(([key,label])=>`<button type="button" class="${key===tab?'is-active':''}" data-material-tab="${key}" role="tab" aria-selected="${key===tab}">${label}</button>`).join('');
		$('#progressMaterialBody').hidden=tab!=='basic';
		document.querySelectorAll('[data-material-panel]').forEach(panel=>panel.remove());
		if(tab==='basic')return;
		if(tab==='credentials'){
			const rows=record.credentials||[];
			$('#progressMaterialBody').insertAdjacentHTML('afterend',`<div class="progress-material-tab-empty drawer-tab-panel" data-material-panel="credentials">${rows.length?`<section class="drawer-doc-group"><h3>${ctxTitle(record)}</h3><div class="drawer-doc-list">${rows.map(item=>`<article class="drawer-doc-row"><span class="drawer-doc-badge">${icon('file-text')}</span><span class="drawer-doc-name">${item.name}</span><time>${item.date}</time><span class="drawer-doc-actions"><button type="button" class="drawer-icon-button" data-download="${item.name}" aria-label="下载${item.name}">${icon('download')}</button></span></article>`).join('')}</div></section>`:`<div class="co-r-material-empty"><span class="co-r-material-empty-icon">${icon('folder-open')}</span><div><h3>暂无办理凭证</h3><p>制单、递交或税局回执形成后，可在这里查看和下载。</p></div></div>`}</div>`);
			return;
		}
		const rows=record.taxResults||[];
		$('#progressMaterialBody').insertAdjacentHTML('afterend',`<div class="progress-material-tab-empty drawer-tab-panel" data-material-panel="tax">${rows.length?`<div class="drawer-tax-list">${rows.map(item=>`<section class="drawer-tax-card"><h3>${item.taxType}</h3><dl><div><dt>税号</dt><dd>${item.number}</dd></div><div><dt>生效日期</dt><dd>${item.validFrom}</dd></div><div><dt>状态</dt><dd><span class="drawer-tax-state">${item.status}</span></dd></div><div><dt>文件</dt><dd><button type="button" class="drawer-file-row" data-material-preview="${fileSrc(record,item)}" data-material-label="${item.taxType}文件" data-material-name="${item.fileName||'税号文件.png'}"><span class="drawer-file-icon"><img src="${fileSrc(record,item)}" alt="${item.taxType}文件"></span><span class="drawer-file-name">${item.fileName||'税号文件.png'}</span><span class="drawer-file-actions">${icon('eye')}${icon('download')}</span></button></dd></div></dl></section>`).join('')}</div>`:`<div class="co-r-material-empty"><span class="co-r-material-empty-icon">${icon('file-badge')}</span><div><h3>暂无税号结果</h3><p>税号生成并通过核对后会展示在这里；当前状态不代表已有税号。</p></div></div>`}</div>`);
	}
	function ctxTitle(record){return '办理凭证';}
	function fileSrc(record,item){return item.fileSrc||'assets/license.png';}
	function closeMaterialProgress(){
		$('#progressMaterialModal').classList.remove('is-open');
		$('#progressMaterialModal').hidden=true;
		document.body.style.overflow='';
		returnFocus?.focus({preventScroll:true});
	}
	$('#progressMaterialModal').addEventListener('click',event=>{
		if(event.target===$('#progressMaterialModal'))closeMaterialProgress();
	});
	$('#progressMaterialTabs').addEventListener('click',event=>{
		const tab=event.target.closest('[data-material-tab]');
		if(!tab)return;
		const record=records.find(item=>item.id===$('#progressMaterialModal').dataset.orderId);
		if(record)renderMaterialTabs(record,tab.dataset.materialTab);
		document.querySelectorAll('[data-material-tab]').forEach(button=>{button.classList.toggle('is-active',button.dataset.materialTab===tab.dataset.materialTab);button.setAttribute('aria-selected',String(button.dataset.materialTab===tab.dataset.materialTab));});
		$('#progressMaterialBody').scrollTop=0;
	});
	$('#progressMaterialBody').addEventListener('click',event=>{
		const upload=event.target.closest('[data-co-upload]');
		if(!upload)return;
		const orderId=upload.dataset.coUpload;
		const order=CompanyData.orders.find(item=>item.id===orderId);
		const index=order?.uploadIndex;
		if(!Number.isInteger(index))return;
		closeMaterialProgress();
		startServiceUpload(index,upload);
	});
	$('#progressMaterialBody').addEventListener('click',event=>{
		const preview=event.target.closest('[data-material-preview]');
		if(!preview)return;
		event.preventDefault();event.stopPropagation();
		const image=preview.dataset.materialPreview,label=preview.dataset.materialLabel,name=preview.dataset.materialName;
		modal('资料预览',`<div class="co-material-preview"><img src="${preview.querySelector('img')?.getAttribute('src')||image}" alt="${label}"><div><strong>${label}</strong><p>${name}</p><p>当前资料为只读快照，不提供替换或重新上传。</p></div></div>`,[['关闭',closeModal,true]]);
		$('#genericModal .small-dialog').classList.add('co-material-preview-dialog');
	});
	function render(){
		const pageSize=Number($('#progressPageSize').value);
		const pages=Math.max(1,Math.ceil(results.length/pageSize));
		currentPage=Math.min(currentPage,pages);
		const visible=results.slice((currentPage-1)*pageSize,currentPage*pageSize);
		$('#progressRecords').innerHTML=visible.length?visible.map(record=>{
			const order=CompanyData.orders.find(item=>item.companyId===record.companyId&&item.id===record.id);
			const orderLink=order?`<a class="progress-order-link" href="${materialHref(record)}" data-progress-material="${record.id}">${record.id}</a>`:`<span class="progress-order-disabled" title="该进度样例未关联可查看详情的服务单">${record.id}</span>`;
			const action=`<a class="link progress-material-action" href="${materialHref(record)}" data-progress-material="${record.id}" aria-label="查看${record.id}服务单详情">查看详情</a>`;
			return `<tr><td><a class="co-home-name" href="#co/${encodeURIComponent(record.companyId)}/profile">${record.company}</a></td><td>${record.country}</td><td>${record.type}</td><td>${orderLink}</td><td><span class="progress-status ${statusClass(record.status)}">${record.status}</span></td><td><div class="progress-actions">${action}<button class="link progress-progress-action" data-progress-id="${record.id}">查看进度</button></div></td></tr>`;
		}).join(''):'<tr><td colspan="6" style="text-align:center;height:180px;color:#9aa4b2">暂无符合条件的服务</td></tr>';
		$('#progressCount').textContent=`共 ${results.length} 条数据`;
		$('#progressPages').innerHTML=Array.from({length:pages},(_,index)=>`<button data-progress-page="${index+1}" class="${currentPage===index+1?'current':''}">${index+1}</button>`).join('');
		$('#progressPrev').disabled=currentPage===1;$('#progressNext').disabled=currentPage===pages;
	}
	function filter(){
		conditions={type:$('#progressType').value,country:$('#progressCountry').value,status:$('#progressStatus').value,keyword:$('#progressKeyword').value.trim().toLowerCase()};
		results=records.filter(record=>(!conditions.type||record.type===conditions.type)&&(!conditions.country||record.country===conditions.country)&&(!conditions.status||record.status===conditions.status)&&(!conditions.keyword||record.company.toLowerCase().includes(conditions.keyword)||record.id.toLowerCase().includes(conditions.keyword)));
		currentPage=1;render();
	}
	$('#progressSearch').onclick=filter;
	$('#progressKeyword').onkeydown=event=>{if(event.key==='Enter')filter();};
	$('#progressReset').onclick=()=>{$('#progressType').value='';$('#progressCountry').value='';$('#progressStatus').value='';$('#progressKeyword').value='';filter();};
	$('#progressPageSize').onchange=()=>{currentPage=1;render();};
	$('#progressPrev').onclick=()=>{currentPage--;render();};
	$('#progressNext').onclick=()=>{currentPage++;render();};
	$('#progressPages').onclick=event=>{const button=event.target.closest('[data-progress-page]');if(button){currentPage=Number(button.dataset.progressPage);render();}};
	function openProgress(record,trigger){
		selectedRecord=record;returnFocus=trigger;
		renderProgressVariant();
		$('#progressModal').dataset.recordId=record.id;
		$('#progressModal').hidden=false;document.body.style.overflow='hidden';$('#closeProgress').focus();
	}
	function renderProgressVariant(){
		const record=selectedRecord;
		if(!record)return;
		const isComplete=record.status==='已下号';
		const reminded=remindedRecords.has(record.id);
		const designCopy={
			strip:'状态摘要置于流程上方，适合快速确认完成时间与催办入口。',
			card:'以结果卡突出完成时间或预计完成时间，适合强调下一步动作。',
			split:'左右分栏承载流程与服务单摘要，适合信息密度较高的场景。',
			ops:'以运营摘要条串联节点、时间与催办，适合后续扩展更多服务信息。'
		}[currentDesign];
		const action=isComplete
			?'<span class="progress-complete-state"><svg class="icon" aria-hidden="true"><use href="#icon-circle-check"></use></svg>服务已完成</span>'
			:`<button type="button" class="progress-remind-button${reminded?' is-sent':''}" data-progress-remind ${reminded?'disabled':''}><svg class="icon" aria-hidden="true"><use href="#icon-clock-3"></use></svg>${reminded?'已催一催':'催一催'}</button>`;
		const summary=`<div class="progress-time-summary ${isComplete?'is-complete':'is-pending'}"><div class="progress-time-icon"><svg class="icon" aria-hidden="true"><use href="#icon-${isComplete?'circle-check':'clock'}"></use></svg></div><div class="progress-time-copy"><span>${isComplete?'完成时间':'预计完成时间'}</span><strong>${isComplete?record.completionTime:record.estimatedCompletion}</strong><small>${isComplete?'该服务单已完成，结果可在“税号结果”中查看。':'预计时间仅供参考，实际进度以税局审核及资料完整度为准。'}</small></div><div class="progress-time-action">${action}</div></div>`;
		const phasesMarkup=`<div class="phase-hierarchy-head"><span>服务阶段</span><span>阶段内节点</span></div><ol class="phase-track" id="phaseTrack" aria-label="服务流程节段">${phases.map((phase,index)=>{
			const done=index<record.phase||(record.status==='已下号'&&index===record.phase);
			const active=index===record.phase&&record.status!=='已下号';
			const phaseStates=phase.states.map(status=>{
				const nodeActive=status===record.status;
				const nodeDone=done&&!nodeActive;
				return `<span class="phase-node ${nodeActive?'active':''} ${nodeDone?'done':''}">${nodeActive?icon('check'):nodeDone?icon('check'):''}${status}</span>`;
			}).join('');
			return `<li class="${done?'done':''} ${active?'active':''} ${active&&exceptions.has(record.status)?'exception':''}" ${active?'aria-current="step"':''}><div class="phase-circle">${done?'✓':index+1}</div><div class="phase-label">${phase.name}</div><div class="phase-node-caption">节点</div><div class="phase-node-list">${phaseStates}</div></li>`;
		}).join('')}</ol><div class="phase-substates" id="phaseStates" aria-label="当前阶段节点"><span class="phase-substates-title">${phases[record.phase].name} · 节点状态</span>${phases[record.phase].states.map(status=>{
			const state=status===record.status?'active':'future';
			return `<span class="phase-substate ${state}">${state==='active'?icon('check'):''}${status}</span>`;
		}).join('')}</div>`;
		const serviceInfo=`<section class="progress-order-section"><h3>服务单信息</h3><dl id="progressServiceInfo">${[['国家/地区',record.country],['服务单号',record.id],['服务类型',record.type],['服务时长','1年'],['公司名称',record.company],['税号',record.tax]].map(([label,value])=>`<dt>${label}</dt><dd class="${['公司名称','税号'].includes(label)?'emphasis':''}">${value}</dd>`).join('')}</dl></section>`;
		const intro=`<div class="progress-design-note"><svg class="icon" aria-hidden="true"><use href="#icon-layout-grid"></use></svg><span>${designCopy}</span></div>`;
		let content;
		if(currentDesign==='split'){
			content=`${intro}<div class="progress-split-layout"><div class="progress-split-flow">${phasesMarkup}</div><div class="progress-split-summary">${summary}${serviceInfo}</div></div>`;
		}else if(currentDesign==='card'){
			content=`${intro}${phasesMarkup}<section class="progress-result-card">${summary}</section>${serviceInfo}`;
		}else if(currentDesign==='ops'){
			content=`${intro}<div class="progress-ops-summary"><div><span>当前状态</span><strong>${record.status}</strong></div><div><span>办理节点</span><strong>${phases[record.phase].name}</strong></div><div><span>${isComplete?'完成时间':'预计完成'}</span><strong>${isComplete?record.completionTime:record.estimatedCompletion}</strong></div><div class="progress-ops-action">${action}</div></div>${phasesMarkup}${serviceInfo}`;
		}else{
			content=`${intro}${summary}${phasesMarkup}${serviceInfo}`;
		}
		$('#progressVariantContent').innerHTML=content;
		$('#progressModal').className=`overlay progress-overlay progress-design-${currentDesign}`;
	}
	function closeProgress(){ $('#progressModal').hidden=true;document.body.style.overflow='';returnFocus?.focus({preventScroll:true}); }
	$('#progressDesignSwitcher').onclick=event=>{
		const button=event.target.closest('[data-progress-design]');
		if(!button)return;
		currentDesign=button.dataset.progressDesign;
		document.querySelectorAll('[data-progress-design]').forEach(item=>{item.classList.toggle('is-active',item===button);item.setAttribute('aria-selected',String(item===button));});
		renderProgressVariant();
	};
	$('#progressRecords').onclick=event=>{
		const material=event.target.closest('[data-progress-material]');
		if(material){
			const record=records.find(item=>item.id===material.dataset.progressMaterial);
			if(record)openMaterial(event,record);
			return;
		}
		const remind=event.target.closest('[data-progress-remind]');
		if(remind&&selectedRecord){
			remindedRecords.add(selectedRecord.id);
			notify('已记录催办需求，服务专员会尽快跟进');
			renderProgressVariant();
			return;
		}
		const button=event.target.closest('[data-progress-id]');
		if(button)openProgress(records.find(record=>record.id===button.dataset.progressId),button);
	};
	$('#progressVariantContent').addEventListener('click',event=>{
		const remind=event.target.closest('[data-progress-remind]');
		if(!remind||!selectedRecord)return;
		remindedRecords.add(selectedRecord.id);
		notify('已记录催办需求，服务专员会尽快跟进');
		renderProgressVariant();
	});
	$('#closeProgress').onclick=$('#closeProgressFooter').onclick=closeProgress;
	$('#closeProgressMaterial').onclick=$('#backProgressMaterial').onclick=closeMaterialProgress;
	document.addEventListener('keydown',event=>{
		const materialOpen=!$('#progressMaterialModal').hidden;
		if(!materialOpen&&($('#progressModal').hidden||!$('#genericModal').hidden))return;
		if(event.key==='Escape'){if(materialOpen)closeMaterialProgress();else closeProgress();return;}
		if(event.key==='Tab'){
			const controls=[...(materialOpen?$('#progressMaterialModal'):$('#progressModal')).querySelectorAll('button')].filter(control=>!control.disabled);
			if(event.shiftKey&&document.activeElement===controls[0]){event.preventDefault();controls.at(-1).focus();}
			else if(!event.shiftKey&&document.activeElement===controls.at(-1)){event.preventDefault();controls[0].focus();}
		}
	});
	render();
})();
