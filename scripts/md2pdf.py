#!/usr/bin/env python3
"""Markdown (Persian/RTL) → styled HTML → PDF via LibreOffice. Usage: md2pdf.py in.md out.pdf"""
import markdown, subprocess, sys, os, html, tempfile, shutil

CSS = """
@page { size: A4; margin: 18mm 16mm; }
body { font-family: 'Vazirmatn', 'Tahoma', sans-serif; direction: rtl; text-align: right; font-size: 10.5pt; line-height: 1.6; color: #1a1330; }
h1 { font-size: 20pt; color: #1b2a66; border-bottom: 2px solid #e8b84a; padding-bottom: 4px; margin-top: 0; }
h2 { font-size: 14pt; color: #1f8a7e; margin-top: 18pt; }
h3 { font-size: 12pt; color: #1b2a66; }
table { border-collapse: collapse; width: 100%; margin: 8pt 0; font-size: 9.5pt; }
th { background: #1b2a66; color: #fff3d6; padding: 5px 7px; border: 1px solid #1b2a66; text-align: right; }
td { padding: 5px 7px; border: 1px solid #cfc6ad; vertical-align: top; }
tr:nth-child(even) td { background: #f6f3ea; }
code { font-family: 'DejaVu Sans Mono', monospace; font-size: 9pt; background: #f0eee6; padding: 1px 4px; direction: ltr; unicode-bidi: embed; }
pre { background: #f0eee6; border: 1px solid #d8d2be; padding: 8px; direction: ltr; text-align: left; font-size: 8.5pt; white-space: pre-wrap; }
blockquote { border-right: 3px solid #2bb3a3; margin: 8px 0; padding: 4px 10px; color: #444; background: #f3faf9; }
ul, ol { padding-right: 18px; }
"""

def main(src, dst):
    md = open(src, encoding='utf-8').read()
    body = markdown.markdown(md, extensions=['tables', 'fenced_code'])
    doc = f"<!DOCTYPE html><html lang='fa' dir='rtl'><head><meta charset='utf-8'><style>{CSS}</style></head><body>{body}</body></html>"
    tmp = tempfile.mkdtemp()
    hp = os.path.join(tmp, 'doc.html'); open(hp, 'w', encoding='utf-8').write(doc)
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', hp, '--outdir', tmp], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=240)
    shutil.move(os.path.join(tmp, 'doc.pdf'), dst)
    shutil.rmtree(tmp); print('written', dst)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
