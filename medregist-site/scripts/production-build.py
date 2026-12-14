#!/usr/bin/env python3
"""Build from the existing, most complete static site in dist, preserving design."""
import os, re, shutil
from pathlib import Path
from urllib.parse import urlsplit
root = Path(__file__).resolve().parent.parent
origin = os.environ.get('SITE_ORIGIN', '')
u = urlsplit(origin)
if u.scheme != 'https' or not u.hostname or u.netloc != u.hostname or u.path or u.query or u.fragment or u.hostname.startswith('www.') or not re.fullmatch(r'[a-z0-9.-]+', u.hostname) or '.' not in u.hostname:
    raise SystemExit('SITE_ORIGIN must be https:// followed by the primary ASCII domain, without a trailing slash')
metric = os.environ.get('YANDEX_METRIKA_ID', '')
if metric and not re.fullmatch(r'[0-9]+', metric):
    raise SystemExit('YANDEX_METRIKA_ID must contain only digits')
target = root / 'build'
shutil.rmtree(target, ignore_errors=True)
shutil.copytree(root / 'dist', target, ignore=shutil.ignore_patterns('.openai'))
old = 'https://medregist-2026.tidyhull128.chatgpt.site'
for path in target.rglob('*'):
    if path.suffix not in ('.html', '.xml', '.txt', '.js'): continue
    text = path.read_text(encoding='utf-8').replace(old, origin)
    if path.suffix == '.html':
        canonical = re.search(r'<link rel="canonical" href="([^"]+)"', text)
        if canonical:
            text = re.sub(r'(<meta property="og:url" content=")[^"]*(")', lambda m:m.group(1)+canonical.group(1)+m.group(2), text)
    path.write_text(text, encoding='utf-8')
config = "window.MEDREGIST_CONFIG={leadEndpoint:'/api/leads',yandexMetrikaId:" + (metric or "''") + "};\n"
if metric:
    config += "(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t);a=e.getElementsByTagName(t)[0];k.async=1;k.src=r;a.parentNode.insertBefore(k,a)})(window,document,'script','https://mc.yandex.ru/metrika/tag.js','ym');\n"
    config += "ym("+metric+",'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:false});\n"
(target / 'assets/runtime-config.js').write_text('// Public configuration; no secrets.\n'+config, encoding='utf-8')
print('Built', target, 'for', origin)
