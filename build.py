# Build index.html from src/app.html: transpile the app script for older TV browsers (Chromium 69+).
import re, subprocess, pathlib
root = pathlib.Path(__file__).parent
src = (root/'src/app.html').read_text()
import datetime, zoneinfo
stamp = datetime.datetime.now(zoneinfo.ZoneInfo('Asia/Jerusalem')).strftime('%d.%m.%Y %H:%M')
src = src.replace('__BUILD__', stamp)
blocks = list(re.finditer(r'<script>\n\{\n(.*?)\n\}\n</script>', src, re.S))
assert len(blocks) == 1, len(blocks)
code = '{\n' + blocks[0].group(1) + '\n}'
out = subprocess.run(['npx', '--yes', 'esbuild@0.24.2', '--loader=js', '--target=chrome69', '--log-level=warning'],
                     input=code, capture_output=True, text=True)
if out.returncode: raise SystemExit(out.stderr)
html = src[:blocks[0].start()] + '<script>\n' + out.stdout + '</script>' + src[blocks[0].end():]
(root/'index.html').write_text(html)
(root/'version.json').write_text('{"v": "%s"}\n' % stamp)
print('built', len(html), 'bytes;', out.stderr.strip() or 'no warnings')
