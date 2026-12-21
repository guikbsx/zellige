#!/usr/bin/env python3
"""Report what changed in the Home Assistant sources since Zellige's rules were checked.

Reads `docs/home-assistant/sources.json`. For each source it fetches the pinned
commit and the head of the branch (two shallow fetches without file contents)
and lists the files that changed in between:

- files a rule cites, which is where a rule may have become wrong;
- new posts on the developers blog, which is where new rules come from;
- the other files under the watched paths.

It changes nothing in this repository. Updating the rules and the pins is a
reviewed edit: see `.claude/skills/veille-home-assistant/SKILL.md`.

Needs git and network access to github.com. Standard library only.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCES = ROOT / "docs" / "home-assistant" / "sources.json"


def git(directory: Path, *args: str) -> str:
    """Run git in `directory` and return what it printed."""
    result = subprocess.run(
        ["git", "-C", str(directory), *args],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode:
        sys.exit(f"git {' '.join(args)} failed: {result.stderr.strip()}")
    return result.stdout


def fetch(directory: Path, repository: str, ref: str) -> str:
    """Fetch one commit, without file contents, and return its hash."""
    git(
        directory,
        "fetch",
        "--quiet",
        "--depth=1",
        "--filter=blob:none",
        f"https://github.com/{repository}.git",
        ref,
    )
    return git(directory, "rev-parse", "FETCH_HEAD").strip()


def changed_files(
    directory: Path, old: str, new: str, paths: list[str]
) -> list[tuple[str, str]]:
    """Return (status, path) for each file that differs between two commits."""
    # Without rename detection, which would need the file contents.
    args = ["diff", "--no-renames", "--name-status", old, new]
    if "." not in paths:
        args += ["--", *paths]
    lines = git(directory, *args).splitlines()
    return [(status, path) for status, path in (line.split("\t", 1) for line in lines)]


def report(source: dict, workdir: Path, *, show_all: bool) -> bool:
    """Print what changed in one source. Return whether anything did."""
    repository = source["repository"]
    directory = workdir / source["id"]
    directory.mkdir(parents=True, exist_ok=True)
    git(directory, "init", "--quiet")

    pinned = fetch(directory, repository, source["commit"])
    head = fetch(directory, repository, source["branch"])
    head_date = git(directory, "show", "--no-patch", "--format=%cs", head).strip()

    print(f"\n## {source['id']}: {repository}")
    if head == pinned:
        print(f"No change: still at {pinned[:7]} ({source['commit_date']}).")
        return False

    print(
        f"Checked at {pinned[:7]} ({source['commit_date']}), "
        f"now at {head[:7]} ({head_date})."
    )
    print(f"https://github.com/{repository}/compare/{pinned}...{head}")

    cited = set(source["cited_files"])
    paths = sorted(set(source["watched_paths"]) | cited)
    changes = changed_files(directory, pinned, head, paths)

    rule_sources = [(s, p) for s, p in changes if p in cited]
    new_posts = [(s, p) for s, p in changes if s == "A" and p.startswith("blog/")]
    listed = set(rule_sources) | set(new_posts)
    others = [change for change in changes if change not in listed]

    for title, group, always in (
        ("Cited by a rule, and changed", rule_sources, True),
        ("New posts on the developers blog", new_posts, True),
        ("Other watched files that changed", others, show_all),
    ):
        print(f"\n{title}: {len(group)}")
        if always:
            for status, path in group:
                print(f"  {status}  {path}")
    if others and not show_all:
        print("  (list them with --all)")
    return bool(changes)


def main() -> None:
    """Report on every source."""
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n", 1)[0])
    parser.add_argument(
        "--sources",
        type=Path,
        default=DEFAULT_SOURCES,
        help="the file that lists the sources and their pinned commits",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="also list the watched files no rule cites",
    )
    args = parser.parse_args()

    data = json.loads(args.sources.read_text())
    print(f"# Home Assistant sources, last checked on {data['checked_on']}")

    with tempfile.TemporaryDirectory(prefix="zellige-watch-") as workdir:
        changed = [
            source["id"]
            for source in data["sources"]
            if report(source, Path(workdir), show_all=args.all)
        ]

    print()
    if changed:
        print(f"Changed: {', '.join(changed)}.")
    else:
        print("Nothing changed in any source.")


if __name__ == "__main__":
    main()
