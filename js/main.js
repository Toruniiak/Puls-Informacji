(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateLabel = value => { const d = new Date(value); return Number.isNaN(+d) ? '' : new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'long',year:'numeric'}).format(d); };
  function safeArticleHtml(input='') {
    const template=document.createElement('template'); template.innerHTML=String(input);
    const allowed=new Set(['P','STRONG','B','EM','I','UL','OL','LI','H2','H3','BLOCKQUOTE','BR','A']);
    const walk=node=>{for(const child of [...node.childNodes]){if(child.nodeType===Node.ELEMENT_NODE){if(!allowed.has(child.tagName)){child.replaceWith(...child.childNodes);continue;}for(const attr of [...child.attributes]){if(child.tagName==='A'&&attr.name==='href'&&/^(https?:|mailto:|#)/i.test(attr.value))continue;child.removeAttribute(attr.name);}if(child.tagName==='A'){child.setAttribute('rel','noopener noreferrer');}walk(child);}else if(child.nodeType!==Node.TEXT_NODE)child.remove();}};
    walk(template.content);return template.innerHTML;
  }
  async function getArticles() {
    let articles = [];
    try { const response = await fetch('data/articles.json',{cache:'no-store'}); if(response.ok) articles = await response.json(); } catch (_) {}
    try { const local = JSON.parse(localStorage.getItem('pulsArticles') || 'null'); if(Array.isArray(local)) articles = local; } catch (_) {}
    return articles.filter(a => a.status === 'published').sort((a,b) => new Date(b.date)-new Date(a.date));
  }
  const articleUrl = a => `article.html?slug=${encodeURIComponent(a.slug || a.id)}`;
  function heroCard(a, index) { return `<a class="hero-card" href="${articleUrl(a)}"><img src="${escapeHtml(a.image || '')}" alt="${escapeHtml(a.alt || a.title)}" ${index ? 'loading="lazy"' : 'fetchpriority="high"'}><div class="hero-copy"><span class="category-pill">${escapeHtml(a.category)}</span><h2>${escapeHtml(a.title)}</h2><time datetime="${escapeHtml(a.date)}">${dateLabel(a.date)}</time></div></a>`; }
  function articleCard(a) { return `<article class="article-card"><a href="${articleUrl(a)}"><img src="${escapeHtml(a.image || '')}" alt="${escapeHtml(a.alt || a.title)}" loading="lazy"></a><div class="article-card-body"><div class="article-meta"><span class="category">${escapeHtml(a.category)}</span><time datetime="${escapeHtml(a.date)}">${dateLabel(a.date)}</time></div><h2><a href="${articleUrl(a)}">${escapeHtml(a.title)}</a></h2><p>${escapeHtml(a.lead)}</p><a class="text-link" href="${articleUrl(a)}">Czytaj dalej <span aria-hidden="true">→</span></a></div></article>`; }
  function setupHome(articles) {
    const hero = $('#hero-grid'); if (!hero) return;
    const params = new URLSearchParams(location.search); const query = params.get('q')?.trim().toLocaleLowerCase('pl'); const category = params.get('category'); const region = params.get('region')?.toLocaleLowerCase('pl');
    const filtered = articles.filter(a => {const articleRegion=(a.region||'').toLocaleLowerCase('pl');const regionMatch=!region||articleRegion===region||(!articleRegion&&region==='lubelskie'&&a.category.toLocaleLowerCase('pl')==='alerty rcb');return (!query || `${a.title} ${a.lead} ${a.category} ${(a.tags||[]).join(' ')}`.toLocaleLowerCase('pl').includes(query)) && (!category || a.category.toLocaleLowerCase('pl')===category.toLocaleLowerCase('pl')) && regionMatch;});
    const featured = filtered.filter(a => a.featured).slice(0,4); const picks = featured.length ? [...featured,...filtered.filter(a=>!featured.includes(a))].slice(0,4) : filtered.slice(0,4);
    hero.innerHTML = picks.length ? picks.map(heroCard).join('') : '<p class="empty-state">Nie znaleziono artykułów dla podanej frazy.</p>';
    const grid = $('#article-grid'); if (grid) grid.innerHTML = filtered.length ? filtered.map(articleCard).join('') : '<p class="empty-state">Brak opublikowanych wiadomości.</p>';
    const popular = $('#popular-list'); if(popular) popular.innerHTML = articles.slice(0,5).map(a=>`<li><a href="${articleUrl(a)}">${escapeHtml(a.title)}</a></li>`).join('');
    const searchForm = $('.search-form'); if(searchForm){ const input=$('#search',searchForm); if(query) input.value=query; searchForm.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();location.href=q?`?q=${encodeURIComponent(q)}`:'index.html';}); }
  }
  function setupArticle(articles) {
    const host=$('#article-detail'); if(!host)return;
    const slug=new URLSearchParams(location.search).get('slug'); const article=articles.find(a=>a.slug===slug||a.id===slug);
    if(!article){host.innerHTML='<div class="article-detail"><h1>Nie znaleziono artykułu</h1><p>Ten materiał nie istnieje albo nie jest opublikowany.</p><a class="button button-primary" href="index.html">Wróć na stronę główną</a></div>';return;}
    document.title=`${article.metaTitle||article.title} | Puls Informacji`;
    const meta=$('meta[name="description"]'); if(meta)meta.content=article.metaDescription||article.lead;
    const ogTitle=$('meta[property="og:title"]');if(ogTitle)ogTitle.content=article.title;
    const ogDesc=$('meta[property="og:description"]');if(ogDesc)ogDesc.content=article.metaDescription||article.lead;
    const ogImage=$('meta[property="og:image"]');if(ogImage)ogImage.content=article.image||'';
    const related=articles.filter(a=>a.id!==article.id).slice(0,3);
    const isAlert=article.template==='alert';
    host.innerHTML=`<article class="article-detail"><div class="article-topline"><span class="category-pill">${escapeHtml(article.category)}</span><time datetime="${escapeHtml(article.date)}">${dateLabel(article.date)}</time></div><h1>${escapeHtml(article.title)}</h1><p class="article-lead">${escapeHtml(article.lead)}</p><div class="byline">${escapeHtml(article.author||'Redakcja Puls Informacji')} · ${dateLabel(article.date)}</div>${isAlert?'<div class="alert-notice"><strong>Materiał demonstracyjny:</strong> poniższy scenariusz nie jest prawdziwym komunikatem RCB ani potwierdzeniem zdarzenia. Weryfikuj ostrzeżenia wyłącznie w oficjalnych kanałach.</div>':''}<img class="article-cover" src="${escapeHtml(article.image||'')}" alt="${escapeHtml(article.alt||article.title)}"><div class="article-body">${safeArticleHtml(article.content||'')}</div><div class="article-tags">${(article.tags||[]).map(t=>`<span>${escapeHtml(t)}</span>`).join('')}</div><div class="share-row"><strong>Udostępnij:</strong><a class="button button-primary" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(location.href)}" target="_blank" rel="noopener">Facebook ↗</a></div><section aria-labelledby="related-title"><h2 id="related-title">Czytaj również</h2><div class="related-grid">${related.map(a=>`<a class="related-item" href="${articleUrl(a)}"><img src="${escapeHtml(a.image||'')}" alt="${escapeHtml(a.alt||a.title)}" loading="lazy"><h3>${escapeHtml(a.title)}</h3></a>`).join('')}</div></section><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'NewsArticle','headline':article.title,'description':article.lead,'image':[article.image].filter(Boolean),'datePublished':article.date,'dateModified':article.updatedAt||article.date,'author':{'@type':'Organization','name':article.author||'Redakcja Puls Informacji'},'publisher':{'@type':'Organization','name':'Puls Informacji'}}).replace(/</g,'\\u003c')}</script></article>`;
  }
  document.addEventListener('DOMContentLoaded',async()=>{
    const menu=$('.menu-toggle'); if(menu)menu.addEventListener('click',()=>{const nav=$('.main-nav');const open=nav.classList.toggle('is-open');menu.setAttribute('aria-expanded',String(open));});
    document.querySelectorAll('.nav-dropdown').forEach(dropdown=>{const toggle=$('.nav-dropdown-toggle',dropdown);if(toggle)toggle.addEventListener('click',()=>{const open=dropdown.classList.toggle('is-open');toggle.setAttribute('aria-expanded',String(open));});dropdown.addEventListener('keydown',event=>{if(event.key==='Escape'){dropdown.classList.remove('is-open');toggle?.setAttribute('aria-expanded','false');toggle?.focus();}});});
    const year=$('#year');if(year)year.textContent=new Date().getFullYear();
    const form=$('#newsletter-form');if(form)form.addEventListener('submit',e=>{e.preventDefault();$('#newsletter-message').textContent='Dziękujemy! Formularz demonstracyjny nie zapisuje adresu e-mail.';form.reset();});
    const articles=await getArticles();setupHome(articles);setupArticle(articles);
  });
})();
