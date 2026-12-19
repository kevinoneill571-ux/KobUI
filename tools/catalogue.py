"""Called by tools/catalogue.sh with every kernel's static meta (JSON on stdin). See that file for what it does."""
import json
import re
import sys
from pathlib import Path

CHECK = '--check' in sys.argv[1:]
README = Path('components/README.md')
START = "<!-- kernels:start · written by tools/catalogue.sh from each kernel's static meta: edit those, not this -->"
END = '<!-- kernels:end -->'
KINDS = {'turn': 'Turn: set a value', 'press': 'Press: choose or act', 'show': 'Show: display only'}
FIELDS = {'kind': str, 'does': str, 'apps': list, 'events': list, 'bench': bool}

metas = json.load(sys.stdin)
problems = []
files = sorted(p.stem for p in Path('components').glob('kernel-*.js'))
for tag in files:
    if tag not in metas:
        problems.append(f'{tag}.js does not define <{tag}>')

for tag, m in sorted(metas.items()):
    if m is None:
        problems.append(f'{tag}: no static meta')
        continue
    for k, v in m.items():
        if k not in FIELDS:
            problems.append(f'{tag}: unknown meta field "{k}"')
        elif not isinstance(v, FIELDS[k]):
            problems.append(f'{tag}: meta.{k} should be a {FIELDS[k].__name__}')
    for k in ('kind', 'does', 'apps', 'events'):
        if k not in m:
            problems.append(f'{tag}: meta.{k} is missing')
    if m.get('kind') not in KINDS:
        problems.append(f'{tag}: meta.kind must be one of {", ".join(KINDS)}')
    if not m.get('apps') or not all(isinstance(a, str) and a for a in m.get('apps', [])):
        problems.append(f'{tag}: meta.apps must name at least one app')
    if '|' in m.get('does', ''):
        problems.append(f'{tag}: meta.does cannot contain | (it breaks the README table)')

index = Path('index.html').read_text()
carded = set(re.findall(r"\{t:'(kernel-[\w-]+)'", index))
for tag in files:
    if tag not in carded:
        problems.append(f'{tag}: no catalogue card in index.html')
for tag in sorted(carded - set(files)):
    problems.append(f'index.html has a card for {tag}, which has no file')

bench = '\n'.join(p.read_text() for p in [Path('patch.html'), *sorted(Path('bench').glob('*.js'))])
for tag, m in sorted(metas.items()):
    if m and m.get('bench', True) and f'<{tag}' not in bench:
        problems.append(f'{tag}: no Patch Bench entry in bench/kernels.js (or set bench: false in its meta)')

ok = {t: m for t, m in metas.items() if m and m.get('kind') in KINDS}
lines = [START, '', f'{len(ok)} kernels, by what you do with them.']
for kind, title in KINDS.items():
    tags = sorted(t for t, m in ok.items() if m['kind'] == kind)
    if not tags:
        continue
    lines += ['', f'### {title}', '', '| Kernel | Does one thing | From | Events |', '|---|---|---|---|']
    for t in tags:
        m = ok[t]
        lines.append(f"| {t} | {m['does']} | {' · '.join(m['apps'])} | {', '.join(m['events']) or 'none'} |")
lines += ['', END]
block = '\n'.join(lines)

text = README.read_text()
if START not in text or END not in text:
    problems.append('components/README.md has no kernels:start / kernels:end markers')
    new = text
else:
    new = text[:text.index(START)] + block + text[text.index(END) + len(END):]

if CHECK:
    if new != text:
        problems.append('components/README.md is out of date: run ./tools/catalogue.sh')
    for p in problems:
        print('✗', p)
    print('Catalogue OK' if not problems else f'{len(problems)} problem(s)')
    sys.exit(1 if problems else 0)

if new != text:
    README.write_text(new)
    print('Wrote components/README.md')
else:
    print('components/README.md already up to date')
for p in problems:
    print('✗', p)
sys.exit(1 if problems else 0)
