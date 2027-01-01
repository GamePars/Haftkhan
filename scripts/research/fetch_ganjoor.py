#!/usr/bin/env python3
"""Download Ganjoor section pages and write their bayts as 'bnNN<TAB>m1 | m2' text files.
Usage: python3 -I fetch_ganjoor.py <out_dir> <slug/section> ...   (e.g. kkavoos/sh7)"""
import sys, re, html, time, urllib.request, os
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for slug in sys.argv[2:]:
    url = f"https://ganjoor.net/ferdousi/shahname/{slug}/"
    dst = os.path.join(out, slug.replace('/', '_') + '.txt')
    if os.path.exists(dst):
        print('cached', slug); continue
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (haft-khan codex verification)'})
    data = urllib.request.urlopen(req, timeout=40).read().decode('utf-8', 'replace')
    title = re.search(r'<title>(.*?)</title>', data, re.S)
    bayts = re.findall(r'<div class="b" id="bn(\d+)"><div class="m1"><p>(.*?)</p></div>\s*<div class="m2"><p>(.*?)</p></div>', data, re.S)
    with open(dst, 'w', encoding='utf-8') as f:
        f.write('# ' + html.unescape(title.group(1)).strip() if title else '# ?')
        f.write('\n# ' + url + '\n')
        for n, m1, m2 in bayts:
            f.write(f"bn{n}\t{html.unescape(m1).strip()} | {html.unescape(m2).strip()}\n")
    print(slug, len(bayts), 'bayts')
    time.sleep(0.6)
