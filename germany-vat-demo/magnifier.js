(() => {
	const attachments=new Map();
	const windowElement=document.createElement('div');
	windowElement.className='magnifier-window';windowElement.hidden=true;windowElement.setAttribute('aria-hidden','true');
	const largeImage=document.createElement('img');largeImage.alt='';windowElement.append(largeImage);document.body.append(windowElement);
	const lens=document.createElement('span');lens.className='magnifier-lens';lens.hidden=true;
	let currentBox=null;
	let shownAt=0;
	function hideZoom(){
		windowElement.hidden=true;lens.hidden=true;lens.remove();currentBox=null;
	}
	function showZoom(event,box){
		const isExample=box.matches('.example');
		const frameElement=isExample?box:box.querySelector('.upload-preview'),image=frameElement?.querySelector('img');
		if(!image?.complete||!image.naturalWidth){hideZoom();return;}
		const frame=frameElement.getBoundingClientRect();
		const inset=isExample?0:10;
		const factor=Math.min((frame.width-inset)/image.naturalWidth,(frame.height-inset)/image.naturalHeight);
		const width=image.naturalWidth*factor,height=image.naturalHeight*factor;
		const left=frame.left+(frame.width-width)/2,top=frame.top+(frame.height-height)/2;
		if(event.clientX<left||event.clientX>left+width||event.clientY<top||event.clientY>top+height){hideZoom();return;}
		if(currentBox!==box){
			hideZoom();currentBox=box;
			lens.hidden=false;frameElement.append(lens);
		}
		const panelWidth=Math.min(500,innerWidth-32),panelHeight=Math.min(500,innerHeight-32);
		const scale=Math.max(2.5,2*panelWidth/width,2*panelHeight/height);
		const lensWidth=panelWidth/scale,lensHeight=panelHeight/scale;
		const x=Math.max(0,Math.min(width-lensWidth,event.clientX-left-lensWidth/2));
		const y=Math.max(0,Math.min(height-lensHeight,event.clientY-top-lensHeight/2));
		Object.assign(lens.style,{left:(left-frame.left+x)+'px',top:(top-frame.top+y)+'px',width:lensWidth+'px',height:lensHeight+'px'});
		const boxRect=box.getBoundingClientRect();
		let panelLeft=boxRect.right+12;
		if(panelLeft+panelWidth>innerWidth-16)panelLeft=boxRect.left-panelWidth-12;
		panelLeft=Math.max(16,Math.min(innerWidth-panelWidth-16,panelLeft));
		const panelTop=Math.max(16,Math.min(innerHeight-panelHeight-16,boxRect.top));
		Object.assign(windowElement.style,{left:panelLeft+'px',top:panelTop+'px',width:panelWidth+'px',height:panelHeight+'px'});
		if(largeImage.src!==image.src)largeImage.src=image.src;
		Object.assign(largeImage.style,{width:(width*scale)+'px',height:(height*scale)+'px',left:(-x*scale)+'px',top:(-y*scale)+'px'});
		if(windowElement.hidden){shownAt=performance.now();windowElement.hidden=false;}
	}
	function attachmentAction(event,action,input,attachment){
		event.preventDefault();event.stopPropagation();hideZoom();
		if(action==='preview'){
			if(!attachment.image){notify('PDF文件可通过下载按钮在本地查看');return;}
			modal('图片预览','',[['关闭',closeModal,true]]);
			const image=document.createElement('img');image.className='attachment-preview-image';image.src=attachment.url;image.alt=attachment.file.name;$('#genericBody').append(image);
		}
		if(action==='download'){
			const link=document.createElement('a');link.href=attachment.url;link.download=attachment.file.name;document.body.append(link);link.click();link.remove();
		}
		if(action==='delete'){
			const box=input.closest('.upload-button');box.querySelector('.file-name')?.remove();box.querySelector('.upload-preview')?.remove();box.querySelector('.upload-file-actions')?.remove();box.classList.remove('has-attachment','has-thumbnail');delete box.dataset.previewKey;input.value='';
			box.insertAdjacentHTML('beforeend','<span class="plus">＋</span><span class="upload-label">'+(input.accept==='.pdf'?'上传文件':'上传图片')+'</span>');
			input.dispatchEvent(new Event('input',{bubbles:true}));notify('附件已删除');
		}
	}
	function renderAttachment(input,key){
		const attachment=attachments.get(key);if(!attachment)return;
		const box=input.closest('.upload-button');box.dataset.previewKey=key;box.classList.add('has-attachment');
		box.querySelector('.upload-preview')?.remove();box.querySelector('.upload-file-actions')?.remove();
		const preview=document.createElement('div');preview.className='upload-preview';
		if(attachment.image){
			box.classList.add('has-thumbnail');const image=document.createElement('img');image.src=attachment.url;image.alt=attachment.file.name;image.draggable=false;
			image.onerror=()=>{hideZoom();box.classList.remove('has-thumbnail');preview.textContent='图片无法预览';notify('图片无法预览，请检查文件或重新上传');};
			preview.append(image);
		}else{
			const tile=document.createElement('div');tile.className='attachment-pdf';tile.innerHTML=icon('file-text');const name=document.createElement('span');name.textContent=attachment.file.name;tile.append(name);preview.append(tile);
		}
		const actions=document.createElement('div');actions.className='upload-file-actions';
		for(const [action,symbol,title] of [['preview','eye','预览'],['download','download','下载'],['delete','trash','删除']]){
			const button=document.createElement('button');button.type='button';button.title=title;button.setAttribute('aria-label',title+attachment.file.name);button.dataset.attachmentAction=action;button.innerHTML=icon(symbol);button.onclick=event=>attachmentAction(event,action,input,attachment);actions.append(button);
		}
		box.append(preview,actions);
		if(!box.dataset.zoomBound){
			box.dataset.zoomBound='true';
			box.addEventListener('pointermove',event=>showZoom(event,box));
			box.addEventListener('pointerover',event=>{if(event.target.closest('.upload-preview'))showZoom(event,box);});
			box.addEventListener('pointerout',event=>{if(!box.contains(event.relatedTarget))hideZoom();});
		}
	}
	$$('.example').forEach(example=>{
		if(example.dataset.zoomBound)return;
		example.dataset.zoomBound='true';
		example.addEventListener('pointermove',event=>showZoom(event,example));
		example.addEventListener('pointerover',event=>{if(event.target.closest('img'))showZoom(event,example);});
		example.addEventListener('pointerout',event=>{if(!example.contains(event.relatedTarget))hideZoom();});
	});
	document.addEventListener('attachment:selected',event=>{
		hideZoom();const {input,file}=event.detail;const key=crypto.randomUUID();attachments.set(key,{file,url:URL.createObjectURL(file),image:/\.(jpg|jpeg|png)$/i.test(file.name)});renderAttachment(input,key);
	});
	document.addEventListener('attachment:restore',event=>{
		hideZoom();const previews=event.detail?.previews||{};
		$$('#materialForm input[type=file]').forEach(input=>{if(previews[input.name])renderAttachment(input,previews[input.name]);});
	});
	window.addEventListener('scroll',hideZoom,true);window.addEventListener('resize',hideZoom);
	document.addEventListener('click',()=>{if(performance.now()-shownAt>120)hideZoom();});
	window.addEventListener('pagehide',()=>{hideZoom();attachments.forEach(attachment=>URL.revokeObjectURL(attachment.url));});
})();
