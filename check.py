#!/usr/bin/env python3
"""Job check for om-code: pass only if the tests pass and the session committed.

Exit 0 means delivered. Any other exit code means the run failed.
"""

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def main():
    started = os.environ.get("JOB_STARTED_AT")
    if not started:
        print("JOB_STARTED_AT is not set; run this through the job runner")
        return 2

    tests = subprocess.run(["go", "test", "./..."], cwd=ROOT, capture_output=True, text=True)
    if tests.returncode != 0:
        print("go test failed:")
        print(tests.stdout + tests.stderr)
        return 1

    node_tests = sorted(str(path) for path in (ROOT / "lib").glob("*.test.mjs"))
    if not node_tests:
        print("no Node tests found in lib/")
        return 1
    tests = subprocess.run(["node", "--test", *node_tests], cwd=ROOT, capture_output=True, text=True)
    if tests.returncode != 0:
        print("node tests failed:")
        print(tests.stdout + tests.stderr)
        return 1

    commits = git("log", "--all", f"--since={started}", "--format=%h %s")
    if commits.returncode != 0:
        print("git log failed:", commits.stderr)
        return 1
    if not commits.stdout.strip():
        print(f"no commit since {started}; the session did not deliver a change")
        return 1

    print("tests pass; new commits:")
    print(commits.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main())
