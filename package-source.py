"""Build a private source download without secrets or large model weights."""
import json, zipfile
from pathlib import Path
root = Path(__file__).resolve().parent
dist = root / 'dist'
out = dist / 'Cutroom-source.zip'
manifest = json.loads((dist/'dub/packs.js').read_text().split('=',1)[1])
ignore = {dist / 'dub/packs' / file for name, chunks in manifest.items() if name.endswith('.onnx') for file, size in chunks}
ignore.update([out, dist/'ml/matte.onnx'])
sources = [root / path for path in ('README.md','LICENSE','browser-test.py','start.mjs','build-english.py','.gitignore','demo.json','agent.mjs','reliability-test.mjs','package.json','build-speech.mjs','restore.mjs','logic-test.cjs','package-source.py','make.cjs')]
allowed = {'.js','.mjs','.html','.css','.webmanifest','.svg','.jpg','.png','.webp','.mp3','.mp4','.bin','.onnx','.wasm','.json','.txt'}
for file in sorted(dist.rglob('*')):
    if file.is_file() and not file.is_symlink() and file not in ignore and file.suffix in allowed and not any(p.startswith('.') for p in file.relative_to(dist).parts):
        sources.append(file)
with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=5) as archive:
    for file in sources:
        archive.write(file, 'Cutroom/'+str(file.relative_to(root)))
print(out.name, out.stat().st_size)
