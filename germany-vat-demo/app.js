const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
const storageKey = 'kxt-independent-germany-vat-v1';
let activeService = 0;
let dirty = false;
let signature = '';
let previousFocus;
let toastTimer;
const services = CompanyData.homeTodos.map(row=>[row.id,row.title,CompanyData.companies.find(c=>c.id===row.companyId).name]);
const groups = [['company','公司信息','building'],['legal','法人信息','user-round'],['store','店铺信息','store'],['vat','VAT税号信息','file-text']];
function notify(text) { $('#toast').textContent=text; $('#toast').hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').hidden=true,2800); }
function modal(title,body,actions) {
	previousFocus=document.activeElement;
	$('#genericTitle').textContent=title; $('#genericBody').innerHTML=body; $('#genericActions').replaceChildren();
	actions.forEach(([label,handler,primary])=>{const button=document.createElement('button');button.textContent=label;if(primary)button.className='primary';button.onclick=handler;$('#genericActions').append(button);});
	$('#genericModal').hidden=false; $('#closeGeneric').focus();
}
function closeModal(){ $('#genericModal').hidden=true; $('#genericModal .small-dialog').classList.remove('document-example-dialog'); previousFocus?.focus(); }
$('#closeGeneric').onclick=closeModal;
const navItems=[['shopping-bag','购买服务'],['refresh-cw','续费管理'],null,['layout-dashboard','工作台'],['box','合规资产'],null,['layers','服务管理'],['file-text','我的申报'],['book-open','知识产权'],null,['search','商标检索'],['lightbulb','专利检索'],null,['user-round','个人中心']];
$('#portalMenu').innerHTML=navItems.map(item=>item?`<button class="menu-item ${item[1]==='工作台'?'active':''}" data-menu="${item[1]}">${icon(item[0])}${item[1]}</button>`:'<div class="menu-separator"></div>').join('');
$('#portalMenu').onclick=e=>{
	const item=e.target.closest('[data-menu]');
	if(!item)return;
	if(item.dataset.menu==='合规资产'){AssetsWorkspace.open(e);return;}
	if(item.dataset.menu!=='工作台')notify('当前暂无'+item.dataset.menu+'记录');
};
$('#shortcuts').innerHTML=[['shopping-bag','购买服务'],['clipboard-list','续费管理'],['box','合规资产'],['clipboard-list','我的订单'],['mail','我的信件'],['receipt','我的发票']].map(item=>`<button class="shortcut">${icon(item[0])}${item[1]}</button>`).join('');
$$('.shortcut').forEach(button=>button.onclick=e=>{if(button.textContent.includes('合规资产'))AssetsWorkspace.open(e);else notify('暂无'+button.textContent+'记录');});
let selectedStat='待上传资料';
function renderRecords(){
	const term=$('#search').value.trim().toLowerCase();
	const submittedCount=services.filter(service=>window.CompanyWorkspace?.hasSubmitted(service[0])).length;
	for(const label of [$('.donut b'),$('[data-stat="待上传资料"] b')]){
		label.dataset.initial??=label.textContent;label.textContent=Number(label.dataset.initial)-submittedCount;
	}
	const rows=services.map((service,index)=>({service,index})).filter(({service})=>selectedStat==='待上传资料'&&!window.CompanyWorkspace?.hasSubmitted(service[0])&&(!term||service.some(value=>value.toLowerCase().includes(term))));
	$('#records').innerHTML=rows.length?rows.map(({service,index})=>{
		const todo=CompanyData.homeTodos[index],company=CompanyData.companies.find(c=>c.id===todo.companyId),attention=CompanyData.orders.find(o=>o.id===todo.id)?.attention||'请上传公司和法人资料，提交注册申请。';
		return `<tr><td class="co-mono">${service[0]}</td><td>${service[1]}</td><td><a class="co-home-name" href="#co/${todo.companyId}/profile">${service[2]}</a></td><td>德国</td><td><span class="todo-note">${attention}</span></td><td><button class="link" data-upload="${index}">去处理</button></td></tr>`;
	}).join(''):'<tr><td colspan="6" style="text-align:center;color:#9aa4b2;height:220px">暂无符合条件的待办事项</td></tr>';
	$('#resultCount').textContent='共 '+rows.length+' 条';
}
$('#searchButton').onclick=renderRecords;
$('#search').onkeydown=e=>{if(e.key==='Enter')renderRecords();};
$('#resetSearch').onclick=()=>{$('#search').value='';$('#countryFilter').value='德国';selectedStat='待上传资料';$$('.stat').forEach(item=>item.classList.toggle('active',item.dataset.stat===selectedStat));renderRecords();};
$$('.stat').forEach(button=>button.onclick=()=>{selectedStat=button.dataset.stat;$$('.stat').forEach(item=>item.classList.toggle('active',item===button));renderRecords();});
function startServiceUpload(index,button){
	if(!Number.isInteger(index)||!services[index])return;
	activeService=index;
	if(!services[activeService][1].includes('VAT')){notify('请选择德国VAT注册服务填写资料');return;}
	previousFocus=button;$('#reminder').hidden=false;$('#acknowledge').checked=false;$('#continueButton').disabled=true;$('#acknowledge').focus();
}
$('#records').onclick=e=>{
	const button=e.target.closest('[data-upload]');if(button)startServiceUpload(Number(button.dataset.upload),button);
};
function closeReminder(){ $('#reminder').hidden=true;previousFocus?.focus(); }
$('#acknowledge').onchange=e=>$('#continueButton').disabled=!e.target.checked;
$('#laterButton').onclick=$('#closeReminder').onclick=closeReminder;
$('#continueButton').onclick=()=>{if(!$('#acknowledge').checked)return;$('#reminder').hidden=true;openEditor();};
renderRecords();
let calendarMonth=11,calendarYear=2026;
function renderCalendar(){
	$('#calendarMonth').textContent=`${calendarYear}年${calendarMonth+1}月`;
	const first=(new Date(calendarYear,calendarMonth,1).getDay()+6)%7;
	const days=new Date(calendarYear,calendarMonth+1,0).getDate();
	$('#calendarGrid').innerHTML=['一','二','三','四','五','六','日'].map(d=>`<span>${d}</span>`).join('')+Array.from({length:42},(_,i)=>{
		const date=new Date(calendarYear,calendarMonth,i-first+1),day=date.getDate(),outside=i<first||i>=first+days;
		return `<button class="${outside?'muted':''} ${!outside&&calendarMonth===11&&calendarYear===2026&&day===3?'selected':''}" data-date="${date.getFullYear()}-${date.getMonth()+1}-${day}">${day}</button>`;
	}).join('');
}
$('#prevMonth').onclick=()=>{calendarMonth--;if(calendarMonth<0){calendarMonth=11;calendarYear--;}renderCalendar();};
$('#nextMonth').onclick=()=>{calendarMonth++;if(calendarMonth>11){calendarMonth=0;calendarYear++;}renderCalendar();};
$('#todayButton').onclick=()=>{calendarMonth=11;calendarYear=2026;renderCalendar();$('#calendarDate').textContent='2026年12月03日';};
$('#calendarGrid').onclick=e=>{const button=e.target.closest('[data-date]');if(button){$$('#calendarGrid button').forEach(b=>b.classList.remove('selected'));button.classList.add('selected');$('#calendarDate').textContent=button.dataset.date.replace('-','年').replace('-','月')+'日';}};
$('#calendarMore').onclick=()=>notify('当前月份暂无其他待办事项');
$('#createEvent').onclick=()=>modal('创建事项','<label>事项名称<input id="eventName" placeholder="请输入事项名称" maxlength="60"></label><p id="eventError" class="red"></p>',[['取消',closeModal],['创建',()=>{const name=$('#eventName').value.trim();if(!name){$('#eventError').textContent='请输入事项名称';return;}const empty=$('.empty-calendar');empty.replaceChildren();const text=document.createElement('span');text.textContent=name;empty.append(text);closeModal();notify('事项已创建');},true]]);
renderCalendar();
function input(name,type='text',placeholder='请输入内容',extra=''){return `<input name="${name}" type="${type}" placeholder="${placeholder}" ${extra}>`;}
function select(name,options,placeholder='请选择内容'){return `<select name="${name}"><option value="">${placeholder}</option>${options.map(option=>`<option>${option}</option>`).join('')}</select>`;}
function field(label,name,content,required=true,hint=''){
	return `<div class="field" data-field="${name}" ${required?'data-required="true"':''}><label class="field-label" for="${name}">${required?'<span class="required">*</span>':''}${label}</label><div class="field-control">${content}${hint?`<p class="hint">${hint}</p>`:''}<div class="error-message" hidden></div></div></div>`;
}
function simple(label,name,type='text',hint=''){return field(label,name,input(name,type,type==='date'?'请选择日期':'请输入内容'),true,hint);}
function upload(label,name,example='store',guide=false,hint='上传清晰完整的JPG/PNG/JPEG/PDF文件。',required=true,accept='.jpg,.jpeg,.png,.pdf'){
	const sample=example?`<button type="button" class="example" data-example="${example}" aria-label="查看${label}示例"><img src="assets/${example}.png" alt="${label}示例"><span class="example-badge">示例</span></button>`:`<div class="example-placeholder">${icon('file-text')}<span>示例待补</span></div>`;
	return field(label,name,`<div class="upload-row"><label class="upload-button"><input type="file" name="${name}" accept="${accept}" aria-label="${label}"><span class="plus">＋</span><span class="upload-label">${accept==='.pdf'?'上传文件':'上传图片'}</span></label>${sample}<div class="upload-hint">${guide?'<button type="button" class="link" data-guide="'+label+'">AI引路</button><br>':''}${hint}</div></div>`,required);
}
function segment(name,options){return `<div class="segmented">${options.map((text,index)=>`<label><input type="radio" name="${name}" value="${text}" ${index===0?'checked':''}>${text}</label>`).join('')}</div>`;}
function amount(label,name,currency,unit){return field(label,name,`<div class="compound"><select name="${name}Currency" aria-label="${label}币种"><option>${currency}</option>${currency==='CNY'?'<option>EUR</option><option>HKD</option>':''}</select>${input(name,'number','请输入内容','min="0" step="0.01"')}<span class="unit">${unit}</span></div>`);}
function withGuide(label,name){return field(label,name,`<div class="with-guide">${input(name)}<button type="button" class="link" data-guide="${label}">AI引路</button></div>`);}
const company=field('公司注册国家','companyType',segment('companyType',['中国大陆','香港','欧盟及其他公司']))+
	upload('营业执照','license','license',false,'1. 营业执照边框完整、内容清晰，图片无水印。<br>2. 营业执照需加盖发证机关的官方公章。<br>3. 暂不支持使用电子营业执照注册。如仅持有电子营业执照，请先向当地市场监管（工商）部门申领纸质版。')+
	upload('公司注册证书（CR）','crFile',null,false,'CR文件请保证边框完整、内容清晰，图片无水印。')+
	upload('商业登记证（BR）','brFile',null,false,'① 请上传边框完整、内容清晰且无水印的 BR 文件；<br>② BR 文件的距离届满时间须不少于六个月。')+
	field('公司注册地','companyCountry',select('companyCountry',['德国','法国','意大利','西班牙','波兰','捷克','荷兰','美国','英国','其他国家或地区']))+
	simple('公司名称','companyName')+simple('统一社会信用编码','companyCode')+simple('公司登记机关','companyAuthority')+
	simple('公司成立日期','companyFounded','date')+simple('营业执照签发日期','licenseDate','date')+
	field('营业执照签发日期','brPeriod',`<div class="date-range"><label>生效日期${input('brStart','date','请选择生效日期')}</label><span>至</span><label>届满日期${input('brEnd','date','请选择届满日期')}</label></div>`)+
	amount('公司注册资本','companyCapital','CNY','元')+simple('公司常用联系邮箱','companyEmail','email')+
	field('公司常用联系电话','companyPhone',`<div class="phone"><select name="phoneCode" aria-label="电话区号"><option>+86</option><option>+852</option><option>+49</option></select>${input('companyPhone','tel','请输入电话号码')}</div>`);
const companyEu=field('IBAN','iban',input('iban'),false)+field('SWIFT','swift',input('swift'),false)+field('账户持有者','accountHolder',input('accountHolder'),false)+field('银行名称','bankName',input('bankName'),false)+
	upload('公司章程','articlesFile',null,false,'请上传公司章程，格式为PDF。',true,'.pdf')+
	upload('VAT登记证明文件','vatCertificate',null,false,'请上传VAT登记证明文件。',false)+
	upload('额外附件','extraFile',null,false,'② 如为美国注册公司，请上传美国税务居民证明（6166）文件；<br>③ 如为欧盟注册公司，请上传当地法人的租住证明及水、电、网费账单；<br>④ 如需提供其他补充材料，请在此处一并上传。',false);
const legal=field('证件类型','idType',segment('idType',['法人身份证','法人护照']))+
	upload('法人身份证文件（人像面）','idFront','id-front-ai-v1',false,'1. 请上传法定代表人身份证的人像面（正面）。<br>2. 确保照片清晰、边框完整，无反光、无遮挡。')+
	upload('法人身份证文件（国徽面）','idBack','id-back-ai-v1',false,'1. 请上传法定代表人身份证的国徽面（反面）。<br>2. 确保照片清晰、边框完整，无反光、无遮挡。<br>3. 身份证的剩余有效期须不少于六个月。')+
	upload('法人护照资料页','passportFile',null,false,'① 请上传法定代表人护照的个人信息页；<br>② 确保照片清晰、边框完整，无反光、无遮挡；<br>③ 护照的剩余有效期须不少于六个月。')+
	simple('法人姓名','legalName')+
	simple('法人身份证号码','legalId')+simple('法人护照号码','passportNumber')+simple('法人出生日期','legalBirth','date')+
	field('法人身份证地址','legalAddress',`<div class="address-box"><div class="legal-address-grid">${input('legalCountry','text','国家或地区')}${input('legalCity','text','城市')}${input('legalPostcode','text','邮政编码')}</div><textarea name="legalAddress" placeholder="请输入详细地址" maxlength="100"></textarea></div>`)+
	field('法人性别','gender','<div class="radio-line"><label><input type="radio" name="gender" value="女">女</label><label><input type="radio" name="gender" value="男">男</label></div>')+
	field('法人签字','signature',`<div class="signature-panel" id="signatureButton" role="button" tabindex="0" aria-label="打开法人签字演示">
		<div class="signature-sample" aria-label="签名示例"><img src="assets/signature-example.png" alt="拼音签名示例"><span class="signature-badge">示例</span></div>
		<div class="signature-qr" aria-hidden="true"><img src="assets/signature-qr.png" alt=""></div>
		<div class="signature-copy"><p>1.请微信扫码，用拼音签字（先名后姓）。</p><p>2.此签名用于VAT业务（注册 / 转代理 / 注销等）。</p></div>
		<div class="signature-status" hidden role="presentation"></div>
	</div>`);
const store=field('销售平台','platform',select('platform',['亚马逊','eBay','其他']))+
	withGuide('店铺链接','storeLink')+withGuide('店铺名称','storeName')+withGuide('卖家/商家记号（seller ID）','sellerId')+
	field('销售商品类型','productType',select('productType',['家居用品','电子产品','服装服饰','美妆个护','玩具','其他']))+
	simple('店铺后台公司名称（拼音/英文）','storeCompany','text','请仔细核对店铺主体公司名称，确认无误后再提交。')+
	upload('前台店铺信息截图','storeFront','store',true,'请上传前台店铺信息截图，确保店铺名称、主体信息和链接可见。')+
	field('店铺详细地址','storeAddress',`<textarea name="storeAddress" placeholder="请输入店铺详细地址" maxlength="220"></textarea><p class="hint">填写完整地址后，可拆分填写省份、城市、邮编、街道与门牌号。</p><div class="address-box" style="margin-top:16px"><b>地址信息</b><div class="address-result">${input('storeProvince','text','省份')}${input('storeCity','text','城市')}${input('storePostcode','text','邮政编码')}${input('storeStreet','text','街道')}${input('storeNumber','text','门牌号')}<input name="storeAddressExtra" class="wide" placeholder="请输入地址补充信息"></div><p class="hint">如有楼栋、楼层、房间号等其他地址信息，可在此补充；无则无需填写。</p></div>`)+
	amount('预估第一年销售额','yearOne','EUR','元')+amount('预估第二年销售额','yearTwo','EUR','元')+
	upload('卖家/商家记号截图','sellerShot','store',true)+upload('店铺主体信息截图（营业执照）','storeLicense','store')+
	upload('店铺销售记录截图','salesShot','store')+upload('德国海外仓管理页截图','warehouseShot','store')+
	field('商品履约模式','fulfilmentMode',select('fulfilmentMode',['全托管','半托管','普通'],'请选择演示方案'),true,'用于切换演示场景；正式模式由购买的服务商品确定。')+
	'<div id="warehouseArea"><h3 class="subheading">仓储信息</h3><div class="info-banner"><b>●</b>请如实填写海外仓信息。如需配合税局核实，请提前与海外仓联系人确认。</div>'+
	field('仓储信息','warehouseContact',`<div class="inline-warehouse">${input('warehouseCompany','text','海外仓服务公司名称')}${input('warehousePhone','tel','海外仓服务联系电话')}${input('warehousePerson','text','海外仓服务联系人')}</div>`)+
	simple('海外仓服务公司地址','warehouseCompanyAddress')+simple('海外仓储所在城市','warehouseCity')+simple('海外仓储地址','warehouseAddress')+'</div>';
const vat=simple('期望税号生效日期','effectiveDate','date','请按实际业务需要填写，最终生效日期以税局确认为准。');
$('#formSections').innerHTML=groups.map(([id,title],index)=>`<section class="form-section" id="${id}"><h2>${title}</h2>${[company+companyEu,legal,store,vat][index]}</section>`).join('');
$('#sectionNav').innerHTML=groups.map(([id,title,symbol])=>`<a href="#${id}" ${id==='company'?'class="active"':''}>${icon(symbol)}${title}<span class="progress" data-progress="${id}">0%</span></a>`).join('');
// 为生成的普通字段绑定标签，复杂字段由内部标签或名称提供访问标识。
$$('#materialForm input,#materialForm select,#materialForm textarea').forEach((control,index)=>{if(control.name){control.id=control.type==='radio'?control.name+'-'+index:control.name;control.setAttribute('aria-label',control.getAttribute('aria-label')||control.closest('.field')?.querySelector('.field-label')?.textContent.replace('*','')||control.placeholder||control.name);}});
function fileName(inputControl,name){
	const box=inputControl.closest('.upload-button');
	box.querySelector('.upload-preview')?.remove();box.querySelector('.upload-file-actions')?.remove();box.classList.remove('has-thumbnail','has-attachment');delete box.dataset.previewKey;
	box.querySelector('.plus')?.remove();box.querySelector('.upload-label')?.remove();box.querySelector('.file-name')?.remove();
	const span=document.createElement('span');span.className='file-name';span.textContent=name;box.append(span);
}
$('#materialForm').addEventListener('change',e=>{
	if(e.target.type==='file'&&e.target.files[0]){
		const file=e.target.files[0];
		const extension='.'+file.name.split('.').at(-1).toLowerCase();
		if(!e.target.accept.split(',').includes(extension)){e.target.value='';notify(e.target.accept==='.pdf'?'公司章程仅支持PDF文件':'请选择JPG、PNG、JPEG或PDF文件');return;}
		fileName(e.target,file.name);
		document.dispatchEvent(new CustomEvent('attachment:selected',{detail:{input:e.target,file}}));
	}
	if(e.target.name==='companyType')updateCompanyType(true);
	if(e.target.name==='idType')updateIdType();
	if(e.target.name==='platform')updatePlatform();
	if(e.target.name==='platform'||e.target.name==='fulfilmentMode')updateWarehouse();
	dirty=true;$('#saveStatus').textContent='有未保存的修改';updateProgress();
	document.dispatchEvent(new Event('form:branch'));
});
$('#materialForm').addEventListener('input',e=>{dirty=true;$('#saveStatus').textContent='有未保存的修改';const row=e.target.closest('.field');if(row){row.classList.remove('invalid');row.querySelector('.error-message').hidden=true;}updateProgress();});
function setFieldVisible(name,visible){
	const row=$('[data-field="'+name+'"]');
	row.hidden=!visible;
	if(!visible){row.classList.remove('invalid');row.querySelector('.error-message').hidden=true;}
}
function setFieldLabel(name,label){
	const row=$('[data-field="'+name+'"]');
	row.querySelector('.field-label').innerHTML=(row.hasAttribute('data-required')?'<span class="required">*</span>':'')+label;
}
function updateCompanyType(resetCurrency=false){
	const type=$('[name=companyType]:checked')?.value||'中国大陆';
	const mainland=type==='中国大陆',hongKong=type==='香港',overseas=type==='欧盟及其他公司';
	for(const name of ['crFile','brFile','brPeriod'])setFieldVisible(name,hongKong);
	for(const name of ['license','licenseDate','companyCapital'])setFieldVisible(name,!hongKong);
	setFieldVisible('companyAuthority',!hongKong);setFieldVisible('companyCountry',overseas);
	for(const name of ['iban','swift','accountHolder','bankName','articlesFile','vatCertificate','extraFile'])setFieldVisible(name,overseas);
	setFieldLabel('companyCode',mainland?'统一社会信用编码':hongKong?'登记证号码':'公司营业执照编码');
	const code=$('[name=companyCode]');
	code.placeholder=mainland?'请输入18位统一社会信用编码':hongKong?'请输入登记证号码':'请输入公司营业执照编码';
	code.maxLength=50;
	const row=code.closest('.field');row.classList.remove('invalid');row.querySelector('.error-message').hidden=true;
	$('[data-field=license] .upload-hint').innerHTML=mainland?'① 营业执照边框完整、内容清晰，图片无水印；<br>② 营业执照需加盖发证机关的官方公章；<br>③ 暂不支持使用电子营业执照注册。如仅持有电子营业执照，请先向当地市场监管（工商）部门申领纸质版。':'请上传边框完整、内容清晰、无水印的公司登记文件。';
	if(resetCurrency&&mainland)$('[name=companyCapitalCurrency]').value='CNY';
}
function updateIdType(){
	const passport=$('[name=idType]:checked')?.value==='法人护照';
	for(const name of ['idFront','idBack','legalId'])setFieldVisible(name,!passport);
	for(const name of ['passportFile','passportNumber'])setFieldVisible(name,passport);
	setFieldLabel('legalAddress',passport?'法人居住地址':'法人身份证地址');
}
function updatePlatform(){
	const platform=$('[name=platform]').value;
	const id=$('[name=sellerId]');id.dataset.platform=platform;id.placeholder=platform?'请输入'+platform+'的卖家/商家标识':'请先选择销售平台';id.disabled=!platform;
	let hint=$('[data-field=sellerId] .hint');
	if(!hint){hint=document.createElement('p');hint.className='hint';$('[data-field=sellerId] .field-control').append(hint);}
	hint.textContent=platform?'请核对'+platform+'后台标识；切换平台后请重新核对已填内容。':'请先选择销售平台，再填写对应的卖家/商家标识。';
}
const warehouseNames=['warehouseCompany','warehousePhone','warehousePerson','warehouseCompanyAddress','warehouseCity','warehouseAddress'];
const managedWarehouse={warehouseCompany:'跨信通合作仓（演示）',warehousePhone:'演示联系电话',warehousePerson:'演示联系人',warehouseCompanyAddress:'德国演示服务地址',warehouseCity:'柏林（演示）',warehouseAddress:'演示仓储地址'};
let warehouseState='',manualWarehouse={};
function updateWarehouse(){
	if(warehouseState==='manual')manualWarehouse=Object.fromEntries(warehouseNames.map(name=>[name,$('[name='+name+']').value]));
	const mode=$('[name=fulfilmentMode]').value,platform=$('[name=platform]').value;
	const next=mode==='全托管'?'managed':mode&&platform&&platform!=='亚马逊'?'manual':'pending';
	for(const name of warehouseNames){
		const control=$('[name='+name+']');
		control.disabled=next!=='manual';
		if(next!==warehouseState)control.value=next==='managed'?managedWarehouse[name]:next==='manual'?(manualWarehouse[name]||''):'';
	}
	for(const name of ['warehouseContact','warehouseCompanyAddress','warehouseCity','warehouseAddress']){
		const row=$('[data-field='+name+']');row.toggleAttribute('data-required',next!=='pending');
		setFieldLabel(name,{warehouseContact:'仓储信息',warehouseCompanyAddress:'海外仓服务公司地址',warehouseCity:'海外仓储所在城市',warehouseAddress:'海外仓储地址'}[name]);
		row.classList.remove('invalid');row.querySelector('.error-message').hidden=true;
	}
	$('#warehouseArea').classList.toggle('warehouse-locked',next!=='manual');
	$('#warehouseArea .info-banner').textContent=next==='managed'?'全托管：已带出合作仓演示资料，当前信息不可编辑。':next==='manual'?'请填写实际海外仓信息，并提前与海外仓联系人确认。':!mode?'请选择商品履约模式。':!platform?'请先选择销售平台。':'亚马逊半托管/普通模式的仓储规则待确认。';
	warehouseState=next;
}
function showSignature(){
	modal('法人签字','<div class="signature-modal-flow"><div class="signature-modal-qr"><img src="assets/signature-qr.png" alt="签字二维码"><span>扫码签字示例</span></div><div><p>请使用微信扫码，按法人姓名拼音签字（先名后姓）。</p><p>此签名用于VAT业务（注册 / 转代理 / 注销等）。</p><p class="signature-demo-note">演示环境不连接真实签字服务。请在下方输入拼音姓名模拟扫码完成。</p><label>拼音签名<input id="signatureName" placeholder="例如：San Zhang" maxlength="80"></label><p id="signatureError" class="red"></p></div></div>',[['取消',closeModal],['模拟扫码完成',()=>{const value=$('#signatureName').value.trim();if(!value){$('#signatureError').textContent='请输入签字姓名';return;}signature=value;renderSignature();dirty=true;updateProgress();closeModal();},true]]);
	$('#signatureName').value=signature;
}
function renderSignature(){
	const panel=$('#signatureButton'),status=panel.querySelector('.signature-status');
	panel.classList.toggle('signed',!!signature);panel.setAttribute('aria-label',signature?'法人已签字：'+signature:'打开法人签字演示');
	status.hidden=!signature;status.textContent=signature?'已签字：'+signature:'';
	panel.querySelector('.signature-copy').innerHTML=signature?'<p>签名已提交，可再次扫码重新签字。</p><p>此签名用于VAT业务（注册 / 转代理 / 注销等）。</p>':'<p>1.请微信扫码，用拼音签字（先名后姓）。</p><p>2.此签名用于VAT业务（注册 / 转代理 / 注销等）。</p>';
}
$('#signatureButton').onclick=showSignature;
$('#signatureButton').onkeydown=event=>{
	if(event.target!==event.currentTarget)return;
	if(event.key==='Enter'||event.key===' '){event.preventDefault();showSignature();}
};
$('#guideButton').onclick=event=>{
	event.preventDefault();event.stopPropagation();
	window.dispatchEvent(new CustomEvent('guide:open',{detail:{topic:'德国VAT资料填写',trigger:event.currentTarget}}));
};
document.addEventListener('click',e=>{
	const guide=e.target.closest('[data-guide]');
	if(guide){
		e.preventDefault();e.stopPropagation();
		window.dispatchEvent(new CustomEvent('guide:open-field',{detail:{label:guide.dataset.guide,trigger:guide}}));
		return;
	}
	const example=e.target.closest('[data-example]');
	if(example){
		modal('资料示例',`<img class="document-example-preview" src="assets/${example.dataset.example}.png" alt="资料示例">`,[['关闭',closeModal,true]]);
		$('#genericModal .small-dialog').classList.add('document-example-dialog');
	}
});
function snapshot(){
	const values={},files={},previews={};
	$$('#materialForm input,#materialForm select,#materialForm textarea').forEach(control=>{
		if(!control.name)return;
		if(control.type==='file'){const box=control.closest('.upload-button');const label=box.querySelector('.file-name');if(label)files[control.name]=label.textContent;if(box.dataset.previewKey)previews[control.name]=box.dataset.previewKey;}
		else if(control.type==='radio'){if(control.checked)values[control.name]=control.value;}
		else values[control.name]=control.value;
	});
	const warehouseManual=warehouseState==='manual'?Object.fromEntries(warehouseNames.map(name=>[name,$('[name='+name+']').value])):manualWarehouse;
	return {version:2,values,files,previews,signature,warehouseManual};
}
function restore(data){
	$('#materialForm').reset();signature=data?.signature||'';warehouseState='';manualWarehouse=data?.warehouseManual||{};
	$$('.upload-button').forEach(box=>{box.querySelector('.file-name')?.remove();box.querySelector('.upload-preview')?.remove();box.querySelector('.upload-file-actions')?.remove();box.classList.remove('has-thumbnail','has-attachment');delete box.dataset.previewKey;if(!box.querySelector('.plus'))box.insertAdjacentHTML('beforeend','<span class="plus">＋</span><span class="upload-label">'+(box.querySelector('input').accept==='.pdf'?'上传文件':'上传图片')+'</span>');});
	if(data){
		const values={...data.values};
		// 旧草稿仅迁移仍存在的字段，移除的占股与股东数据不再回填。
		if(values.companyType==='中国公司及其他'){
			const country=values.companyCountry;
			values.companyType=['中国香港','香港'].includes(country)?'香港':country&&!['中国大陆','中国'].includes(country)?'欧盟及其他公司':'中国大陆';
		}else values.companyType=({'香港公司':'香港','中国香港':'香港'})[values.companyType]||values.companyType||'中国大陆';
		$$('#materialForm input,#materialForm select,#materialForm textarea').forEach(control=>{
			if(control.type==='file'){if(data.files?.[control.name])fileName(control,data.files[control.name]);}
			else if(control.name in values){if(control.type==='radio')control.checked=control.value===values[control.name];else control.value=values[control.name];}
		});
		if(!data.version&&values.idType==='法人护照'&&data.files?.idFront){
			// 旧版共用证件上传位，避免把旧身份证图片误认成护照。
			const box=$('[name=idFront]').closest('.upload-button');box.querySelector('.file-name')?.remove();
			notify('旧草稿的法人护照请重新上传至护照资料页');
		}
		if(!data.warehouseManual&&values.fulfilmentMode!=='全托管')manualWarehouse=Object.fromEntries(warehouseNames.map(name=>[name,values[name]||'']));
	}
	$$('.invalid').forEach(row=>row.classList.remove('invalid'));$$('.error-message').forEach(message=>message.hidden=true);
	document.dispatchEvent(new CustomEvent('attachment:restore',{detail:data}));
	renderSignature();updateCompanyType();updateIdType();updatePlatform();updateWarehouse();updateProgress();dirty=false;
	document.dispatchEvent(new Event('form:branch'));
}
function getDraft(){try{return JSON.parse(localStorage.getItem(storageKey+'-'+activeService)||'null');}catch{return null;}}
function saveDraft(){
	try{localStorage.setItem(storageKey+'-'+activeService,JSON.stringify(snapshot()));dirty=false;$('#saveStatus').textContent='草稿已保存';notify('草稿已保存，可稍后继续填写');return true;}
	catch{notify('当前浏览器无法保存草稿，请保持页面打开');return false;}
}
$('#saveButton').onclick=saveDraft;
function openEditor(){
	window.CompanyWorkspace?.beginEdit();
	$('#dashboard').hidden=true;$('#editor').hidden=false;$('#serviceLabel').textContent=services[activeService][2]+'　｜　德国VAT注册+申报';restore(getDraft());$('#saveStatus').textContent=getDraft()?'已恢复草稿':'';window.scrollTo(0,0);$('#backButton').focus();
}
function leaveEditor(){ $('#editor').hidden=true;$('#dashboard').hidden=false;dirty=false;if(!window.CompanyWorkspace?.resume())window.scrollTo(0,0); }
function requestLeave(){
	if(!dirty){leaveEditor();return;}
	modal('保存当前资料？','<p>当前资料有未保存的修改，保存后可继续填写。</p>',[['继续填写',closeModal],['放弃修改',()=>{closeModal();leaveEditor();}],['保存并返回',()=>{if(saveDraft()){closeModal();leaveEditor();}},true]]);
}
$('#backButton').onclick=$('#cancelButton').onclick=requestLeave;
$('#reuseButton').onclick=()=>document.dispatchEvent(new CustomEvent('reuse:open'));
function isFilled(row){
	if(row.dataset.field==='signature')return !!signature;
	const scoped=row.querySelector(':scope > .field-control');
	const controls=scoped?[...scoped.querySelectorAll('input,select,textarea')].filter(c=>!c.name.endsWith('Currency')&&c.name!=='phoneCode'&&c.name!=='storeAddressExtra'):[];
	const radios=controls.filter(c=>c.type==='radio');if(radios.length)return radios.some(c=>c.checked);
	return controls.length>0&&controls.every(c=>c.type==='file'?!!c.closest('.upload-button').querySelector('.file-name'):!!String(c.value).trim());
}
function updateProgress(){
	groups.forEach(([id])=>{const rows=$$('#'+id+' .field[data-required]').filter(row=>!row.hidden);const filled=rows.filter(isFilled).length;const pct=Math.round(filled/rows.length*100);$(`[data-progress=${id}]`).textContent=pct===100?'✓':pct+'%';});
}
$('#submitButton').onclick=()=>{
	let firstInvalid=null,count=0;
	$$('#materialForm .field[data-required]').filter(row=>!row.hidden).forEach(row=>{
		let message=isFilled(row)?'':'请完善此项资料';
		const bad=[...row.querySelectorAll('input')].find(control=>control.value&&!control.checkValidity());if(bad)message=bad.type==='email'?'请输入有效的邮箱地址':'请核对输入格式或数值范围';
		if(row.dataset.field==='companyCode'&&$('[name=companyType]:checked').value==='中国大陆'&&$('[name=companyCode]').value.trim().length!==18)message='请输入18位统一社会信用编码';
		if(row.dataset.field==='brPeriod'&&isFilled(row)){
			const start=$('[name=brStart]').value,end=$('[name=brEnd]').value;
			const today=new Date(),minimum=new Date(today.getFullYear(),today.getMonth()+6,1);
			minimum.setDate(Math.min(today.getDate(),new Date(minimum.getFullYear(),minimum.getMonth()+1,0).getDate()));
			const date=[minimum.getFullYear(),String(minimum.getMonth()+1).padStart(2,'0'),String(minimum.getDate()).padStart(2,'0')].join('-');
			if(start>end)message='届满日期不得早于生效日期';
			else if(end<date)message='BR文件距离届满时间须不少于六个月';
		}
		row.classList.toggle('invalid',!!message);const error=row.querySelector('.error-message');error.textContent=message;error.hidden=!message;if(message){firstInvalid??=row;count++;}
	});
	if(firstInvalid){firstInvalid.scrollIntoView({behavior:'smooth',block:'center'});firstInvalid.querySelector('input,select,textarea,button')?.focus({preventScroll:true});notify('还有 '+count+' 项资料需要核对');return;}
	modal('确认提交资料','<p>请确认填写信息与上传资料真实、准确、完整。</p><p>本次提交将在独立演示中完成，不会发送至业务系统。</p>',[['返回核对',closeModal],['确认提交',()=>{if(!saveDraft())return;closeModal();window.CompanyWorkspace?.submitted(activeService);const back=window.CompanyWorkspace?.isOpen()?'返回公司详情':'返回工作台';modal('资料提交成功','<p>德国VAT注册资料已完成演示提交。</p>',[['继续查看',closeModal],[back,()=>{closeModal();leaveEditor();},true]]);},true]]);
};
const observer=new IntersectionObserver(entries=>{const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);if(visible.length)$$('.section-nav a').forEach(link=>link.classList.toggle('active',link.hash==='#'+visible[0].target.id));},{rootMargin:'-100px 0px -55% 0px'});
$$('.form-section').forEach(section=>observer.observe(section));
document.addEventListener('keydown',e=>{
	const overlay=!$('#genericModal').hidden?$('#genericModal'):!$('#reminder').hidden?$('#reminder'):null;
	if(!overlay)return;
	if(e.key==='Escape'){if(overlay.id==='reminder')closeReminder();else closeModal();}
	if(e.key==='Tab'){const controls=[...overlay.querySelectorAll('button,input,select,textarea,a[href]')].filter(control=>!control.disabled&&!control.hidden);const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
updateCompanyType();updateIdType();updatePlatform();updateWarehouse();updateProgress();
