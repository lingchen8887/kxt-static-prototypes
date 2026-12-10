(() => {
	const sections=[['company','公司信息'],['legal','法人代表信息'],['store','店铺信息']];
	let previousFocus=null,previousOverflow='';
	function render(){
		$('#materialsRows').replaceChildren();
		for(const [id,label] of sections){
			const fields=$$('#'+id+' .field').filter(field=>!field.hidden&&field.querySelector('input[type=file]'));
			fields.forEach((field,index)=>{
				const input=field.querySelector('input[type=file]');
				const materialName=field.querySelector('.field-label').textContent.replace('*','').trim();
				const row=document.createElement('tr');row.dataset.field=input.name;
				if(index===0){const cell=document.createElement('td');cell.rowSpan=fields.length;cell.textContent=label;row.append(cell);}
				const format=input.accept.split(',').map(extension=>extension.trim().replace(/^\./,'').toUpperCase()).filter(Boolean).join('、')+'格式';
				for(const text of [materialName,field.hasAttribute('data-required')?'必填':'待确认',format]){
					const cell=document.createElement('td');cell.textContent=text;row.append(cell);
				}
				const sample=document.createElement('td'),button=document.createElement('button');
				button.type='button';button.className='link';button.textContent='查看示例';button.setAttribute('aria-label','查看'+materialName+'示例');
				button.onclick=()=>{
					modal(materialName+'示例','',[['关闭',closeModal,true]]);
					const source=field.querySelector('.example img');
					if(source){const image=document.createElement('img');image.src=source.src;image.alt=materialName+'示例';$('#genericBody').append(image);}
					else{const empty=document.createElement('div');empty.className='material-example-empty';empty.innerHTML=icon('file-text');const text=document.createElement('span');text.textContent='暂无示例文件';empty.append(text);$('#genericBody').append(empty);}
				};
				sample.append(button);row.append(sample);$('#materialsRows').append(row);
			});
		}
	}
	function open(){
		previousFocus=document.activeElement;previousOverflow=document.body.style.overflow;
		render();
		$('#materialsModal').hidden=false;document.body.style.overflow='hidden';$('.materials-body').scrollTop=0;$('#closeMaterials').focus();
	}
	function close(){ $('#materialsModal').hidden=true;document.body.style.overflow=previousOverflow;previousFocus?.focus({preventScroll:true}); }
	$('#materialsButton').onclick=open;
	$('#closeMaterials').onclick=close;
	$('#startMaterials').onclick=()=>{close();$('#company').scrollIntoView({behavior:'smooth',block:'start'});$('#materialForm input').focus({preventScroll:true});};
	document.addEventListener('form:branch',render);
	render();
	document.addEventListener('keydown',event=>{
		if($('#materialsModal').hidden||!$('#genericModal').hidden||event.target.closest('#genericModal'))return;
		if(event.key==='Escape'){event.preventDefault();close();}
		if(event.key==='Tab'){
			const controls=[...$('#materialsModal').querySelectorAll('button')].filter(control=>!control.disabled);
			if(event.shiftKey&&document.activeElement===controls[0]){event.preventDefault();controls.at(-1).focus();}
			else if(!event.shiftKey&&document.activeElement===controls.at(-1)){event.preventDefault();controls[0].focus();}
		}
	});
})();
