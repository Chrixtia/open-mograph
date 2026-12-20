"""Optional offline replay of the six historical template outputs from local Git history."""

import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile


def check_before():
    here = Path(__file__).resolve().parent
    baseline = json.loads((here / "before.json").read_text(encoding="utf-8"))
    rev = baseline["commit"]
    # Only the pinned JavaScript entrypoint is needed for these storyboard fields.
    packed = subprocess.check_output(["git", "show", f"{rev}:dist/open-mograph.skill"], cwd=here)
    with zipfile.ZipFile(io.BytesIO(packed)) as bundle:
        script = bundle.read("open-mograph/scripts/open-mograph.mjs")
    if hashlib.sha256(script).hexdigest() != baseline["cliSha256"]:
        raise ValueError("Historical CLI checksum differs from before.json")

    with tempfile.TemporaryDirectory(prefix="motion-baseline-") as tmp:
        cli = Path(tmp) / "open-mograph.mjs"
        cli.write_bytes(script)
        for name, expected in baseline["templates"].items():
            result = subprocess.run(
                ["node", str(cli), "init", "example-" + name, "--template", name],
                cwd=tmp, capture_output=True, text=True, check=False,
            )
            if result.returncode:
                raise RuntimeError(f"{name} failed\n{result.stdout}\n{result.stderr}")
            path = Path(tmp) / ("example-" + name) / "storyboard.json"
            board = json.loads(path.read_text(encoding="utf-8"))
            actual = {k: board[k] for k in ("styleId", "width", "height", "fps", "durationInFrames")}
            if actual != expected:
                raise ValueError(f"{name} differs from before.json\n{actual}")
            print(name, "matches", rev[:7])


if __name__ == "__main__":
    check_before()
