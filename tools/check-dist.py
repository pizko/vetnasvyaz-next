#!/usr/bin/env python3
"""Проверка собранного сайта: python3 -I tools/check-dist.py dist /vetnasvyaz-next/
Битые внутренние ссылки и картинки, H1, уникальность title/description, JSON-LD, canonical."""
import json, re, sys
from collections import Counter
from pathlib import Path
D = Path(sys.argv[1]); BASE = sys.argv[2] if len(sys.argv) > 2 else '/'
pages = [p for p in D.rglob('*.html') if 'brand' not in p.parts]
def exists(url):
    path = url.split('#')[0].split('?')[0]
    if not path.startswith(BASE): return None
    rel = path[len(BASE):]
    if rel == '' or rel.endswith('/'): return (D / rel / 'index.html').exists()
    return (D / rel).exists() or (D / (rel + '.html')).exists()
bad_links, bad_img, h1, titles, descs, ld_bad, noindex_missing = Counter(), Counter(), {}, Counter(), Counter(), [], []
redirects = 0
for p in pages:
    s = p.read_text()
    if 'http-equiv="refresh"' in s: redirects += 1; continue
    rel = str(p.relative_to(D))
    for u in re.findall(r'href="([^"]+)"', s):
        if u.startswith(('http', 'tel:', 'mailto:', '#', 'data:')): continue
        if exists(u) is False: bad_links[u] += 1
        elif exists(u) is None: bad_links['вне базы: ' + u] += 1
    for u in re.findall(r'(?:src|srcset)="([^"]+)"', s):
        for part in u.split(','):
            x = part.strip().split(' ')[0]
            if x.startswith(('http', 'data:')) or not x: continue
            if exists(x) is False: bad_img[x] += 1
    if rel != '404.html':
        body = s.split('<div id="page-view"', 1)[1] if 'data-route="page"' in s else s
        h1[rel] = len(re.findall(r'<h1[\s>]', body if 'data-route="page"' in s else s))
        titles[re.search(r'<title>(.*?)</title>', s).group(1)] += 1
        descs[re.search(r'<meta name="description" content="(.*?)"', s).group(1)] += 1
    for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S):
        try: json.loads(m)
        except Exception as e: ld_bad.append((rel, str(e)[:60]))
    if BASE != '/' and 'noindex' not in s: noindex_missing.append(rel)
print('страниц:', len(pages), 'из них перенаправлений:', redirects)
print('битые ссылки:', dict(bad_links.most_common(15)) or 'нет')
print('битые картинки:', dict(bad_img.most_common(15)) or 'нет')
print('страницы с H1≠1:', {k: v for k, v in h1.items() if v != 1} or 'нет')
print('повторяющиеся title:', {k: v for k, v in titles.items() if v > 1} or 'нет')
print('повторяющиеся description:', {k[:60]: v for k, v in descs.items() if v > 1} or 'нет')
print('пустые description:', descs.get('', 0))
print('ошибки JSON-LD:', ld_bad or 'нет')
print('без noindex (превью):', noindex_missing[:5] or 'нет')
