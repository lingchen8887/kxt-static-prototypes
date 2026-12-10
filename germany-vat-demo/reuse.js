(() => {
	const companyStorageKey='kxt-demo-reuse-companies-v1';
	const examples=[
		{id:'seed-1',name:'杭州仓序电子商务有限公司',code:'91330108MAKFQYYN6J',legal:'张三'},
		{id:'seed-2',name:'杭州亚版知识产权科技有限公司',code:'B472F19ZXWQEML3K8T',legal:'李四'},
		{id:'seed-3',name:'深圳创新数字科技有限公司',code:'D9VYPAE7UTXJ0R5FHC',legal:'王五'},
		{id:'seed-4',name:'广州未来智能科技有限公司',code:'M4Z2QGNLJKS8W1V7OY',legal:'赵六'},
		{id:'seed-5',name:'北京云端信息技术有限公司',code:'X5RC0TE9V1SPHGBWFD',legal:'孙七'},
		{id:'seed-6',name:'上海智联数据服务有限公司',code:'QWH6ZL3NMJK2YVTXE9',legal:'周八'}
	];
	let additions=[];
	try{const saved=JSON.parse(localStorage.getItem(companyStorageKey)||'[]');if(Array.isArray(saved))additions=saved.filter(company=>['id','name','code','legal'].every(key=>typeof company?.[key]==='string'));}
	catch{additions=[];}
	let companies=[...examples,...additions],focusBeforeOpen=null,previousOverflow='';
	$('#searchReuse').innerHTML=icon('search');
	function render(){
		const term=$('#reuseKeyword').value.trim().toLocaleLowerCase();
		const filtered=companies.filter(company=>[company.name,company.code,company.legal].some(value=>value.toLocaleLowerCase().includes(term)));
		const tbody=$('#reuseRecords');tbody.replaceChildren();
		if(!filtered.length){const row=document.createElement('tr');row.className='reuse-empty';const cell=document.createElement('td');cell.colSpan=4;cell.textContent='暂无符合条件的公司';row.append(cell);tbody.append(row);return;}
		filtered.forEach(company=>{
			const row=document.createElement('tr');
			for(const value of [company.name,company.code,company.legal]){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}
			const operation=document.createElement('td');const button=document.createElement('button');button.type='button';button.className='link';button.textContent='一键复用';button.dataset.reuseCompany=company.id;button.onclick=()=>reuseCompany(company);operation.append(button);row.append(operation);tbody.append(row);
		});
	}
	function open(){
		focusBeforeOpen=document.activeElement;previousOverflow=document.body.style.overflow;
		$('#reuseKeyword').value='';render();$('#reuseModal').hidden=false;document.body.style.overflow='hidden';$('#reuseKeyword').focus();
	}
	function close(){ $('#reuseModal').hidden=true;document.body.style.overflow=previousOverflow;focusBeforeOpen?.focus({preventScroll:true}); }
	function reuseCompany(company){
		const fields=[['companyName',company.name],['companyCode',company.code],['legalName',company.legal]];
		const apply=()=>{
			for(const [name,value] of fields){
				const input=$(`[name=${name}]`);input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
			}
			close();$('#saveStatus').textContent='已复用资料，待保存';notify('资料已复用，请核对后保存');$('#company').scrollIntoView({behavior:'smooth',block:'start'});
		};
		const replacesValue=fields.some(([name,value])=>{const current=$(`[name=${name}]`).value.trim();return current&&current!==value;});
		if(!replacesValue){apply();return;}
		modal('确认复用资料','<p id="reuseConfirmText"></p>',[['取消',closeModal],['确认复用',()=>{closeModal();apply();},true]]);
		$('#reuseConfirmText').textContent=`将使用“${company.name}”的公司名称、营业执照号码和法人姓名替换当前对应内容。`;
	}
	function addCompany(){
		modal('新增公司','<form class="reuse-create-form" id="reuseCreateForm" novalidate><label for="reuseCompanyName"><span class="required">*</span>公司名称<input id="reuseCompanyName" name="name" placeholder="请输入公司名称" maxlength="100"><span class="error-message" hidden></span></label><label for="reuseCompanyCode"><span class="required">*</span>营业执照号码<input id="reuseCompanyCode" name="code" placeholder="请输入营业执照号码" maxlength="50"><span class="error-message" hidden></span></label><label for="reuseCompanyLegal"><span class="required">*</span>法人名称<input id="reuseCompanyLegal" name="legal" placeholder="请输入法人名称" maxlength="50"><span class="error-message" hidden></span></label></form>',[['取消',closeModal],['保存',saveCompany,true]]);
		$('#reuseCreateForm').onsubmit=event=>{event.preventDefault();saveCompany();};
		$('#reuseCreateForm').oninput=event=>{event.target.removeAttribute('aria-invalid');event.target.nextElementSibling.hidden=true;};
		$('#reuseCompanyName').focus();
	}
	function saveCompany(){
		const fields=[...$('#reuseCreateForm').querySelectorAll('input')];
		let firstInvalid=null;
		for(const input of fields){
			const invalid=!input.value.trim();input.setAttribute('aria-invalid',String(invalid));input.nextElementSibling.hidden=!invalid;input.nextElementSibling.textContent='请'+input.placeholder.slice(1);if(invalid)firstInvalid??=input;
		}
		if(firstInvalid){firstInvalid.focus();return;}
		const company={id:crypto.randomUUID(),name:fields[0].value.trim(),code:fields[1].value.trim().toUpperCase(),legal:fields[2].value.trim()};
		if(companies.some(item=>item.code.toUpperCase()===company.code)){
			const input=fields[1];input.setAttribute('aria-invalid','true');input.nextElementSibling.textContent='该营业执照号码已存在';input.nextElementSibling.hidden=false;input.focus();return;
		}
		const next=[...additions,company];
		try{localStorage.setItem(companyStorageKey,JSON.stringify(next));}
		catch{notify('当前浏览器无法保存公司资料，请稍后重试');return;}
		additions=next;companies=[...examples,...additions];$('#reuseKeyword').value='';render();closeModal();notify('公司已新增');
	}
	$('#closeReuse').onclick=close;
	$('#searchReuse').onclick=render;
	$('#reuseKeyword').onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();render();}};
	$('#addReuseCompany').onclick=addCompany;
	document.addEventListener('reuse:open',open);
	document.addEventListener('keydown',event=>{
		if($('#reuseModal').hidden||!$('#genericModal').hidden||event.target.closest('#genericModal'))return;
		if(event.key==='Escape'){event.preventDefault();close();}
		if(event.key==='Tab'){
			const focusable=[...$('#reuseModal').querySelectorAll('button,input')].filter(control=>!control.disabled);
			if(event.shiftKey&&document.activeElement===focusable[0]){event.preventDefault();focusable.at(-1).focus();}
			else if(!event.shiftKey&&document.activeElement===focusable.at(-1)){event.preventDefault();focusable[0].focus();}
		}
	});
})();
