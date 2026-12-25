"""Build the Orbit inputs for a desktop After Effects qualification run."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
REFERENCES = ROOT / "skills/open-mograph/references"
NATIVE = ROOT / "skills/open-mograph/scripts/aep-native.py"
CLI = ROOT / "packages/cli/dist/cli.js"


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True).strip()


def prepare(output):
    if not CLI.is_file():
        raise ValueError("Run npm ci and npm run build before preparing Orbit")
    revision = run("git", "rev-parse", "HEAD")
    working_tree_modified = bool(run("git", "status", "--porcelain"))
    output.mkdir()
    with tempfile.TemporaryDirectory(prefix="prepare-", dir=output) as temp:
        staged = Path(temp)
        fixture = staged / "Orbit.json"
        shutil.copyfile(REFERENCES / "ae-demo.json", fixture)
        for platform in ("windows", "macos"):
            native = (sys.executable, str(NATIVE), "--platform", platform)
            project = staged / f"Orbit-{platform}.aep"
            reopened = staged / "roundtrip.aep"
            run(*native, "create", str(fixture), str(project))
            run(*native, "roundtrip", str(project), str(reopened))
            if digest(project) != digest(reopened):
                raise ValueError(f"{platform} native AEP round trip changed the bytes")
            reopened.unlink()
        run("node", str(CLI), "export-ae", str(fixture), "--out", str(staged / "Orbit.jsx"))
        run("node", str(CLI), "import-ae", "--out", str(staged / "Inspect.jsx"))

        files = sorted(staged.iterdir())
        manifest = {
            "schemaVersion": 1,
            "revision": revision,
            "workingTreeModified": working_tree_modified,
            "fixtureSha256": digest(fixture),
            "artifacts": {file.name: digest(file) for file in files},
        }
        for file in files:
            file.rename(output / file.name)
        with (output / "manifest.json").open("x", encoding="utf-8") as stream:
            json.dump(manifest, stream, indent=2)
            stream.write("\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New bundle directory")
    args = parser.parse_args()
    try:
        prepare(args.output.resolve())
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"Orbit preparation failed: {exc}\n")
    print(f"Prepared {args.output / 'manifest.json'}")


if __name__ == "__main__":
    main()
