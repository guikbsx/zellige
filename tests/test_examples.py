"""The screens `script/examples` loads into the Home Assistant of development."""

import json
from pathlib import Path

from custom_components.zellige import domains, layout
from script.load_examples import AREAS, SCREENS, shared_config


def test_the_example_screens_are_valid() -> None:
    """Every tile is kept, and every device it shows is placed in its room."""
    document = layout.validate(
        json.loads(Path(SCREENS).read_text(encoding="utf-8")), domains.load()
    )

    for screen in document["screens"]:
        shown = {
            tile["entity_id"]
            for page in screen["pages"]
            for tile in page["tiles"]
            if tile["kind"] == "entity"
        }
        assert shown <= set(AREAS[screen["name"]])


def test_the_example_screens_cover_the_domains() -> None:
    """FR-030: every domain shows, but the one the demo makes no device of."""
    table = domains.load()
    document = layout.validate(
        json.loads(Path(SCREENS).read_text(encoding="utf-8")), table
    )
    shown = {
        tile["entity_id"].partition(".")[0]
        for screen in document["screens"]
        for page in screen["pages"]
        for tile in page["tiles"]
        if tile["kind"] == "entity"
    }

    # The demo makes no `image`, and one that comes from the Internet is no example.
    assert set(table) - shown == {"image"}


def test_all_the_copies_share_the_config_of_the_main_one(tmp_path: Path) -> None:
    """A worktree is a copy whose `.git` is a file that leads to the main one."""
    main = tmp_path.resolve() / "main"
    worktree = tmp_path.resolve() / "worktree"
    worktree.mkdir()
    (worktree / ".git").write_text(f"gitdir: {main}/.git/worktrees/worktree\n")

    assert shared_config(worktree) == main / "config"
    assert shared_config(main) == main / "config"
