"""Package an independent Windows x64 study build using a pinned Electron ZIP."""

from hashlib import sha256
from pathlib import Path
from json import loads
from os import environ
from urllib.request import urlretrieve
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
pkg = loads((root / "package.json").read_text(encoding="utf8"))
version = pkg["devDependencies"]["electron"]
archive = f"electron-v{version}-win32-x64.zip"
checksums = loads((root / "node_modules/electron/checksums.json").read_text())
runtime = Path(environ.get("STUDIO_RUNTIME", root / "dist" / archive))
if not runtime.exists():
    urlretrieve(
        f"https://github.com/electron/electron/releases/download/v{version}/{archive}", runtime
    )
if sha256(runtime.read_bytes()).hexdigest() != checksums[archive]:
    raise ValueError("Неверная контрольная сумма Electron")
target = root / "dist" / f"ShirmaStudio-{pkg['version']}-win-x64.zip"
with ZipFile(runtime) as src, ZipFile(target, "w", ZIP_DEFLATED, compresslevel=5) as out:
    for entry in src.infolist():
        if entry.filename == "resources/default_app.asar" or entry.is_dir():
            continue
        name = "Shirma Studio.exe" if entry.filename == "electron.exe" else entry.filename
        out.writestr(name, src.read(entry))
    for name in ("index.html", "main.cjs", "preload.cjs", "LICENSE", "package.json"):
        out.write(root / "dist" / "studio" / name, "resources/app/" + name)
with ZipFile(target) as result:
    if (
        result.testzip()
        or result.read("resources/app/index.html") != (root / "dist/studio/index.html").read_bytes()
    ):
        raise ValueError("Ошибка упаковки")
print(target, sha256(target.read_bytes()).hexdigest())
