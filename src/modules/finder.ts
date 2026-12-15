// «Услуги и цены»: поиск по 27 направлениям и отдельным процедурам + фильтр по группам.
// Учитывает е/ё, окончания слов и синонимы («прививка» → вакцинация, «зубы» → стоматология).
// Запрос хранится в адресе (?q=…), поэтому переживает «Назад» и перезагрузку.
import { LIVE_INDEX, u } from '../data';

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[«»"()]/g, ' ');
/** Грубая основа слова: «прививки» → «привив», «зубы» → «зуб», «кота» → «кот» */
const stem = (w: string) => (w.length >= 6 ? w.slice(0, -2) : w.length >= 4 ? w.slice(0, -1) : w);

/** основа запроса → какие слова искать дополнительно */
const SYN: [string[], string[]][] = [
  [['привив', 'укол', 'вакцин'], ['вакцин', 'привив']],
  [['чип'], ['чип']],
  [['зуб', 'клык', 'десн', 'пасть'], ['стоматолог', 'зуб']],
  [['ультразвук', 'узи'], ['узи']],
  [['анализ', 'кров', 'моч'], ['лаборатор', 'анализ']],
  [['сердц', 'кардио', 'экг'], ['кардиолог', 'экг']],
  [['кож', 'шерст', 'аллерг', 'зуд', 'лиша', 'облыс'], ['дерматолог', 'кож']],
  [['опухол', 'рак', 'онко', 'новообраз'], ['онколог', 'новообраз', 'опухол']],
  [['перелом', 'хромо', 'лап', 'травм'], ['травматолог', 'перелом']],
  [['птиц', 'попуга', 'канаре'], ['орнитолог', 'птиц']],
  [['змея', 'змей', 'черепах', 'ящериц', 'рептил', 'игуан'], ['герпетолог']],
  [['кролик', 'хомя', 'крыс', 'морск', 'шиншил', 'грызун', 'дегу'], ['родентолог', 'грызун', 'крол', 'хомя']],
  [['глаз', 'катаракт', 'слез'], ['офтальмолог', 'глаз']],
  [['стриж', 'мыть', 'купа', 'когт'], ['груминг']],
  [['кремац', 'похорон', 'усыпл', 'эвтаназ', 'умер'], ['ритуал', 'кремац']],
  [['род', 'беремен', 'вязк', 'щенк', 'котят'], ['репродуктолог', 'род']],
  [['почк', 'мочев', 'цистит'], ['уролог', 'нефролог']],
  [['наркоз', 'анестез'], ['наркоз', 'анестез']],
  [['стерилиз', 'кастрац', 'кастрир'], ['кастрац', 'стерилиз']],
  [['капельн', 'инфуз', 'стационар'], ['стационар', 'инфуз', 'капельн']],
  [['визуальная диагностика', 'снимок', 'снимк'], ['визуальная диагностика']],
  [['операц', 'хирург'], ['хирург']],
  [['прием', 'осмотр', 'терапевт', 'консультац'], ['прием', 'лечение']],
];

function alternatives(token: string): string[] {
  const st = stem(token);
  const out = new Set([st]);
  for (const [keys, adds] of SYN) if (keys.some(k => st.startsWith(k) || k.startsWith(st))) adds.forEach(a => out.add(a));
  return [...out];
}
const matches = (hay: string, q: string) => {
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every(t => alternatives(t).some(a => hay.includes(a)));
};

export function initFinder(root: ParentNode = document) {
  const box = root.querySelector<HTMLElement>('[data-finder]');
  if (!box || box.dataset.ready) return;
  box.dataset.ready = '1';
  const input = box.querySelector<HTMLInputElement>('input[type=search]')!;
  const chips = [...box.querySelectorAll<HTMLButtonElement>('.finder__groups .chip')];
  const status = box.querySelector<HTMLElement>('.finder__status')!;
  const procs = box.querySelector<HTMLElement>('.finder__procs')!;
  const procList = procs.querySelector('ul')!;
  const empty = box.querySelector<HTMLElement>('.finder__empty')!;
  const items = [...root.querySelectorAll<HTMLLIElement>('.cat li[data-slug]')];
  const groups = [...root.querySelectorAll<HTMLElement>('.cat__group')];
  const hay = new Map(items.map(li => [li, norm(li.textContent || '') + ' ' + li.dataset.slug]));
  const procHay = LIVE_INDEX.filter(p => p.kind === 'procedure').map(p => ({ p, h: norm(p.title) + ' ' + p.slug }));
  let group = 'all';

  const run = (save = true) => {
    const q = input.value.trim();
    let n = 0;
    items.forEach(li => {
      const ok = (group === 'all' || li.dataset.group === group) && (!q || matches(hay.get(li)!, q));
      li.hidden = !ok; if (ok) n++;
    });
    groups.forEach(g => { g.hidden = ![...g.querySelectorAll('li')].some(li => !li.hidden); });
    const found = q ? procHay.filter(x => matches(x.h, q)) : [];
    procList.innerHTML = found.map(({ p }) => `<li><a href="${u('/' + p.slug)}">${p.title.replace(/</g, '&lt;')}</a></li>`).join('');
    procs.hidden = !found.length;
    empty.hidden = n + found.length > 0;
    status.textContent = q || group !== 'all'
      ? `Направлений: ${n}${q ? ` · процедур: ${found.length}` : ''}` : '';
    if (save) {
      const url = new URL(location.href);
      if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
  };
  let t = 0;
  input.addEventListener('input', () => { clearTimeout(t); t = window.setTimeout(run, 120); });
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { input.value = ''; run(); } });
  chips.forEach(c => c.addEventListener('click', () => {
    group = c.dataset.group!;
    chips.forEach(x => { x.classList.toggle('is-active', x === c); x.setAttribute('aria-pressed', String(x === c)); });
    run(false);
  }));
  box.querySelector('[data-finder-reset]')!.addEventListener('click', () => {
    input.value = ''; group = 'all';
    chips.forEach((x, i) => { x.classList.toggle('is-active', i === 0); x.setAttribute('aria-pressed', String(i === 0)); });
    run(); input.focus();
  });
  box.querySelector('[data-price-jump]')?.addEventListener('click', e => {
    e.preventDefault();
    clearTimeout(t); run();
    const price = root.querySelector<HTMLInputElement>('.prices input[type=search]');
    if (price) { price.value = input.value; price.dispatchEvent(new Event('input'));
      history.replaceState(history.state, '', location.pathname + location.search + '#prices');
      price.focus({preventScroll:true});
      root.querySelector('#prices')?.scrollIntoView();
    }
  });
  const q0 = new URL(location.href).searchParams.get('q');
  if (q0) { input.value = q0; run(false); }
}
