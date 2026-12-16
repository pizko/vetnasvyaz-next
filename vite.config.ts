import { defineConfig, type Plugin } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { ALL_SERVICES, HIDDEN_SLUGS, HIDDEN_TO, NEWS, PAGES, setBase, setLivePages, resolveRoute, servicePath, articlePath, livePath, NEWS_PATH, type LivePage } from './src/data.ts';
import livePagesRaw from './src/content/pages.json' with { type: 'json' };
import seoOverrides from './src/content/seo-overrides.json' with { type: 'json' };
import {
  renderServiceRows, renderGroupChips, renderPopularPrices, renderPriceCats, renderStory, renderStoryText,
  renderReviews, renderGallery, renderUrgent, renderNewsTeasers, renderServiceFooterLinks, renderRoute, routeMeta, esc,
  renderHomeDirections,
} from './src/render.ts';

/** Ручные SEO-правки поверх импортированных страниц (pages.json перезаписывает tools/import-live.py) */
const OVR = seoOverrides as Record<string, Partial<LivePage>>;
const livePages = (livePagesRaw as LivePage[]).map(p => (OVR[p.slug] ? { ...p, ...OVR[p.slug] } : p))
  .filter(p => !HIDDEN_SLUGS.has(p.slug));  // скрытые разделы — см. HIDDEN_SECTIONS в data.ts
setLivePages(livePages);
const REDIRECT_PAGES = (livePages as LivePage[]).filter(p => p.kind === 'redirect');

// База для GitHub Pages: BASE=/vetnasvyaz-next/ npm run build
const BASE = process.env.BASE || '/';
setBase(BASE);
const ORIGIN = 'https://vetnasvyaz.ru';
/** Превью (GitHub Pages) закрыто от индексации; боевая сборка (BASE=/) — открыта */
const PREVIEW = BASE !== '/';
/** Старые адреса → новые (на боевом сайте это делает .htaccess, здесь — страницы-перенаправления) */
const REDIRECTS: [string, string][] = [
  ['/onkologiya-zhivotnykh-ramenskoe', '/onkologiya'],
  ...REDIRECT_PAGES.map(p => [livePath(p), p.to ?? NEWS_PATH] as [string, string]),
  // скрытые разделы и их процедуры → «Услуги и цены» (как 301 на боевом сайте)
  ...[...HIDDEN_SLUGS].map(sl => ['/' + sl, HIDDEN_TO] as [string, string]),
];

// Префикс базы для корневых ссылок в HTML (href/src/srcset), которые Vite не переписывает сам.
const withBase = (html: string) => {
  if (BASE === '/') return html;
  const b = BASE.replace(/^\/|\/$/g, '');
  const skip = `(?!/|${b}/)`;
  return html
    .replace(new RegExp(`((?:href|src|content)=")/${skip}`, 'g'), `$1${BASE}`)
    .replace(new RegExp(`((?:srcset|imagesrcset)="[^"]*)`, 'g'), m => m.replace(new RegExp(`(^|[",]\\s*|="?)/${skip}`, 'g'), `$1${BASE}`));
};

/** Все внутренние адреса сайта — повторяют адреса действующего vetnasvyaz.ru */
const ALL_PATHS = [...ALL_SERVICES.map(servicePath), ...PAGES.map(p => p.path), ...NEWS.map(articlePath),
  ...(livePages as LivePage[]).filter(p => p.kind !== 'redirect').map(livePath)];
/** Файл для адреса: '/kardiologiya' → kardiologiya.html, '/novosti/x/' → novosti/x/index.html */
const fileFor = (p: string) => (p.endsWith('/') ? p.slice(1) + 'index.html' : p.slice(1) + '.html');

function crumbsLd(path: string, title: string) {
  const r = resolveRoute(path)!;
  const items: [string, string][] = [['Главная', '/']];
  if (r.kind === 'service' || (r.kind === 'live' && (r.page.kind === 'procedure' || r.page.kind === 'hub'))) items.push(['Услуги и цены', '/uslugi-i-tseny']);
  if (r.kind === 'live' && r.page.parent) { const s = ALL_SERVICES.find(x => x.slug === r.page.parent); if (s) items.push([s.title, servicePath(s)]); }
  if (r.kind === 'article') items.push(['Новости', NEWS_PATH]);
  items.push([title, path]);
  const ld: Record<string, unknown>[] = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ORIGIN + p })) }];
  if (r.kind === 'article') ld.push({ '@context': 'https://schema.org', '@type': 'Article', headline: r.article.title, mainEntityOfPage: ORIGIN + path, publisher: { '@type': 'VeterinaryCare', name: 'Ветеринар на связи' } });
  return ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('');
}

function pageHtml(base: string, path: string) {
  const r = resolveRoute(path)!;
  const m = routeMeta(r);
  return base
    .replace(/<link[^>]*rel="preload"[^>]*hero-dog[^>]*>/g, '')
    .replace(/<title>.*?<\/title>/, `<title>${esc(m.title)}</title>`)
    .replace(/<meta name="description" content=".*?"/, `<meta name="description" content="${esc(m.desc)}"`)
    .replace(/<link rel="canonical" href=".*?"/, `<link rel="canonical" href="${ORIGIN}${m.path}"`)
    .replace(/<meta property="og:title" content=".*?"/, `<meta property="og:title" content="${esc(m.title)}"`)
    .replace(/<meta property="og:description" content=".*?"/, `<meta property="og:description" content="${esc(m.desc)}"`)
    .replace(/<meta property="og:url" content=".*?"/, `<meta property="og:url" content="${ORIGIN}${m.path}"`)
    .replace('</head>', `${crumbsLd(m.path, r.kind === 'live' ? (r.page.h1 ?? r.page.title) : r.kind === 'service' ? r.service.title : r.kind === 'article' ? r.article.title : r.kind === 'info' ? r.page.title : '')}</head>`)
    .replace('<html lang="ru">', '<html lang="ru" data-route="page">')
    .replace(/<div id="page-view" class="page-view" hidden>[\s\S]*?<\/div><!--\/page-view-->/, `<div id="page-view" class="page-view">${renderRoute(r)}</div><!--/page-view-->`)
    .replace(/<main id="main" class="home-view">[\s\S]*?<\/main>/, '<main id="main" class="home-view" data-stub></main>');
}

function prerender(): Plugin {
  let outDir = 'dist';
  return {
    name: 'vet-prerender',
    configResolved(c) { outDir = c.build.outDir; },
    // dev: любые адреса страниц отдаём главным index.html — дальше их рендерит клиентский роутер
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const p = (req.url || '').split('?')[0];
        if (ALL_PATHS.some(x => x === p || x === p + '/' || x + '.html' === p)) req.url = '/index.html';
        next();
      });
    },
    transformIndexHtml(html) {
      if (PREVIEW) html = html.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n  <meta name="robots" content="noindex, nofollow" />');
      return html
        .replace('<!--@DIRECTIONS-->', renderHomeDirections())
        .replace('<!--@SERVICES-->', renderServiceRows())
        .replace('<!--@GROUPS-->', renderGroupChips())
        .replace('<!--@PRICES-->', renderPopularPrices())
        .replace('<!--@PRICE_CATS-->', renderPriceCats())
        .replace('<!--@STORY_MEDIA-->', renderStory())
        .replace('<!--@STORY_TEXT-->', renderStoryText())
        .replace('<!--@REVIEWS-->', renderReviews())
        .replace('<!--@GALLERY-->', renderGallery())
        .replace('<!--@URGENT-->', renderUrgent())
        .replace('<!--@NEWS-->', renderNewsTeasers())
        .replace(/<!--@FOOTER_SERVICES-->/g, renderServiceFooterLinks());
    },
    // Пререндер всех внутренних страниц по их исходным адресам (/kardiologiya.html, /novosti/<slug>/ …)
    closeBundle() {
      const base = readFileSync(resolve(outDir, 'index.html'), 'utf8');
      const write = (p: string, html: string) => {
        const file = resolve(outDir, fileFor(p));
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, html);
      };
      for (const p of ALL_PATHS) write(p, pageHtml(base, p));
      for (const [from, to] of REDIRECTS) {
        const href = (BASE + to.slice(1)).replace(/\/+/g, '/');
        write(from, `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="robots" content="noindex"><link rel="canonical" href="${ORIGIN}${to}"><meta http-equiv="refresh" content="0; url=${href}"><title>Перенаправление</title></head><body><a href="${href}">Перейти</a></body></html>`);
      }
      writeFileSync(resolve(outDir, '404.html'), `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Страница не найдена — Ветеринар на связи</title><style>body{background:#f4f1e9;color:#101414;margin:12vh 8vw;font:18px/1.6 sans-serif}h1{font:600 clamp(38px,6vw,90px)/1.1 Georgia}a{color:inherit;margin-right:2rem;display:inline-block}input,button{padding:12px;font:inherit;max-width:100%;box-sizing:border-box}button{background:#cbf36b;cursor:pointer}</style></head><body><main>ВЕТЕРИНАР НА СВЯЗИ / 404<h1>Страница не найдена</h1><form action="${BASE}uslugi-i-tseny"><input aria-label="Услуга" placeholder="Название услуги" name="q"><button>Найти</button></form><p><a href="${BASE}">На главную</a><a href="${BASE}uslugi-i-tseny">Все услуги и цены</a></p></main></body></html>`);
      // карта сайта — адреса действующего сайта, без перенаправлений
      const urls = ['/', ...ALL_PATHS].map(p => `<url><loc>${ORIGIN}${p}</loc></url>`).join('');
      writeFileSync(resolve(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
      writeFileSync(resolve(outDir, 'robots.txt'), PREVIEW ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`);
    },
  };
}

function basePaths(): Plugin {
  return { name: 'vet-base-paths', transformIndexHtml: { order: 'post', handler: withBase } };
}

export default defineConfig({
  base: BASE,
  plugins: [prerender(), basePaths()],
  server: { port: 5199 },
  preview: { port: 5199 },
});
