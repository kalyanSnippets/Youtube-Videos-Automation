#!/usr/bin/env python3
"""Turn an UPLOAD_Rxx.md package into simple HTML that Google Drive converts to a clean Google Doc.
Usage: md_to_doc_html.py in.md out.html"""
import html, re, sys
def inline(t):
    t = html.escape(t); t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t); return re.sub(r'`(.+?)`', r'\1', t)
out, code, rows = [], False, []
def flush():
    global rows
    if rows: out.append('<table style="border-collapse:collapse">' + ''.join(rows) + '</table>'); rows = []
for line in open(sys.argv[1], encoding='utf-8').read().split('\n'):
    if line.startswith('```'):
        flush(); out.append('</pre>' if code else '<pre style="font-family:Arial;font-size:11pt;white-space:pre-wrap;background:#f3f3f3;padding:8px">'); code = not code; continue
    if code: out.append(html.escape(line)); continue
    if line.startswith('|'):
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        if all(set(c) <= set('-: ') for c in cells): continue
        tag = 'th' if not rows else 'td'
        rows.append('<tr>' + ''.join(f'<{tag} style="border:1px solid #bbb;padding:4px 6px;text-align:left">{inline(c)}</{tag}>' for c in cells) + '</tr>'); continue
    flush()
    m = re.match(r'(#{1,3}) (.*)', line)
    if m: out.append(f'<h{len(m.group(1))}>{inline(m.group(2))}</h{len(m.group(1))}>')
    elif line.strip() == '---': out.append('<hr>')
    elif re.match(r'\d+\. ', line) or line.startswith('- '): out.append('<p style="margin:2px 0">' + inline(line) + '</p>')
    elif line.strip(): out.append('<p>' + inline(line) + '</p>')
flush()
open(sys.argv[2], 'w', encoding='utf-8').write('<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:11pt">' + '\n'.join(out) + '</body></html>')
