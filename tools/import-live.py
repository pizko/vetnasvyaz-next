#!/usr/bin/env python3
"""Импорт контента с действующего vetnasvyaz.ru (локальная копия public_html) в src/content/.

Запуск: python3 -I tools/import-live.py <путь к копии public_html> <sitemap.xml>
Пишет:
  src/content/pages.json        — страницы действующего сайта, которых нет среди 27 направлений и 19 статей
  src/content/live-services.json — для 27 направлений: h1, лид, прайс, дочерние страницы (для сверки и обновления)
  tools/live-images.txt         — список картинок, которые нужно перенести (конвертирует tools/convert-images.mjs)
Тексты переносятся как есть (без переписывания медицинской информации), разметка очищается до безопасного набора тегов.
"""
import html, json, re, sys
from html.parser import HTMLParser
from pathlib import Path

SRC = Path(sys.argv[1]); SITEMAP = Path(sys.argv[2]); ROOT = Path(__file__).resolve().parent.parent
ALLOWED = {'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'b', 'strong', 'em', 'i', 'br', 'a', 'img', 'blockquote'}
VOID = {'br', 'img'}
images: set[str] = set()

def norm_href(h: str) -> str | None:
    h = h.strip()
    if h.startswith(('tel:', 'mailto:', 'https://yandex', 'https://wa.me', 'https://t.me')): return h
    h = re.sub(r'^https?://(www\.)?vetnasvyaz\.ru', '', h)
    if h.startswith(('http://', 'https://')): return h
    if not h.startswith('/') or h.startswith('//'): return None
    if h.startswith('/assets/img/'): return img_path(h)  # ссылка на полноразмерное фото → перенесённая копия
    h = h.split('#')[0]
    h = re.sub(r'\.html$', '', h)
    return h or '/'

def img_path(src: str) -> str | None:
    src = re.sub(r'^https?://(www\.)?vetnasvyaz\.ru', '', src.split('?')[0])
    name = src.rsplit('/', 1)[-1]
    name = re.sub(r'\.(jpe?g|png|webp|gif)\.\d+$', r'.\1', name, flags=re.I)  # "x.jpg.1" → "x.jpg" (оригинал лучшего качества)
    if not re.search(r'\.(jpe?g|png|webp)$', name, re.I): return None
    if not (SRC / 'assets/img' / name).exists(): return None
    images.add(name)
    return '/img/live/' + re.sub(r'\.(jpe?g|png|webp)$', '.webp', name, flags=re.I)

class Clean(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.out = []; self.skip = 0; self.stack = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('script', 'style', 'iframe', 'noscript', 'svg', 'form', 'button'): self.skip += 1; return
        if self.skip or tag not in ALLOWED: return
        if tag == 'a':
            h = norm_href(a.get('href', '') or '')
            if not h: self.stack.append(None); return
            self.stack.append('a'); ext = h.startswith('http')
            self.out.append(f'<a href="{html.escape(h)}"' + (' target="_blank" rel="noopener"' if ext else '') + '>'); return
        if tag == 'img':
            p = img_path(a.get('src', '') or '')
            if p: self.out.append(f'<img src="{p}" alt="{html.escape(a.get("alt") or "")}" loading="lazy" decoding="async">')
            return
        if tag in ('th', 'td'):
            self.out.append(f'<{tag}' + (' scope="col"' if tag == 'th' else '') + '>'); return
        self.out.append(f'<{tag}>')
    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'iframe', 'noscript', 'svg', 'form', 'button'): self.skip = max(0, self.skip - 1); return
        if self.skip or tag not in ALLOWED or tag in VOID: return
        if tag == 'a':
            t = self.stack.pop() if self.stack else None
            if t: self.out.append('</a>')
            return
        self.out.append(f'</{tag}>')
    def handle_data(self, d):
        if not self.skip: self.out.append(html.escape(d, quote=False))

def clean(fragment: str) -> str:
    c = Clean(); c.feed(fragment); s = ''.join(c.out)
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'<(p|h2|h3|h4|li|td|th|b|strong|em|i)>\s*</\1>', '', s)
    s = re.sub(r'<(p|h2|h3|h4|li|td|th|b|strong|em|i)>\s*</\1>', '', s)
    s = re.sub(r'\s*(</?(?:h2|h3|h4|p|ul|ol|li|table|thead|tbody|tr|blockquote)>)\s*', r'\1', s)
    return s.strip()

MANUAL_PARENT = {  # у этих страниц на действующем сайте нет блока «Услуги направления» — родитель по теме
    'endoskopiya-zhkt-narkoz-zapis': 'narkoz-anesteziya', 'grip-u-ptitsy-ornitolog-zapis': 'ornitolog-ptitsy-popugai-zapis',
    'linika-ptitsy-perya-osmotr-zapis': 'ornitolog-ptitsy-popugai-zapis', 'ornitologiya': 'ornitolog-ptitsy-popugai-zapis',
    'trikho-moniaz-ptits-lechenie': 'ornitolog-ptitsy-popugai-zapis', 'paket-uzi-analizy-chek-ap-zdorovye': 'laboratoriya-vns',
}
SKIP = {'infuzionnaya-terapiya-kapelnitsy-ves'}  # уже есть как страница направления (src/content/services.json)
LEAD = {'politika-konfidencialnosti': 'Политика обработки персональных данных ветеринарной клиники «Ветеринар на связи» (ИП Ванюшкин И. С.), Раменское.'}

def tidy(s: str) -> str:
    # ссылки-карточки «<a>Рубрика<h2>Название</h2><p>Описание</p><b>Подробнее</b></a>» → список ссылок
    def card(m):
        return f'<li><a href="{m.group(1)}">{m.group(2).strip()}</a> — {m.group(3).strip()}</li>'
    s = re.sub(r'<a href="([^"]+)">[^<]*<h2>(.*?)</h2><p>(.*?)</p>(?:<b>Подробнее</b>)?\s*</a>\s*', card, s)
    s = re.sub(r'((?:<li><a href="[^"]+">[^<]*</a> — [^<]*</li>)+)', r'<ul class="lp-links">\1</ul>', s)
    s = re.sub(r'[\u2800\u200b\ufe0f]|[\U0001F300-\U0001FAFF\u2600-\u27BF]', '', s)   # эмодзи и «пустые» символы
    s = re.sub(r'(<br>\s*){2,}', '<br>', s)
    s = re.sub(r'^(?:\s|<br>)+|(?:\s|<br>)+$', '', s)
    return paragraphs(s)

BLOCK = re.compile(r'(<(table|ul|ol|blockquote|h2|h3|h4|p)>.*?</\2>)', re.S)
def paragraphs(s: str) -> str:
    # текст вне блочных тегов (на старом сайте абзацы шли через <br>) → настоящие абзацы <p>
    out, pos = [], 0
    def flush(run):
        for part in re.split(r'<br>', run):
            part = part.strip()
            if re.sub(r'<[^>]+>', '', part).strip(): out.append(f'<p>{part}</p>')
    for m in BLOCK.finditer(s):
        flush(s[pos:m.start()]); out.append(m.group(1).replace('<br>', ' ') if m.group(2) in ('h2', 'h3', 'h4') else m.group(1)); pos = m.end()
    flush(s[pos:])
    return ''.join(out)

def text(s: str) -> str:
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()

def meta(s, name, prop=False):
    m = re.search(rf'<meta {"property" if prop else "name"}="{name}" content="([^"]*)"', s)
    return html.unescape(m.group(1)) if m else ''

def parse(path: Path):
    s = path.read_text(encoding='utf-8')
    title = html.unescape(re.search(r'<title>(.*?)</title>', s, re.S).group(1)).strip()
    desc = meta(s, 'description')
    h1m = re.search(r'<h1>(.*?)</h1>\s*(?:<p>(.*?)</p>)?', s, re.S)
    h1 = text(h1m.group(1)) if h1m else title
    lead = text(h1m.group(2) or '') if h1m else ''
    if not lead or lead.endswith('...') or lead.endswith('…'): lead = desc
    # основной контент — блоки concept-content после заголовка и до связанных ссылок/карты
    after = s[h1m.end():] if h1m else s
    stop = re.search(r'<!-- vn-links -->|concept-map-section|class="concept-shell concept-final"', after)
    main = after[:stop.start()] if stop else after
    body = tidy(clean(main))
    # связанные страницы направления (блок vn-links)
    links = []
    vl = re.search(r'<!-- vn-links -->(.*?)<!-- /vn-links -->', s, re.S)
    if vl:
        for h, t in re.findall(r'<a class="concept-service-card" href="([^"]+)">.*?<h2>(.*?)</h2>', vl.group(1), re.S):
            links.append([norm_href(h), text(t)])
    prices = []
    for row in re.findall(r'<tr>(.*?)</tr>', main, re.S):
        cells = [text(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
        if len(cells) >= 2 and re.fullmatch(r'[\d\s]+', cells[-1] or 'x'):
            prices.append({'n': cells[0], 'v': int(re.sub(r'\D', '', cells[-1]))})
    return dict(title=title, desc=desc, h1=h1, lead=lead, body=body, links=links, prices=prices)

def kind_of(slug: str) -> str:
    if slug in ('1', '2', '3'): return 'redirect'
    if slug.startswith('politika'): return 'legal'
    if slug.startswith(('vetklinika-', 'veterinar-ramenskoe')): return 'geo'
    if slug in ('5-zabluzhdenij-vladelcev-domashnih-zhivotnyh', 'chem-zanimaetsya-veterinar', 'doverie', 'dlya-chego-nuzhna-vakcinaciya'): return 'info'
    if slug in ('diagnostika',): return 'hub'
    return 'procedure'

def main():
    locs = re.findall(r'<loc>https://vetnasvyaz\.ru(/[^<]*)</loc>', SITEMAP.read_text())
    services = json.loads((ROOT / 'src/content/services.json').read_text())
    news = {a['slug'] for a in json.loads((ROOT / 'src/content/news.json').read_text())}
    catalog = re.findall(r'<a class="concept-service-card" href="/([^"]+)">\s*<span>([^<]*)</span>\s*<h2>([^<]*)</h2>\s*<p>([^<]*)</p>',
                         (SRC / 'uslugi-i-tseny.html').read_text())
    cat_slugs = [c[0] for c in catalog]
    info_pages = {'o-kompanii', 'uslugi-i-tseny', 'novosti', 'vakansii', 'contacts', ''}
    live_services = {}
    for sl, kicker, title, short in catalog:
        d = parse(SRC / f'{sl}.html'); d.update(seoTitle=d['title'], seoDesc=d['desc'], kicker=html.unescape(kicker), title=html.unescape(title), short=html.unescape(short))
        live_services[sl] = d
    parent = {}
    for sl, d in live_services.items():
        for h, _ in d['links']:
            if h and h.startswith('/'): parent.setdefault(h.strip('/'), sl)
    pages = []
    for loc in locs:
        sl = loc.strip('/')
        if sl in SKIP or sl in info_pages or sl in cat_slugs or (sl.startswith('novosti/') and sl.split('/')[1] in news): continue
        f = SRC / f'{sl}.html'
        if not f.exists(): print('нет файла', sl, file=sys.stderr); continue
        d = parse(f); k = kind_of(sl)
        d.update(slug=sl, kind=k, parent=parent.get(sl) or MANUAL_PARENT.get(sl))
        if sl in LEAD: d['lead'] = LEAD[sl]
        if k == 'redirect': d = dict(slug=sl, kind=k, to='/novosti/', title=d['title'])
        pages.append(d)
    # одинаковые Description у разных страниц (так на действующем сайте) → добавить в начало заголовок страницы
    from collections import Counter
    dup = Counter(p.get('desc') for p in pages)
    for p in pages:
        if p.get('desc') and dup[p['desc']] > 1: p['desc'] = f"{p['h1']}. {p['desc']}"
    (ROOT / 'src/content/pages.json').write_text(json.dumps(pages, ensure_ascii=False, indent=1) + '\n')
    (ROOT / 'src/content/live-services.json').write_text(json.dumps(live_services, ensure_ascii=False, indent=1) + '\n')
    idx = [dict(slug=p['slug'], kind=p['kind'], title=p.get('h1') or p['title'], parent=p.get('parent')) for p in pages if p['kind'] != 'redirect']
    (ROOT / 'src/content/live-index.json').write_text(json.dumps(idx, ensure_ascii=False) + '\n')
    lp = [dict(slug=p['slug'], title=p['h1'], group='spec', prices=p['prices']) for p in pages if p.get('prices')]
    (ROOT / 'src/content/live-prices.json').write_text(json.dumps(lp, ensure_ascii=False, indent=1) + '\n')
    (ROOT / 'tools/live-images.txt').write_text('\n'.join(sorted(images)) + '\n')
    # отчёт: сверка прайсов 27 направлений с новой версией
    by = {s['slug']: s for s in services}
    for sl, d in live_services.items():
        old = by.get(sl)
        if not old: print(f'НАПРАВЛЕНИЕ {sl}: нет в новой версии, цен на сайте {len(d["prices"])}'); continue
        a = {(p['n'], p['v']) for p in old['prices']}; b = {(p['n'], p['v']) for p in d['prices']}
        if a != b: print(f'ЦЕНЫ {sl}: в новой {len(a)}, на сайте {len(b)}, только в новой {len(a-b)}, только на сайте {len(b-a)}')
    from collections import Counter
    print('страниц перенесено:', len(pages), dict(Counter(p['kind'] for p in pages)), 'картинок:', len(images),
          'без родителя:', [p['slug'] for p in pages if p['kind'] == 'procedure' and not p.get('parent')])

main()
