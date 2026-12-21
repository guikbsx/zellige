"""Fixtures: a fake built interface and a ready-to-add entry."""

from collections.abc import Generator
from pathlib import Path
from unittest.mock import patch

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.zellige.const import DOMAIN, PANEL_ENTRY

# Tests never depend on a real build of the interface.
ENTRY_SCRIPT = b"// fake panel\n"


@pytest.fixture
def static_dir(tmp_path: Path) -> Generator[Path]:
    """Point the integration at a fake interface in a temporary folder."""
    directory = tmp_path / "static"
    entry = directory / PANEL_ENTRY
    entry.parent.mkdir(parents=True)
    entry.write_bytes(ENTRY_SCRIPT)
    with patch("custom_components.zellige.static_files.STATIC_DIR", directory):
        yield directory


@pytest.fixture
def config_entry() -> MockConfigEntry:
    """Return the only entry Zellige can have, not yet added."""
    return MockConfigEntry(domain=DOMAIN, title="Zellige")
