(() => {
	const phases=CompanyData.phases;
	const exceptions=new Set(['已驳回','交付驳回','注册失败','下号异常']);
	const records=CompanyData.progressRows;
	const descriptions={
		'待提交':'服务单已生成，请按照资料清单填写并提交注册资料。',
		'已驳回':'提交资料已被驳回，请根据反馈核对并补充后重新提交。',
		'待审核':'已收到您提交的资料，正在等待资料审核。',
		'待二审':'资料已完成初审，等待二次审核。',
		'已通过':'资料审核已通过。',
		'交付驳回':'交付资料被驳回，请根据反馈补充或更正相关资料。',
		'待制单':'资料已进入制单环节，等待生成申请资料包。',
		'待复核资料包':'申请资料包已生成，等待复核。',
		'待质检':'申请资料包等待质量检查。',
		'待递交':'资料包已准备完成，等待递交。',
		'待注册':'资料已递交，正在等待注册处理。',
		'注册失败':'本次注册未成功，请联系资料专员核实原因及后续处理方式。',
		'待下号':'注册流程已进入下号环节，等待税号结果。',
		'下号异常':'下号结果存在异常，正在核实处理。',
		'部分下号':'已收到部分税号结果，其余结果仍在处理中。',
		'待税号质检':'税号结果已收到，等待核对税号信息。',
		'已下号':'税号核对已完成，服务已下号。'
	};
	const doneMessages=['注册资料已提交','资料审核已完成','申请资料包制单已完成','注册资料已递交','注册环节已完成','税号已下发'];
	const completionDates=['2026-11-20 10:18:32','2026-11-23 15:30:00','2026-11-24 11:42:16','2026-11-25 14:20:00','2026-11-27 16:35:20','2026-12-02 09:15:08'];
	let currentPage=1,results=records,selectedRecord=null,returnFocus=null;
	const urges=new Set();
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
		if(!order){notify('当前进度记录为独立演示数据，未关联可查看资料的服务单');return;}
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
			const meta=`<div class="co-r-material-meta"><div><span>资料状态</span>${ctx.badge(snapshot.status||'待上传资料','todo')}</div><div><span>提交时间</span><strong>${snapshot.providedAt}</strong></div><div><span>资料归属</span><strong>${ctx.esc(record.company)}</strong></div></div>`;
			const groups=snapshot.groups.map((group,index)=>{
				const fields=group.fields.map(([label,value])=>`<div class="co-r-material-row"><dt>${ctx.esc(label)}</dt><dd>${ctx.esc(value)}</dd></div>`).join('');
				const files=group.files?.length?`<div class="co-r-material-files">${group.files.map((file,fileIndex)=>`<button type="button" class="co-r-material-file" data-material-preview="${ctx.esc(file.src)}" data-material-name="${ctx.esc(file.name)}" data-material-label="${ctx.esc(file.label)}"><span class="co-r-material-thumb"><img src="${ctx.esc(file.src)}" alt="${ctx.esc(file.label)}" data-material-index="${fileIndex}"></span><span class="co-r-material-file-copy"><strong>${ctx.esc(file.label)}</strong><small>${ctx.esc(file.name)}</small></span><span class="co-r-material-preview-link">预览${ctx.icon('eye')}</span></button>`).join('')}</div>`:'';
				return `<section class="co-r-material-group" data-material-group="${ctx.esc(group.name)}"><header><span class="co-r-material-group-icon">${ctx.icon(group.icon)}</span><div><h3>${ctx.esc(group.name)}</h3><small>${group.files?.length?`${group.files.length} 份附件`:'仅资料字段'}</small></div><span class="co-r-material-order">${String(index+1).padStart(2,'0')}</span></header><div class="co-r-material-grid"><dl class="co-r-material-fields">${fields}</dl>${files}</div></section>`;
			}).join('');
			rendered=`<div class="co-r-surface">${meta}${groups}</div>`;
		} else {
			const upload=Number.isInteger(order.uploadIndex)&&order.uploadIndex>=0?`<button type="button" class="co-primary" data-co-upload="${ctx.esc(order.id)}">去填写资料</button>`:'';
			rendered=`<div class="co-r-surface"><div class="co-r-material-meta"><div><span>资料状态</span>${ctx.badge('待上传资料','todo')}</div><div><span>服务单号</span><a href="${ctx.url('order',order.id)}">${ctx.esc(order.id)}</a></div><div><span>资料归属</span><strong>${ctx.esc(record.company)}</strong></div></div><section class="co-r-section"><header class="co-r-heading"><h3>办理概况</h3></header><div class="co-r-material-empty"><span class="co-r-material-empty-icon">${ctx.icon('folder-open')}</span><div><h3>尚未收到本服务单资料</h3><p>仅显示当前服务单已提交的资料。填写过程中尚未保存或仅保存在本页的内容不会出现在这里。</p>${upload}</div></div></section></div>`;
		}
		const phaseIndex=Math.max(0,phases.findIndex(phase=>phase.states.includes(order.rawStatus||order.status))>=0?phases.findIndex(phase=>phase.states.includes(order.rawStatus||order.status)):order.steps?.indexOf(order.stage)||0);
		$('#progressMaterialTitle').textContent=`${order.title} · 服务单档案`;
		$('#progressMaterialSubtitle').textContent=`服务单号 ${order.id} · ${record.company} · 当前节点 ${phases[phaseIndex]?.name||order.stage||'暂未记录'}`;
		$('#progressMaterialBody').innerHTML=rendered;
		renderMaterialTabs(record,activeTab);
		$('#progressMaterialModal').dataset.orderId=order.id;
		$('#progressMaterialModal').hidden=false;
		document.body.style.overflow='hidden';
		$('#closeProgressMaterial').focus();
	}
	function renderMaterialTabs(record,tab){
		const counts={basic:1,credentials:record.credentials?.length||0,tax:record.taxResults?.length||0};
		const labels={basic:'基础资料',credentials:'办理凭证',tax:'税号结果'};
		$('#progressMaterialTabs').innerHTML=Object.entries(labels).map(([key,label])=>`<button type="button" class="${key===tab?'is-active':''}" data-material-tab="${key}" role="tab" aria-selected="${key===tab}">${label} <span>${counts[key]}</span></button>`).join('');
		$('#progressMaterialBody').hidden=tab!=='basic';
		document.querySelectorAll('[data-material-panel]').forEach(panel=>panel.remove());
		if(tab==='basic')return;
		if(tab==='credentials'){
			const rows=record.credentials||[];
			$('#progressMaterialBody').insertAdjacentHTML('afterend',`<div class="progress-material-tab-empty" data-material-panel="credentials">${rows.length?`<div class="deliverable-list">${rows.map(item=>`<article class="deliverable"><div class="deliverable-title"><strong>${item.name}</strong><small>${item.type} · ${item.version} · 发布于 ${item.date}</small></div><button type="button" class="link deliverable-download" data-download="${item.name}">下载</button></article>`).join('')}</div>`:`<div class="co-r-material-empty"><span class="co-r-material-empty-icon">${icon('folder-open')}</span><div><h3>暂无办理凭证</h3><p>制单、递交或税局回执形成后，可在这里查看和下载。</p></div></div>`}</div>`);
			return;
		}
		const rows=record.taxResults||[];
		$('#progressMaterialBody').insertAdjacentHTML('afterend',`<div class="progress-material-tab-empty" data-material-panel="tax">${rows.length?`<div class="tax-result-grid">${rows.map(item=>`<section class="tax-result"><h3>${item.taxType}</h3><dl><dt>税号</dt><dd>${item.number}</dd><dt>生效日期</dt><dd>${item.validFrom}</dd><dt>状态</dt><dd>${item.status}</dd><dt>说明</dt><dd>${item.note}</dd></dl></section>`).join('')}</div>`:`<div class="co-r-material-empty"><span class="co-r-material-empty-icon">${icon('file-badge')}</span><div><h3>暂无税号结果</h3><p>税号生成并通过核对后会展示在这里；当前状态不代表已有税号。</p></div></div>`}</div>`);
	}
	function closeMaterialProgress(){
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
			const orderLink=order?`<a class="progress-order-link" href="${materialHref(record)}" data-progress-material="${record.id}">${record.id}</a>`:`<span class="progress-order-disabled" title="该进度样例未关联可查看资料的服务单">${record.id}</span>`;
			const action=`<a class="link progress-material-action" href="${materialHref(record)}" data-progress-material="${record.id}" aria-label="查看${record.id}服务单档案">查看资料</a>`;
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
	function timelineEntry(time,text,latest=false,exception=false,detail=''){
		return `<li class="${latest?'latest':''} ${exception?'exception':''}"><time>${time}</time><span class="timeline-marker"></span><div class="timeline-copy">${text}${detail?`<small>${detail}</small>`:''}</div></li>`;
	}
	function renderTimeline(){
		const record=selectedRecord;
		const completed=record.status==='已下号';
		const lines=[];
		if(urges.has(record.id))lines.push(timelineEntry('2026-12-03 10:30:00','已发起催进度提醒',true,false,'已在本次演示中记录催办。'));
		lines.push(timelineEntry('2026-12-02 10:00:00',descriptions[record.status],!urges.has(record.id),exceptions.has(record.status)));
		for(let index=record.phase-1;index>=0;index--)lines.push(timelineEntry(completionDates[index],doneMessages[index]));
		lines.push(timelineEntry('2026-11-19 09:20:00','服务单已生成，请按照系统提示提交相关资料。'));
		$('#progressTimeline').innerHTML=lines.join('');
		$('#urgeProgress').disabled=completed||urges.has(record.id);
		$('#urgeProgress').textContent=urges.has(record.id)?'已催进度':'催进度';
	}
	function openProgress(record,trigger){
		selectedRecord=record;returnFocus=trigger;
		const currentClass=statusClass(record.status);
		$('#progressCurrent').textContent=record.status;
		$('#progressCurrent').classList.toggle('long-status',record.status.length>4);
		$('.status-orbit').className='status-orbit '+currentClass;
		$('#phaseTrack').innerHTML=phases.map((phase,index)=>{
			const done=index<record.phase||(record.status==='已下号'&&index===record.phase);
			const active=index===record.phase&&record.status!=='已下号';
			return `<li class="${done?'done':''} ${active?'active':''} ${active&&exceptions.has(record.status)?'exception':''}" ${active?'aria-current="step"':''}><div class="phase-circle">${done?'✓':index+1}</div><div class="phase-label">${phase.name}</div><div class="phase-state">${index===record.phase?record.status:done?'已完成':'未开始'}</div><div class="phase-time">${done?completionDates[index].replace(' ','<br>'):index===record.phase?'2026-12-02<br>10:00:00':''}</div></li>`;
		}).join('');
		$('#progressServiceInfo').innerHTML=[['国家/地区',record.country],['服务单号',record.id],['服务类型',record.type],['服务时长','1年'],['公司名称',record.company],['税号',record.tax]].map(([label,value])=>`<dt>${label}</dt><dd class="${['公司名称','税号'].includes(label)?'emphasis':''}">${value}</dd>`).join('');
		renderTimeline();$('#progressModal').hidden=false;document.body.style.overflow='hidden';$('#closeProgress').focus();
	}
	function closeProgress(){ $('#progressModal').hidden=true;document.body.style.overflow='';returnFocus?.focus({preventScroll:true}); }
	$('#progressRecords').onclick=event=>{
		const material=event.target.closest('[data-progress-material]');
		if(material){
			const record=records.find(item=>item.id===material.dataset.progressMaterial);
			if(record)openMaterial(event,record);
			return;
		}
		const button=event.target.closest('[data-progress-id]');
		if(button)openProgress(records.find(record=>record.id===button.dataset.progressId),button);
	};
	$('#closeProgress').onclick=$('#closeProgressFooter').onclick=closeProgress;
	$('#closeProgressMaterial').onclick=$('#backProgressMaterial').onclick=closeMaterialProgress;
	$('#urgeProgress').onclick=()=>{if(!selectedRecord||urges.has(selectedRecord.id)||selectedRecord.status==='已下号')return;urges.add(selectedRecord.id);renderTimeline();notify('已记录催进度提醒');};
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
