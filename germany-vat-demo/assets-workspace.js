(() => {
	'use strict';

	const workspace = document.getElementById('assetsWorkspace');
	const dashboard = document.getElementById('dashboard');
	const home = document.getElementById('workbench');
	const grid = document.querySelector('.dashboard-grid');
	const records = document.getElementById('assetRecords');
	const keyword = document.getElementById('assetSearch');
	const pageSize = document.getElementById('assetPageSize');
	const jump = document.getElementById('assetJump');
	const storageKey = 'kxt-assets-demo-v1';
	const baseCompanies = [...CompanyData.assetsCompanies];
	let additions = [];
	let currentPage = 1;
	let query = '';

	try {
		const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
		if (Array.isArray(saved)) additions = saved.filter(company => company?.id && company?.name && company?.license);
	} catch {}

	const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
	const allCompanies = () => [...additions, ...baseCompanies];
	const filtered = () => {
		const term = query.toLocaleLowerCase();
		return allCompanies().filter(company => !term || [company.name, company.legal, company.license, company.code].some(value => String(value || '').toLocaleLowerCase().includes(term)));
	};
	const totalPages = rows => Math.max(1, Math.ceil(rows.length / Number(pageSize.value)));
	const isOpen = () => !workspace.hidden;
	const route = () => location.hash.startsWith('#assets') ? location.hash : '';

	function viewLink(company) {
		return `#co/${encodeURIComponent(company.id)}/profile`;
	}

	function countMarkup(count) {
		return count == null ? '<span class="co-muted">-</span>' : `<span class="asset-count-tag">${esc(count)}</span>`;
	}

	function render() {
		const rows = filtered();
		const pages = totalPages(rows);
		currentPage = Math.min(Math.max(1, currentPage), pages);
		const size = Number(pageSize.value);
		const visible = rows.slice((currentPage - 1) * size, currentPage * size);
		records.innerHTML = visible.map(company => `<tr><td><a class="asset-company" href="${viewLink(company)}">${esc(company.name)}<span class="asset-company-sub">${esc(company.legal)}</span></a></td><td class="asset-company-en" lang="en">${esc(company.english || '-')}</td><td class="co-mono">${esc(company.license)}</td><td>${countMarkup(company.vat)}</td><td>${countMarkup(company.compliance)}</td><td><a class="asset-view" href="${viewLink(company)}" aria-label="查看${esc(company.name)}">查看</a></td></tr>`).join('');
		document.getElementById('assetEmpty').hidden = rows.length > 0;
		document.querySelector('.asset-table-wrap').hidden = rows.length === 0;
		document.getElementById('assetCount').textContent = `共 ${rows.length} 条`;
		document.getElementById('assetPages').innerHTML = Array.from({length:pages},(_,index)=>`<button type="button" class="${currentPage===index+1?'is-active':''}" data-asset-page="${index+1}">${index+1}</button>`).join('');
		jump.max = String(pages);
	}

	function show(filter) {
		if(filter){
			keyword.value=filter.q||'';
			query=keyword.value.trim();
			currentPage=Number(filter.page)||1;
			if(filter.size)pageSize.value=filter.size;
		}
		grid.hidden = true;
		workspace.hidden = false;
		dashboard.classList.add('assets-mode');
		document.body.dataset.assetsOpen = 'true';
		render();
		keyword.focus({preventScroll:true});
	}
	function hide() {
		workspace.hidden = true;
		grid.hidden = false;
		dashboard.classList.remove('assets-mode');
		delete document.body.dataset.assetsOpen;
	}
	function openAssets(event) {
		event?.preventDefault();
		event?.stopPropagation();
		if(route() !== '#assets')history.pushState({assets:true},'','#assets');
		document.getElementById('companyWorkspace').hidden=true;
		home.hidden=false;
		dashboard.classList.remove('co-mode');
		show();
	}
	function closeAssets(event) {
		event?.preventDefault();
		if(route() === '#assets')history.pushState({},'','#workbench');
		hide();
	}
	function goWorkbench(event) {
		event?.preventDefault?.();
		closeAssets();
	}
	document.getElementById('assetSearchButton').onclick = () => {
		query = keyword.value.trim();
		currentPage = 1;
		render();
	};
	keyword.onkeydown = event => {
		if(event.key === 'Enter') document.getElementById('assetSearchButton').click();
	};
	document.getElementById('assetResetButton').onclick = () => {
		keyword.value = '';
		query = '';
		currentPage = 1;
		render();
		keyword.focus();
	};
	pageSize.onchange = () => {
		currentPage = 1;
		render();
	};
	document.getElementById('assetPages').onclick = event => {
		const button = event.target.closest('[data-asset-page]');
		if(!button)return;
		currentPage = Number(button.dataset.assetPage);
		render();
	};
	jump.onkeydown = event => {
		if(event.key !== 'Enter')return;
		event.preventDefault();
		currentPage = Number(jump.value || 1);
		render();
	};
	document.getElementById('assetCreateButton').onclick = () => {
		modal('新增公司','<div class="asset-create-form"><label>公司名称<input id="assetNewName" placeholder="请输入公司名称" maxlength="100"></label><label>营业执照编码<input id="assetNewLicense" placeholder="请输入营业执照编码" maxlength="50"></label><label>法人名称<input id="assetNewLegal" placeholder="请输入法人名称" maxlength="50"></label><p class="red" id="assetCreateError"></p></div>',[['取消',closeModal],['保存',() => {
			const name = document.getElementById('assetNewName').value.trim();
			const license = document.getElementById('assetNewLicense').value.trim();
			const legal = document.getElementById('assetNewLegal').value.trim();
			const error = document.getElementById('assetCreateError');
			if(!name || !license || !legal){error.textContent = '请完整填写公司名称、营业执照编码和法人名称';return;}
			if(allCompanies().some(company => String(company.license).toUpperCase() === license.toUpperCase())){error.textContent = '该营业执照编码已存在';return;}
			const company = {id:`asset-${crypto.randomUUID()}`,name,english:'-',license,legal,region:'中国大陆',vat:null,compliance:null};
			additions = [company, ...additions];
			try { localStorage.setItem(storageKey,JSON.stringify(additions)); } catch {}
			query = name;
			keyword.value = name;
			currentPage = 1;
			render();
			closeModal();
			notify('公司已新增');
		},true]]);
		document.getElementById('assetNewName').focus();
	};

	window.addEventListener('popstate', event => {
		if(route() === '#assets') show(history.state?.assetsFilter);
		else if(isOpen()) hide();
	});
	window.addEventListener('beforeunload', event => {
		if(CompanyWorkspace?.isOpen?.()) return;
		if(isOpen() && false) event.preventDefault();
	});
	document.addEventListener('click', event => {
		if(event.target.closest('#portalMenu [data-menu="工作台"]')) goWorkbench(event);
	}, true);

	window.AssetsWorkspace = {isOpen,open:openAssets,close:closeAssets,render,show};
	document.getElementById('assetRecords').addEventListener('click', event => {
		const link=event.target.closest('a[href^="#co/"]');
		if(!link)return;
		event.preventDefault();
		const origin={q:keyword.value.trim(),page:currentPage,size:pageSize.value};
		history.pushState({coDepth:1,coHasHome:true,coY:0,assetsOrigin:origin},'',link.getAttribute('href'));
		hide();
		window.dispatchEvent(new PopStateEvent('popstate'));
	});
	if(route() === '#assets') show();
})();
