"""Run the local AE checks used by Linux CI. No Adobe installation required."""

from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]


def run(*command):
    print("+", *command, flush=True)
    subprocess.run(command, cwd=ROOT, check=True)


def main():
    for directory, pattern in [
        ("skills/open-mograph/scripts", "test_aep*.py"),
        ("research/mograph", "test_ae_orbit_verify.py"),
        ("research/mograph/ae-interchange", "test*.py"),
    ]:
        run(sys.executable, "-m", "unittest", "discover", "-s", directory, "-p", pattern, "-v")
    run("node", "--test", "research/mograph/ae-timeline/verify.test.mjs",
        "research/mograph/ae-coverage.test.mjs")
    with TemporaryDirectory() as temp:
        run(sys.executable, "research/mograph/ae-orbit-prepare.py", str(Path(temp) / "orbit"))


if __name__ == "__main__":
    main()
