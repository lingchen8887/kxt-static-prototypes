(()=>{
	const panel=$('#guidePanel'),backdrop=$('#guideBackdrop'),input=$('#guideInput'),send=$('#guideSend'),conversation=$('#guideConversation'),suggestions=$('#guideSuggestions'),topic=$('#guideTopic');
	let previousFocus=null;
	function materialSummary(){
		const fields=$$('#materialForm .field').filter(field=>!field.hidden&&field.querySelector('input[type=file]'));
		const required=fields.filter(field=>field.hasAttribute('data-required')).length;
		return '当前主体和证件类型对应'+fields.length+'项上传材料，其中'+required+'项必填。请打开“准备材料清单”查看当前材料名称、格式与示例；标注“待确认”的材料按资料专员要求提供。';
	}
	function platformContext(){
		const platform=$('[name=platform]').value;
		return platform?'当前销售平台为'+platform+'。':'请先选择销售平台。';
	}
	function resolve(value){return typeof value==='function'?value():value;}
	const guides={
		'德国VAT资料填写':{
			field:'companyType',
			opening:'我会陪您完成德国VAT注册资料。请先选择中国大陆、香港或欧盟及其他公司，再按当前分支准备公司、法人、店铺和VAT信息。',
			questions:[
				['营业执照怎么上传？','中国大陆公司需上传加盖发证机关官方公章的纸质营业执照，边框完整、内容清晰且无水印。暂不支持电子营业执照，请先向当地市场监管（工商）部门申领纸质版。'],
				['如何填写公司注册地？','公司注册国家分为“中国大陆”“香港”“欧盟及其他公司”。中国大陆和香港公司不显示“公司注册地”；选择欧盟及其他公司时，再按登记文件填写实际注册国家或地区。'],
				['哪些是必填项？',()=> '带红色星号的字段均为必填。'+materialSummary()+'未准备完整时可以先保存草稿。']
			]
		},
		'营业执照':{
			field:'license',
			opening:'营业执照用于识别申请主体。中国大陆公司需提交加盖发证机关官方公章的纸质营业执照，边框完整、内容清晰且无水印；暂不支持电子营业执照。',
			questions:[
				['支持哪些文件格式？','支持 JPG、JPEG、PNG 和 PDF。图片建议使用原图，避免压缩后文字模糊。'],
				['香港公司需要上传哪些材料？','香港公司需上传公司注册证书（CR）和商业登记证（BR），均需边框完整、内容清晰且无水印。BR距离届满时间须不少于六个月，并填写生效日期和届满日期。'],
				['为什么提示图片不清晰？','可能是截图被压缩、拍摄偏暗或证件边缘被裁切。请重新拍摄整张证照，保证四角完整、反光较少。']
			]
		},
		'法人身份证文件（人像面）':{
			field:'idFront',
			opening:'请上传法人有效身份证件的人像面。证件四角、姓名和证件号码需要完整可见，并与法人信息保持一致。',
			questions:[
				['身份证和护照都可以吗？','可以按实际证件类型填写。如果选择法人护照，只需上传护照资料页，不需要再上传身份证反面。'],
				['证件边框需要完整吗？','需要。不要裁剪证件边缘，也不要用边框或贴纸遮挡重要信息。'],
				['可以直接拍手机相册里的图吗？','可以。请优先选择原图，确认文字清晰，避免水印和多次压缩。']
			]
		},
		'法人身份证文件（国徽面）':{
			field:'idBack',
			opening:'请上传法人身份证国徽面，确保照片清晰、边框完整，无反光、无遮挡，证件剩余有效期须不少于六个月。',
			questions:[
				['有效期有什么要求？','身份证剩余有效期须不少于六个月，请核对国徽面的有效期限。'],
				['切换护照后还要上传吗？','选择法人护照后，只需上传护照个人信息页；身份证人像面和国徽面不在当前材料清单中。']
			]
		},
		'法人护照资料页':{
			field:'passportFile',
			opening:'请上传法人护照个人信息页，确保照片清晰、边框完整，无反光、无遮挡；护照剩余有效期须不少于六个月。',
			questions:[
				['需要上传身份证吗？','选择法人护照时，不需要上传身份证人像面和国徽面。护照附件与身份证附件分别保存，请上传对应证件。'],
				['地址怎么填写？','护照分支填写“法人居住地址”，在同一地址区域填写国家或地区、城市、邮编和详细地址。']
			]
		},
		'公司章程':{
			field:'articlesFile',
			opening:'欧盟及其他公司需提供公司章程，请上传PDF文件。',
			questions:[
				['支持图片格式吗？','公司章程仅支持PDF，请上传清晰完整的PDF文件。'],
				['其他材料如何准备？',materialSummary]
			]
		},
		'前台店铺信息截图':{
			field:'storeFront',
			opening:'请上传前台店铺信息截图，确保店铺名称、主体信息和链接可见。不同平台的具体截图指引和最终示例尚待补充。',
			questions:[
				['应该截取哪个页面？','本字段为前台店铺信息截图，请提供能够识别店铺名称、主体信息和链接的前台页面。当前示例沿用原演示素材，最终平台指引和示例待补充。'],
				['店铺链接怎么获取？','请复制实际经营店铺的完整链接。各平台的具体入口以补充后的平台指引为准。'],
				['卖家记号在哪里找？',()=>platformContext()+'请按该平台后台实际展示的卖家/商家标识填写；具体平台字段映射和获取路径待补充。']
			]
		},
		'店铺链接':{
			field:'storeLink',
			opening:'店铺链接应指向实际经营的销售店铺，并与本次申请主体保持一致。请复制平台后台或前台店铺的完整地址。',
			questions:[
				['链接需要是后台链接吗？','通常前台店铺链接或后台店铺首页链接都可以。重点是能够识别店铺主体和店铺名称。'],
				['多个店铺怎么填写？','当前字段每次填写一个主要店铺链接；如服务涉及多店铺，请按资料专员要求补充说明。']
			]
		},
		'店铺名称':{
			field:'storeName',
			opening:'请填写销售平台中显示的店铺名称，不要填写公司简称或自定义备注。',
			questions:[
				['店铺名称和公司名称要一致吗？','不要求完全相同，但店铺必须属于本次申请主体。请按平台中实际展示的店铺名称填写。'],
				['可以填写中文名称吗？','按平台实际显示填写。如果后台主要显示英文名称，建议保留英文原文。']
			]
		},
		'卖家/商家记号（seller ID）':{
			field:'sellerId',
			opening:()=>platformContext()+'请填写对应平台的卖家/商家标识，切换平台后重新核对已填内容。具体平台字段映射待补充。',
			questions:[
				['在哪里查看 seller ID？',()=>platformContext()+'请按对应平台后台实际展示的标识填写，具体字段名称和获取路径待补充。'],
				['区分大小写吗？','当前未定义平台格式或清理规则，请保留后台原文，不自动更改大小写或删除字符。']
			]
		},
		'预估第一年销售额':{
			field:'yearOne',
			opening:'请填写预计在德国发生的首年销售金额。金额会用于评估业务规模，请按实际经营计划填写。',
			questions:[
				['单位和币种怎么填写？','金额栏填写数字，右侧单位显示“元”；如业务使用欧元，请以资料专员确认的填报口径为准。'],
				['没有销售数据怎么填？','可根据合理经营预测填写，不要随意填写极端值；如尚无法预测，请向资料专员确认。']
			]
		}
	};
	let currentTopic='德国VAT资料填写';
	function nearestGuide(label){
		return label==='法人身份证文件（正面）'?'法人身份证文件（人像面）':label;
	}
	function message(text,role='assistant'){
		const item=document.createElement('div');item.className='guide-message '+role;
		text.split(/(<b>.*?<\/b>)/g).forEach(part=>{
			const bold=part.match(/^<b>(.*)<\/b>$/);
			if(bold){const element=document.createElement('b');element.textContent=bold[1];item.append(element);}
			else item.append(document.createTextNode(part));
		});
		conversation.append(item);conversation.scrollIntoView({block:'nearest'});
	}
	function renderSuggestions(questions){
		suggestions.replaceChildren();
		for(const [label,answer] of questions){
			const button=document.createElement('button');button.type='button';button.textContent=label;
			button.onclick=()=>{message(label,'user');message(resolve(answer));};
			suggestions.append(button);
		}
	}
	function setTopic(value){
		const resolved=guides[value]?value:'德国VAT资料填写';
		const guide=guides[resolved];currentTopic=resolved;
		topic.textContent=resolved;
		conversation.replaceChildren();
		message('<b>'+resolve(guide.opening)+'</b>');
		renderSuggestions(guide.questions);
	}
	function open(value='德国VAT资料填写',trigger=document.activeElement){
		previousFocus=trigger;
		document.body.classList.remove('guide-collapsed');
		backdrop.hidden=false;panel.hidden=false;
		requestAnimationFrame(()=>panel.classList.add('open'));
		setTopic(value);input.value='';
		setTimeout(()=>input.focus({preventScroll:true}),250);
	}
	function close(){
		if(panel.hidden)return;
		panel.classList.remove('open');backdrop.hidden=true;
		window.setTimeout(()=>{panel.hidden=true;document.body.classList.remove('guide-collapsed');},240);
		previousFocus?.focus({preventScroll:true});
	}
	function collapse(){
		document.body.classList.add('guide-collapsed');
	}
	function expand(){
		document.body.classList.remove('guide-collapsed');
		input.focus({preventScroll:true});
	}
	function locate(field){
		const target=$(field.startsWith('#')?field:'[data-field="'+field+'"]');
		if(!target){message('我暂时没有找到这个字段，您可以告诉我字段名称，我会继续帮您定位。');return false;}
		message('已为您定位到“'+currentTopic+'”对应位置。您可以核对填写内容，我会继续留在左侧陪同。');
		target.classList.remove('guide-highlight');void target.offsetWidth;target.classList.add('guide-highlight');
		target.scrollIntoView({behavior:'smooth',block:'center'});
		target.querySelector('input,select,textarea,button')?.focus({preventScroll:true});
		setTimeout(()=>target.classList.remove('guide-highlight'),1600);
		return true;
	}
	function answer(text){
		const prompt=text.trim();if(!prompt)return;
		message(prompt,'user');
		const guide=guides[currentTopic]||guides['德国VAT资料填写'];
		const exact=guide.questions.find(([label])=>prompt.includes(label)||label.includes(prompt));
		if(exact){message(resolve(exact[1]));return;}
		if(prompt.includes('定位当前字段')){
			locate(guide.field);
			return;
		}
		if(/在哪里|定位|哪个位置/.test(prompt)){
			locate(guide.field);
			return;
		}
		if(/翻译|自动拼音/.test(prompt)){message('资料翻译机制尚待确认，当前演示未接入自动翻译服务。请按当前字段要求填写，具体翻译口径由资料专员确认。');return;}
		if(/格式|文件|图片|上传/.test(prompt)){
			message(currentTopic==='公司章程'||prompt.includes('公司章程')?'公司章程仅支持PDF文件。其他附件的格式请查看对应上传位置或“准备材料清单”。':'除公司章程仅支持PDF外，当前其他上传位置支持 JPG、JPEG、PNG 和 PDF。请按对应位置的提示准备清晰完整的文件。');
			return;
		}
		if(/必填|清单|材料/.test(prompt)){message('带红色星号的字段为必填。'+materialSummary());return;}
		if(/保存|草稿/.test(prompt)){message('资料未填完整时，可以先点击右上角“保存”，稍后回到本页继续填写。附件文件仅保留在当前页面会话内，重新打开后需要重选。');return;}
		if(/德国|VAT|税号/.test(prompt)){message('德国VAT信息应与实际经营计划保持一致。最终审核要求以税局和资料专员的实际反馈为准。');return;}
		message('我理解您想确认“'+prompt+'”。您可以点击上方常见问题，或选择“定位当前字段”；如果涉及具体税局口径，建议同步资料专员确认。');
	}
	document.addEventListener('click',event=>{
		const guideButton=event.target.closest('[data-guide]');
		if(guideButton){event.preventDefault();event.stopPropagation();open(nearestGuide(guideButton.dataset.guide),guideButton);return;}
		if(event.target.closest('#guideSuggestions,#guideConversation'))event.stopPropagation();
	});
	$('#guideClose').onclick=close;$('#guideMinimize').onclick=collapse;$('#guideHandle').onclick=expand;
	backdrop.onclick=close;
	send.onclick=()=>{const text=input.value;input.value='';answer(text);input.focus();};
	input.onkeydown=event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();send.click();}};
	panel.onkeydown=event=>{
		if(event.key==='Escape'){event.preventDefault();close();}
		if(event.key==='Tab'){
			const controls=[...panel.querySelectorAll('button,input,textarea')].filter(element=>!element.disabled&&element.offsetParent!==null);
			const first=controls[0],last=controls.at(-1);
			if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
			else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
		}
	};
	window.addEventListener('guide:open',event=>open(event.detail?.topic||'德国VAT资料填写',event.detail?.trigger||document.activeElement));
	window.addEventListener('guide:open-field',event=>open(nearestGuide(event.detail?.label||'德国VAT资料填写'),event.detail?.trigger||document.activeElement));
	window.addEventListener('guide:close',close);
})();
