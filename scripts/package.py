from pathlib import Path
import json
import os
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
os.chdir(root)
out = root / 'output'
out.mkdir(exist_ok=True)
manifest = json.loads(Path('dist/plugin.json').read_text())
assert manifest == json.loads(Path('public/plugin.json').read_text()) == json.loads(Path('plugin.json').read_text())
assert manifest['version'] == json.loads(Path('package.json').read_text())['version']
stem = '轻记日历-v' + manifest['version']
def pack(name, files, base, required):
    path = out / (stem + '-' + name + '.zip')
    with ZipFile(path, 'w', ZIP_DEFLATED, compresslevel=9) as z:
        for f in sorted(files):
            if f.is_file() and not f.is_symlink() and not f.name.startswith('.') and '__pycache__' not in f.parts:
                z.write(f, f.relative_to(base))
    with ZipFile(path) as z:
        assert z.testzip() is None and set(required).issubset(z.namelist())
        print(path.name, len(z.namelist()), path.stat().st_size)
pack('安装包', Path('dist').rglob('*'), Path('dist'),
     ['index.js','index.css','plugin.json','README.md','i18n/zh_CN.json','icon.png','LICENSE','preview.png','THIRD-PARTY.txt'])
files = [Path(f) for f in ['LICENSE','README.md','DEVELOPMENT.md','CHANGELOG.md','plugin.json','icon.png','preview.png','THIRD-PARTY.txt','package.json','pnpm-lock.yaml','vite.config.ts','components.d.ts','auto-imports.d.ts']]
files += list(Path('.').glob('tsconfig*.json'))
for directory in ['src','public','tests','scripts']:
    files += list(Path(directory).rglob('*'))
pack('源码', files, Path('.'), ['src/index.ts','src/journal.md','public/plugin.json','scripts/package.py','tests/journal.test.mjs','tests/review.test.mjs','src/review.ts','src/components/ReviewDesk.vue'])
