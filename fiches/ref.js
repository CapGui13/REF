(() => {
  'use strict';
  const search = document.getElementById('search');
  const sheets = [...document.querySelectorAll('.sheet')];
  const indexItems = [...document.querySelectorAll('[data-index-id]')];
  const groups = [...document.querySelectorAll('[data-index-group]')];
  const buttons = [...document.querySelectorAll('[data-group-filter]')];
  const resultCount = document.getElementById('result-count');
  const noResults = document.getElementById('no-results');
  let group = '';
  const normalise = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function lawNumbers(laws) {
    const values = new Set((laws.match(/\d+/g) || []).map(Number).filter(n => n <= 100));
    for (const range of laws.matchAll(/(\d+)\s*[-–—]\s*(\d+)/g)) {
      const first=Number(range[1]), last=Number(range[2]);
      if(first>=1 && last<=100 && last>=first) for(let n=first;n<=last;n++) values.add(n);
    }
    return values;
  }
  const lawIndex = new Map(sheets.map(s => [s.id,lawNumbers(s.dataset.laws)]));
  const haystacks = new Map(sheets.map(s => [s.id, normalise([s.dataset.title,'lois',s.dataset.laws,s.dataset.group].join(' '))]));
  function render() {
    const terms = normalise(search.value).split(/\s+/).filter(Boolean);
    const visible = new Set();
    for (const sheet of sheets) {
      const match = (!group || sheet.dataset.group === group) && terms.every(term => /^\d+$/.test(term) ? lawIndex.get(sheet.id).has(Number(term)) : haystacks.get(sheet.id).includes(term));
      sheet.hidden = !match;
      if (match) visible.add(sheet.id);
    }
    for (const item of indexItems) item.hidden = !visible.has(item.dataset.indexId);
    for (const container of groups) container.hidden = ![...container.querySelectorAll('[data-index-id]')].some(item => !item.hidden);
    document.getElementById('index').hidden = !visible.size;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.groupFilter === group));
    resultCount.textContent = visible.size === 1 ? '1 fiche disponible' : visible.size + ' fiches disponibles';
    noResults.hidden = visible.size > 0;
  }
  function reset() { group = ''; search.value = ''; render(); }
  search.addEventListener('input', render);
  document.getElementById('clear-search').addEventListener('click', () => { reset(); search.focus(); });
  document.getElementById('reset-results').addEventListener('click', () => { reset(); search.focus(); });
  for (const button of buttons) button.addEventListener('click', () => { group = button.dataset.groupFilter; render(); });
  function focusHash(shouldFocus) {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    const sheet = document.getElementById(id);
    if (!sheet || !sheet.classList.contains('sheet')) return;
    if (sheet.hidden) { reset(); sheet.scrollIntoView({block:'start'}); }
    if (shouldFocus) sheet.querySelector('h2')?.focus({preventScroll:true});
  }
  window.addEventListener('hashchange', () => focusHash(true));
  for (const link of document.querySelectorAll('.index-link')) link.addEventListener('click', () => {
    if (link.hash === location.hash) requestAnimationFrame(() => focusHash(true));
  });
  render();
  focusHash(false);

  let detailsState = null;
  const details = [...document.querySelectorAll('.nuances')];
  function preparePrint() {
    if (!detailsState) detailsState = details.map(d => d.open);
    details.forEach(d => d.open = true);
  }
  function afterPrint() {
    if (detailsState) details.forEach((d,i) => {d.open = detailsState[i];});
    detailsState = null;
    document.body.classList.remove('print-one');
    document.querySelectorAll('.print-target').forEach(el => el.classList.remove('print-target'));
  }
  function printSheet(id) {
    afterPrint();
    if (id) {
      document.body.classList.add('print-one');
      document.getElementById(id)?.classList.add('print-target');
    }
    preparePrint();
    window.print();
  }
  window.addEventListener('beforeprint', preparePrint);
  window.addEventListener('afterprint', afterPrint);
  document.getElementById('print-all').addEventListener('click', () => printSheet(''));
  for (const button of document.querySelectorAll('[data-print-sheet]')) button.addEventListener('click', () => printSheet(button.dataset.printSheet));
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* la page fonctionne sans cache */ });
  }
})();
