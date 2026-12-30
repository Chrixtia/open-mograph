"""Exercise the release ZIP in isolation, including every linked skill."""

from hashlib import sha256
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

root = Path(__file__).resolve().parents[2]
archive = root / "dist/open-mograph.zip"
digest = archive.with_suffix(".zip.sha256").read_text().strip()
if digest != f"{sha256(archive.read_bytes()).hexdigest()}  {archive.name}":
    raise ValueError("Release digest does not match the ZIP")

with TemporaryDirectory() as temp, ZipFile(archive) as bundle:
    files = bundle.namelist()
    expected = {p.relative_to(root / "skills").as_posix() for p in (root / "skills").glob("*/SKILL.md")}
    if {f for f in files if f.endswith("SKILL.md")} != expected or len(set(files)) != len(files):
        raise ValueError("Missing, duplicate or unexpected skills in ZIP")
    package = Path(temp) / "package"
    bundle.extractall(package)
    for name in expected:
        skill = package / name
        if skill.read_bytes() != (root / "skills" / name).read_bytes():
            raise ValueError(f"Stale skill in ZIP: {name}")
        for link in re.findall(r"\]\(([^)#]+)(?:#[^)]*)?\)", skill.read_text()):
            if link.startswith(("https://", "http://")):
                continue
            target = (skill.parent / link).resolve()
            if not target.is_relative_to(package) or not target.is_file():
                raise ValueError(f"Unresolved link in {name}: {link}")
    cli = package / "reference/scripts/open-mograph.mjs"
    subprocess.run(["node", cli, "init", "sample", "--template", "blank"], cwd=temp, check=True)
    for file in ["storyboard.json", "src/kit/math.ts", "src/MainComp.tsx"]:
        if not (Path(temp) / "sample" / file).is_file():
            raise ValueError(f"Missing scaffold file: {file}")
    print(f"Verified {len(expected)} skills and the portable CLI")
