// Чистые функции рендера в строку HTML: работают и в Node (пререндер для SEO), и в браузере (роутер).
import {
  ALL_SERVICES, HOME_DIRECTIONS, childrenOf, stripHidden, livePath, NEWS_PATH, type LivePage,
  SERVICES, GROUPS, POPULAR, ALL_PRICES, REVIEWS, GALLERY, STEPS, URGENT, ABOUT, VISIT_TIPS, VACANCIES, NEWS, PAGES, CONTACT,
  fmt, u, servicePath, articlePath, type Service, type Article, type InfoPage, type Block, type Route,
} from './data.ts';

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Картинка: 'svc-8' → адаптивная пара 900/1800, 'vns/x' или 'news/x' → один файл */
export const imgSrc = (name: string, w: 900 | 1800 = 900) => u(name.includes('/') ? `/img/${name}.webp` : `/img/${name}-${w}.webp`);
const img = (name: string, alt: string, cls = '', sizes = '(max-width: 768px) 100vw, 50vw', eager = false) => {
  const set = name.includes('/') ? '' : ` srcset="${imgSrc(name, 900)} 900w, ${imgSrc(name, 1800)} 1800w" sizes="${sizes}"`;
  return `<img class="${cls}" src="${imgSrc(name)}"${set} alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};

const ALL_PRICES_COUNT = ALL_PRICES.length;
export const ARROW = `<svg class="ico-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M8 6h10v10" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
/** Корневые ссылки внутри перенесённого HTML → с учётом базы (GitHub Pages: /vetnasvyaz-next/…) */
const rebase = (html: string) => stripHidden(html).replace(/((?:href|src)=")\/(?!\/)/g, `$1${u('/')}`);

const callBtn = (label = 'Позвонить в клинику', cls = 'btn--lime') =>
  `<a class="btn ${cls}" href="${CONTACT.tel}" data-magnetic><span data-magnetic-inner>${label}</span>${ARROW}</a>`;
const minPrice = (s: Service) => (s.prices.length ? Math.min(...s.prices.map(p => p.v)) : 0);
const num = (i: number) => String(i + 1).padStart(2, '0');

/* ---------------- Главная ---------------- */

export function renderGroupChips(): string {
  return GROUPS.map((g, i) => {
    const n = g.id === 'all' ? SERVICES.length : SERVICES.filter(s => s.group === g.id).length;
    return `<button type="button" class="chip${i === 0 ? ' is-active' : ''}" data-group="${g.id}" aria-pressed="${i === 0}">${g.label}<sup>${n}</sup></button>`;
  }).join('');
}

export function renderServiceRows(): string {
  return SERVICES.map((s, i) => {
    const mp = minPrice(s);
    return `
  <li class="svc" data-index="${i}" data-img="${s.img}" data-group="${s.group}">
    <button class="svc__head" type="button" aria-expanded="false" aria-controls="svc-panel-${s.slug}" id="svc-btn-${s.slug}" data-cursor="view">
      <span class="svc__num">${num(i)}</span>
      <span class="svc__title"><span class="svc__title-in">${esc(s.title)}</span></span>
      <span class="svc__short">${esc(s.short)}</span>
      <span class="svc__price">${mp ? 'от ' + fmt(mp) : s.kicker}</span>
      <span class="svc__plus" aria-hidden="true"><i></i><i></i></span>
    </button>
    <div class="svc__panel" id="svc-panel-${s.slug}" role="region" aria-labelledby="svc-btn-${s.slug}" hidden>
      <div class="svc__panel-in">
        <figure class="svc__fig">${img(s.img, s.title, '', '(max-width: 768px) 90vw, 30vw')}</figure>
        <div class="svc__body">
          <p class="svc__lead">${esc(s.lead)}${s.prices.length ? '<br><a class="quicklink" href="#service-prices">К ценам ↓</a>' : ''}</p>
          ${s.prices.length ? `<ul class="svc__mini">${s.prices.slice(0, 4).map(p => `<li><span>${esc(p.n)}</span><b>${fmt(p.v)}</b></li>`).join('')}</ul>
          <p class="mono svc__more">${s.prices.length} позиций в прайсе направления</p>` : `<p class="svc__note">${esc(s.short)}</p>`}
          <div class="svc__actions">
            <a class="btn btn--dark" href="${u(servicePath(s))}" data-route data-cursor="link"><span>Подробнее и цены</span>${ARROW}</a>
            <a class="btn btn--ghost" href="${CONTACT.tel}"><span>Записаться по телефону</span></a>
          </div>
        </div>
      </div>
    </div>
  </li>`;
  }).join('');
}

export const priceRow = (p: { n: string; v: number; slug: string; title: string }, i: number, q = '') => {
  const name = q ? highlight(p.n, q) : esc(p.n);
  return `
  <li class="price" data-value="${p.v}" data-order="${i}">
    <a class="price__row" href="${u(`/${p.slug}`)}" data-route>
      <span class="price__idx">${num(i)}</span>
      <span class="price__name">${name}</span>
      <span class="price__cat">${esc(p.title)}</span>
      <span class="price__leader" aria-hidden="true"></span>
      <span class="price__val">${fmt(p.v)}</span>
      <span class="price__chev" aria-hidden="true"></span>
    </a>
  </li>`;
};
const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
export function highlight(name: string, q: string) {
  const i = norm(name).indexOf(norm(q));
  if (i < 0 || !q) return esc(name);
  return `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + q.length))}</mark>${esc(name.slice(i + q.length))}`;
}
export const renderPopularPrices = () => POPULAR.map((p, i) => priceRow(p, i)).join('');
export function renderPriceCats(): string {
  return [`<button type="button" class="chip is-active" data-cat="popular" aria-pressed="true">Популярное<sup>${POPULAR.length}</sup></button>`]
    .concat(SERVICES.filter(s => s.prices.length).map(s => `<button type="button" class="chip" data-cat="${s.slug}" aria-pressed="false">${esc(s.title)}<sup>${s.prices.length}</sup></button>`)).join('');
}

/** Те же направления выпадающим списком: на телефоне лента чипов — около 14 ширин экрана */
export function renderPriceOptions(): string {
  return [`<option value="popular">Популярное (${POPULAR.length})</option>`]
    .concat(SERVICES.filter(s => s.prices.length).map(s => `<option value="${s.slug}">${esc(s.title)} (${s.prices.length})</option>`)).join('');
}

export function renderStory(): string {
  return STEPS.map((s, i) => `
    <figure class="story__shot" data-step="${i}">${img(s.img, s.alt, '', '(max-width: 1024px) 100vw, 50vw').replace('loading="lazy"', 'loading="eager"')}</figure>`).join('');
}
export function renderStoryText(): string {
  return STEPS.map(s => `
    <article class="story__step">
      <p class="story__kicker mono">Этап ${s.n} / 04</p>
      <h3 class="story__title">${s.title}</h3>
      <p class="story__text">${s.text}</p>
    </article>`).join('');
}

export function renderReviews(): string {
  return REVIEWS.map((r, i) => `
    <figure class="review" data-i="${i}">
      <blockquote><p>${esc(r.text)}</p></blockquote>
      <figcaption><span class="mono">${num(i)} / ${num(REVIEWS.length - 1)}</span>${esc(r.name)}</figcaption>
    </figure>`).join('');
}
export function renderGallery(): string {
  return GALLERY.map((g, i) => `<figure class="gal__item" data-cursor="drag"><div class="gal__img">${img(g.img, g.alt)}</div><figcaption class="mono">${num(i)} — ${esc(g.alt)}</figcaption></figure>`).join('');
}
export const renderUrgent = () => URGENT.map((t, i) => `<li><span class="urgent__n">${num(i)}</span><b>${t}</b></li>`).join('');
export function renderNewsTeasers(n = 4): string {
  return NEWS.slice(0, n).map((a, i) => newsRow(a, i)).join('');
}
const excerpt = (a: Article) => (a.body.find(b => b[0] === 'p')?.[1] ?? '').slice(0, 170).replace(/\s+\S*$/, '') + '…';
const newsRow = (a: Article, i: number) => `
  <li class="news-row">
    <a href="${u(articlePath(a))}" data-route data-cursor="view">
      <span class="mono news-row__n">${num(i)}</span>
      <span class="news-row__thumb">${a.cover ? img(a.cover, '', '', '120px') : ''}</span>
      <span class="news-row__t">${esc(a.title)}</span>
      <span class="news-row__x">${esc(excerpt(a))}</span>
      <span class="news-row__arrow">${ARROW}</span>
    </a>
  </li>`;

const FOOT_DIRS = ['hirurgiya', 'travmatologiya', 'onkologiya', 'uzi', 'stacionar', 'stomatologiya', 'laboratoriya-vns', 'oftalmologiya'];
export function renderServiceFooterLinks(): string {
  return FOOT_DIRS.map(sl => SERVICES.find(s => s.slug === sl)!).map(s => `<li><a href="${u(servicePath(s))}" data-route>${esc(s.title)}</a></li>`).join('');
}

/** Главная: 12 основных направлений — квадратные карточки-ссылки */
export function renderHomeDirections(): string {
  return HOME_DIRECTIONS.map((d, i) => {
    const s = ALL_SERVICES.find(x => x.slug === d.slug)!;
    const label = d.label ?? s.title;
    const long = label.length > 14 ? ' dir--long' : '';
    const media = d.img
      ? `<span class="dir__img">${img(d.img, '', '', '(max-width: 600px) 50vw, (max-width: 1024px) 33vw, 25vw')}</span>`
      : `<span class="dir__type" aria-hidden="true">${esc(label.slice(0, 2))}</span>`;
    return `
  <li class="dir${d.img ? '' : ' dir--type'}${long}">
    <a href="${u(servicePath(s))}" data-route data-cursor="view">
      ${media}
      <span class="dir__num mono">${num(i)}</span>
      <span class="dir__name">${esc(label)}</span>
      <span class="dir__go" aria-hidden="true">${ARROW}</span>
    </a>
  </li>`;
  }).join('');
}

/* ---------------- Внутренние страницы ---------------- */

const crumbs = (items: [string, string?][]) =>
  `<nav class="sp__crumbs mono" aria-label="Хлебные крошки">${items.map(([t, href], i) =>
    (i ? '<span>/</span>' : '') + (href ? `<a href="${u(href)}" data-route>${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`)).join('')}</nav>`;

function renderBlock(b: Block, i: number): string {
  const body =
    (b.p ? b.p.map(x => `<p>${esc(x)}</p>`).join('') : '') +
    (b.list ? `<ul class="sp__list">${b.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '') +
    (b.cards ? `<dl class="sp__cards">${b.cards.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>` : '') +
    (b.faq ? `<div class="sp__faq">${b.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>` : '');
  return `<section class="sp__block"><p class="mono">( ${num(i)} )</p><h2>${esc(b.h)}</h2>${body}</section>`;
}

const callAside = (title = 'Запись по телефону') => `
  <aside class="sp__price">
    <p class="mono">${title}</p>
    <p class="sp__price-val">${CONTACT.phone}</p>
    <p>Клиника работает ${CONTACT.hours.toLowerCase()}. Позвоните, опишите ситуацию администратору и уточните ближайшее удобное время приёма.</p>
    ${callBtn('Позвонить')}
    <p class="mono sp__hours">${CONTACT.address}</p>
  </aside>`;

export function renderServicePage(s: Service): string {
  const idx = Math.max(0, SERVICES.indexOf(s));
  const next = SERVICES[(idx + 1) % SERVICES.length];
  const catalog = s.slug === "hirurgiya";
  const kids = childrenOf(s.slug);
  const mp = minPrice(s);
  return `
  <article class="sp" data-slug="${s.slug}">
    <header class="sp__hero">
      ${crumbs([['Главная', '/'], ['Услуги и цены', '/uslugi-i-tseny'], [s.title]])}
      <p class="sp__num" aria-hidden="true">${num(idx)}</p>
      <p class="sp__kicker mono">${esc(s.kicker)}${mp ? ` · от ${fmt(mp)}` : ''}</p>
      <h1 class="sp__h1">${esc(s.h1)}</h1>
      <p class="sp__lead">${esc(s.lead)}</p>
      <figure class="sp__fig${s.img.startsWith('news/') ? ' sp__fig--small' : ''}">${img(s.img, s.title, '', '(max-width: 768px) 100vw, 40vw', true)}</figure>
    </header>
    <div class="sp__grid">
      <div class="sp__main">
        ${s.blocks.map(renderBlock).join('')}
        ${s.html ? `<section class="sp__block sp__rich">${rebase(s.html)}</section>` : ''}
        ${s.prices.length ? `
        <section id="service-prices" class="sp-prices" data-sp-prices>
          <div class="sp-prices__head">
            <h2>Цены: ${esc(s.title.toLowerCase())}</h2>
            <label class="search"><span class="sr-only">Поиск по прайсу направления</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.5"/></svg>
              <input type="search" placeholder="Поиск по ${s.prices.length} позициям" autocomplete="off">
            </label>
          </div>
          <table class="sp-table">
            <thead><tr><th>Услуга</th><th>Цена</th></tr></thead>
            <tbody>${s.prices.map(p => `<tr><td>${esc(p.n)}</td><td>${fmt(p.v)}</td></tr>`).join('')}</tbody>
          </table>
          <p class="sp-prices__empty" hidden>Ничего не найдено — уточните по телефону.</p><p class="price-note" style="margin:14px 0 0;font-size:13px;line-height:1.5;color:#5b6470;max-width:80ch">* Цены, указанные на сайте, не являются публичной офертой (ст. 435, ст. 437 ГК РФ). Стоимость расходных материалов, препаратов и анестезии по отдельным позициям рассчитывается индивидуально. Администрация клиники принимает все меры по своевременному обновлению прайс-листа на сайте, однако во избежание недоразумений рекомендуем уточнять стоимость услуг в регистратуре или по телефону <a href="tel:+74951444803" style="color:inherit">+7 (495) 144-48-03</a>.</p>
          <p class="mono sp-prices__note">Цены из прайса клиники. Точную стоимость лечения врач называет после осмотра и согласования плана.</p>
        </section>` : `<section class="sp__block"><p class="mono">( ₽ )</p><h2>Стоимость</h2><p>Стоимость зависит от состояния животного, объёма помощи и необходимости дополнительных исследований. Конкретную сумму корректно обсуждать после осмотра — администратор подскажет порядок записи.</p></section>`}
      </div>
      ${callAside()}
    </div>
    ${kids.length ? `
    <section class="sp-kids" aria-labelledby="kids-${s.slug}">
      <p class="mono">Процедуры направления</p>
      <h2 id="kids-${s.slug}">${esc(s.title)}: отдельные услуги</h2>
      <ul>${kids.map(k => `<li><a href="${u('/' + k.slug)}">${esc(k.title)}${ARROW}</a></li>`).join('')}</ul>
    </section>` : ''}
    <a class="sp__next" href="${u(catalog ? "/uslugi-i-tseny" : servicePath(next))}" data-route data-cursor="link">
      <span class="mono">${catalog ? 'Каталог' : 'Следующее направление — ' + num(SERVICES.indexOf(next))}</span>
      <span class="sp__next-title">${catalog ? 'Все услуги и цены' : esc(next.title)} ${ARROW}</span>
    </a>
  </article>`;
}

export function renderArticlePage(a: Article): string {
  const i = NEWS.indexOf(a);
  const more = NEWS.filter(x => x !== a).slice(0, 3);
  const body = a.body.map(([k, t]) => (k === 'h' ? `<h2>${esc(t)}</h2>` : k === 'li' ? `<p class="sp__li">— ${esc(t)}</p>` : `<p>${esc(t)}</p>`)).join('');
  return `
  <article class="sp sp--article">
    <header class="sp__hero sp__hero--article">
      ${crumbs([['Главная', '/'], ['Новости', NEWS_PATH], [a.title]])}
      <p class="sp__kicker mono">Статья ${num(i)} · ${esc(a.date)}</p>
      <h1 class="sp__h1 sp__h1--article">${esc(a.title)}</h1>
      ${a.cover ? `<figure class="art__cover">${img(a.cover, a.title, '', '320px', true)}</figure>` : ''}
    </header>
    <div class="art__body">${body}</div>
    <section class="art__more">
      <p class="mono">Ещё статьи</p>
      <ul class="news-list">${more.map((x) => newsRow(x, NEWS.indexOf(x))).join('')}</ul>
    </section>
    <div class="art__cta"><p>Есть вопрос о здоровье питомца?</p>${callBtn()}</div>
  </article>`;
}

function infoHeader(p: InfoPage, n: string, lead: string) {
  return `<header class="sp__hero sp__hero--info">
      ${crumbs([['Главная', '/'], [p.title]])}
      <p class="sp__num" aria-hidden="true">${n}</p>
      <h1 class="sp__h1">${esc(p.h1)}</h1>
      <p class="sp__lead">${esc(lead)}</p>
    </header>`;
}

export function renderInfoPage(p: InfoPage): string {
  if (p.kind === 'about') return `
  <article class="sp">
    ${infoHeader(p, 'VNS', 'Лечение и реабилитация самых разнообразных животных в Раменском — круглосуточно.')}
    <div class="sp__grid"><div class="sp__main">
      ${ABOUT.map((t, i) => `<section class="sp__block"><p class="mono">( ${num(i)} )</p><p class="about__p">${esc(t)}</p></section>`).join('')}
      <div class="about__gal">${GALLERY.map(g => `<figure>${img(g.img, g.alt)}</figure>`).join('')}</div>
    </div>${callAside()}</div>
  </article>`;

  if (p.kind === 'contacts') return `
  <article class="sp">
    ${infoHeader(p, '24/7', 'Если питомцу нужна помощь, позвоните в клинику и уточните ближайшее удобное время приёма, подготовку к визиту и порядок действий в срочной ситуации.')}
    <div class="ct">
      <div class="ct__item"><p class="mono">Адрес</p><p class="ct__big">${CONTACT.address}</p><a class="btn btn--dark" href="${CONTACT.route}" target="_blank" rel="noopener"><span>Построить маршрут</span>${ARROW}</a></div>
      <div class="ct__item"><p class="mono">Телефон</p><a class="ct__big ct__phone" href="${CONTACT.tel}">${CONTACT.phone}</a>${callBtn('Позвонить')}</div>
      <div class="ct__item"><p class="mono">График работы</p><p class="ct__big">${CONTACT.hours}</p></div>
    </div>
    <section class="sp__block ct__tips"><p class="mono">( 01 )</p><h2>Что удобно уточнить перед визитом</h2><ul class="sp__list">${VISIT_TIPS.map(t => `<li>${t}</li>`).join('')}</ul></section>
    <section class="related"><h2 class="mono">Как добраться и подготовиться к визиту</h2><ul><li><a class="quicklink" href="${u('/veterinar-ramenskoe-priem-v-klinike-bez-vyezda')}">Приём ветеринара в клинике в Раменском →</a></li><li><a class="quicklink" href="${u('/vetklinika-konstantinovo-ramenskoe-vecher-5-min')}">Ветклиника в Константиново →</a></li><li><a class="quicklink" href="${u('/vetklinika-ramenskiy-rayon-10-min-blizhayshaya')}">Ветклиника в Раменском районе →</a></li><li><a class="quicklink" href="${u('/vetklinika-shchenki-kotyata-paket-pervyy')}">Первый приём щенка и котёнка в Раменском →</a></li><li><a class="quicklink" href="${u('/vetklinika-yuzhnyy-rayon-ramenskoe-3-min-trans-fer')}">Ветклиника в Южном районе →</a></li></ul></section>
    <div class="ct__map ymap" data-ymap><a class="ymap__ph" href="${CONTACT.route}" target="_blank" rel="noopener"><span class="mono">Карта загружается…</span><b>Открыть в Яндекс Картах</b></a></div>
  </article>`;

  if (p.kind === 'catalog') return `
  <article class="sp sp--catalog">
    ${infoHeader(p, `${SERVICES.length}`, 'Все направления клиники и полный прайс. Найдите услугу по названию — администратор подскажет порядок записи.')}
    <div class="finder" data-finder>
      <label class="search search--big"><span class="sr-only">Найти направление или процедуру</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.5"/></svg>
        <input type="search" name="q" placeholder="Услуга или процедура" autocomplete="off" enterkeyhint="search">
      </label>
      <a class="quicklink" href="#prices" data-price-jump>Искать в прайсе ↓</a>
      <div class="chips finder__groups" role="group" aria-label="Группы направлений">${GROUPS.map((g, i) => `<button type="button" class="chip${i === 0 ? ' is-active' : ''}" data-group="${g.id}" aria-pressed="${i === 0}">${g.label}</button>`).join('')}</div>
      <p class="finder__status mono" role="status" aria-live="polite"></p>
      <div class="finder__procs" hidden><p class="mono">Отдельные процедуры</p><ul></ul></div>
      <div class="finder__empty" hidden>
        <p>По запросу ничего не нашлось.</p>
        <p class="mono">Попробуйте другое слово или опишите задачу по телефону ${CONTACT.phone} — администратор подскажет, какая услуга нужна.</p>
        <button type="button" class="btn btn--dark" data-finder-reset><span>Показать все направления</span></button>
      </div>
    </div>
    <div class="cat">${GROUPS.filter(g => g.id !== 'all').map(g => `
      <section class="cat__group"><h2 class="cat__h"><span class="mono">${g.label}</span></h2>
        <ul>${SERVICES.filter(s => s.group === g.id).map(s => `<li data-slug="${s.slug}" data-group="${s.group}"><a href="${u(servicePath(s))}" data-route data-cursor="view" data-img="${s.img}">
          <span class="cat__t">${esc(s.title)}</span><span class="cat__d">${esc(s.short)}</span><span class="cat__p">${minPrice(s) ? 'от ' + fmt(minPrice(s)) : s.kicker}</span></a></li>`).join('')}</ul>
      </section>`).join('')}
    </div>
    <section class="related"><h2 class="mono">Дополнительно</h2><ul><li><a class="quicklink" href="${u('/diagnostika')}">Диагностика →</a></li><li><a class="quicklink" href="${u('/infuzionnaya-terapiya-kapelnitsy-ves')}">Инфузионная терапия →</a></li></ul></section>
    ${renderPriceExplorer()}
  </article>`;

  if (p.kind === 'news') return `
  <article class="sp">
    ${infoHeader(p, `${NEWS.length}`, p.desc)}
    <ul class="news-list news-list--page">${NEWS.map(newsRow).join('')}</ul>
    <section class="related"><h2 class="mono">Полезные материалы</h2><ul><li><a class="quicklink" href="${u('/5-zabluzhdenij-vladelcev-domashnih-zhivotnyh')}">Собаки →</a></li><li><a class="quicklink" href="${u('/chem-zanimaetsya-veterinar')}">Ветеринары г. Раменское →</a></li><li><a class="quicklink" href="${u('/dlya-chego-nuzhna-vakcinaciya')}">Для чего нужна вакцинация? →</a></li><li><a class="quicklink" href="${u('/doverie')}">Лечение животных →</a></li></ul></section>
  </article>`;

  // vacancies
  return `
  <article class="sp">
    ${infoHeader(p, 'JOB', VACANCIES.intro)}
    <div class="vac__contacts">${VACANCIES.contacts.map(c => `<a href="${c.tel}" class="vac__c"><span class="mono">${c.name}</span><b>${c.phone}</b></a>`).join('')}</div>
    <div class="vac">${VACANCIES.roles.map((r, i) => `
      <details class="vac__role"${i === 0 ? ' open' : ''}><summary><span class="mono">${num(i)}</span>${esc(r.title)}</summary>
        <div class="vac__body">${r.sections.map(([h, items]) => `<div><p class="mono">${h}</p><ul class="sp__list">${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
      </details>`).join('')}
    </div>
  </article>`;
}

/** Прайс-интерфейс (перенесён с главной на «Услуги и цены»): поиск по всем позициям, направления, сортировка */
export function renderPriceExplorer(): string {
  return `
    <section class="prices prices--page" id="prices" aria-labelledby="prices-title">
      <div class="prices__head">
        <div class="sec-label mono"><span>( ₽ )</span><span>Прайс-лист</span></div>
        <h2 class="prices__title" id="prices-title">Прозрачность <em>в каждой</em> детали.</h2>
        <p class="prices__intro">${ALL_PRICES_COUNT} позиций из прайса клиники. Найдите услугу по названию или выберите направление. Точную стоимость лечения врач называет после осмотра; дополнительные анализы и процедуры обсуждаются отдельно.</p>
      </div>
      <div class="prices__ui">
        <div class="prices__controls">
          <label class="search">
            <span class="sr-only">Поиск по всему прайсу</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.5"/></svg>
            <input type="search" placeholder="Например, «УЗИ», «чипирование», «зуб»" autocomplete="off" inputmode="search">
          </label>
          <div class="sort" role="group" aria-label="Сортировка">
            <span class="mono">Порядок</span>
            <button type="button" class="sort__btn is-active" data-sort="order" aria-pressed="true">По прайсу</button>
            <button type="button" class="sort__btn" data-sort="asc" aria-pressed="false">Дешевле</button>
            <button type="button" class="sort__btn" data-sort="desc" aria-pressed="false">Дороже</button>
          </div>
          <label class="prices__pick">
            <span class="mono">Направление</span>
            <select aria-label="Все направления прайса">${renderPriceOptions()}</select>
          </label>
          <div class="chips prices__cats" role="group" aria-label="Направления">${renderPriceCats()}</div>
        </div>
        <p class="prices__count mono" aria-live="polite"><b>${POPULAR.length}</b> позиций</p>
        <ul class="price-list" role="list">${renderPopularPrices()}</ul>
        <button type="button" class="btn btn--ghost prices__more" hidden><span>Показать ещё</span></button>
        <div class="prices__empty" hidden>
          <p>Ничего не найдено.</p>
          <p class="mono">Опишите задачу по телефону — администратор подскажет, какая услуга нужна.</p>
          <button type="button" class="btn btn--dark" data-reset-prices><span>Сбросить поиск</span></button>
        </div>
        <p class="prices__foot mono">Цены из прайса клиники «Ветеринар на связи». Актуальную стоимость уточняйте по телефону ${CONTACT.phone}.</p>
      </div>
    </section>`;
}

const KIND_LABEL: Record<LivePage['kind'], string> = { procedure: 'Услуга', geo: 'Клиника рядом', info: 'Полезно знать', hub: 'Направление', legal: 'Документ', redirect: '' };

/** Страницы действующего сайта вне каталога: процедура, гео-страница, справочная, документ — компактный шаблон */
export function renderLivePage(p: LivePage): string {
  const parent = p.parent ? ALL_SERVICES.find(s => s.slug === p.parent) : undefined;
  const trail: [string, string?][] = [['Главная', '/']];
  if (p.kind === 'procedure' || p.kind === 'hub') trail.push(['Услуги и цены', '/uslugi-i-tseny']);
  if (parent) trail.push([parent.title, servicePath(parent)]);
  trail.push([p.h1 ?? p.title]);
  const siblings = parent ? childrenOf(parent.slug).filter(x => x.slug !== p.slug).slice(0, 6) : [];
  const legal = p.kind === 'legal';
  return `
  <article class="sp sp--live sp--${p.kind}" data-slug="${p.slug}">
    <header class="sp__hero sp__hero--info">
      ${crumbs(trail)}
      <p class="sp__kicker mono">${KIND_LABEL[p.kind]}${parent ? ` · ${esc(parent.title)}` : ''}</p>
      <h1 class="sp__h1 sp__h1--live">${esc(p.h1 ?? p.title)}</h1>
      ${p.lead ? `<p class="sp__lead">${esc(p.lead)}</p>` : ''}
    </header>
    <div class="sp__grid">
      <div class="sp__main">
        <section class="sp__block sp__rich${legal ? ' sp__rich--doc' : ''}">${rebase(p.body ?? '')}</section>
        ${parent ? `<a class="sp-parent" href="${u(servicePath(parent))}" data-route>
          <span class="mono">Направление</span><b>${esc(parent.title)}</b><span>${esc(parent.short)}</span>${ARROW}</a>` : ''}
      </div>
      ${legal ? '' : callAside()}
    </div>
    ${siblings.length ? `
    <section class="sp-kids">
      <p class="mono">Ещё в направлении «${esc(parent!.title)}»</p>
      <ul>${siblings.map(k => `<li><a href="${u('/' + k.slug)}">${esc(k.title)}${ARROW}</a></li>`).join('')}</ul>
    </section>` : ''}
  </article>`;
}

export function renderRoute(r: Route): string {
  if (r.kind === 'service') return renderServicePage(r.service);
  if (r.kind === 'article') return renderArticlePage(r.article);
  if (r.kind === 'info') return renderInfoPage(r.page);
  if (r.kind === 'live') return renderLivePage(r.page);
  return '';
}

export function routeMeta(r: Route): { title: string; desc: string; path: string } {
  if (r.kind === 'service') return { title: r.service.seoTitle || `${r.service.h1} — «Ветеринар на связи»`, desc: r.service.seoDesc || r.service.lead, path: servicePath(r.service) };
  if (r.kind === 'article') return { title: r.article.seoTitle || `${r.article.title} | Ветеринар на связи`, desc: r.article.seoDesc || excerpt(r.article), path: articlePath(r.article) };
  if (r.kind === 'info') return { title: `${r.page.title} — ветеринарная клиника «Ветеринар на связи», Раменское`, desc: r.page.desc, path: r.page.path };
  if (r.kind === 'live') return { title: r.page.title, desc: r.page.desc || r.page.lead || '', path: livePath(r.page) };
  return { title: '', desc: '', path: '/' };
}
export { PAGES };
