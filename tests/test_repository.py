"""Test what the repository promises to Home Assistant and its Marketplace."""

import json
from pathlib import Path
import re
import tomllib

import pytest

ROOT = Path(__file__).parent.parent
INTEGRATION = ROOT / "custom_components" / "zellige"


def read(path: str) -> str:
    """Return the text of a file of the repository."""
    return (ROOT / path).read_text(encoding="utf-8")


def keys(node: dict, prefix: str = "") -> set[str]:
    """Return every translation key of a file, nested ones included."""
    found = set()
    for key, value in node.items():
        if isinstance(value, dict):
            found |= keys(value, f"{prefix}{key}.")
        else:
            found.add(f"{prefix}{key}")
    return found


def test_hacs_manifest() -> None:
    """The Marketplace installs the release archive."""
    assert json.loads(read("hacs.json")) == {
        "name": "Zellige Dashboard",
        "homeassistant": "2026.12.3",
        "zip_release": True,
        "filename": "zellige.zip",
    }


def test_the_release_workflow_attaches_the_archive_hacs_installs() -> None:
    """The file the release workflow uploads is the one named in hacs.json."""
    filename = json.loads(read("hacs.json"))["filename"]
    release = read(".github/workflows/release.yml")

    assert f"path: {filename}\n" in release
    assert f'gh release upload "$RELEASE_TAG" {filename} ' in release


def test_one_minimum_version() -> None:
    """Every place names the same minimum Home Assistant version."""
    minimum = json.loads(read("hacs.json"))["homeassistant"]
    group = tomllib.loads(read("pyproject.toml"))["dependency-groups"]["dev"]

    assert f"homeassistant=={minimum}" in group
    named = re.findall(r"Home Assistant (\d{4}\.\d+\.\d+)", read("README.md"))
    assert named == [minimum]


@pytest.mark.parametrize(
    ("surface", "entry_name"),
    [("wall", "WALL_ENTRY"), ("panel", "PANEL_ENTRY"), ("card", "CARD_ENTRY")],
)
def test_the_font_files_are_found_where_the_surface_is_served(
    surface: str, entry_name: str
) -> None:
    """A built surface asks for its fonts where the integration serves its folder."""
    config = read(f"frontend/{surface}/vite.config.ts")
    constants = read("custom_components/zellige/const.py")
    static = re.search(r'STATIC_URL: Final = f"/api/\{DOMAIN\}(/[a-z]+)"', constants)
    entry = re.search(rf'{entry_name}: Final = "([a-z]+)/', constants)
    base = re.search(r"base: '([^']+)'", config)

    assert static
    assert entry
    assert base
    assert base.group(1) == f"/api/zellige{static.group(1)}/{entry.group(1)}/"


def test_translations_have_the_same_keys() -> None:
    """No language misses a text, or keeps one that is gone."""
    translations = "custom_components/zellige/translations"
    english, french = (
        keys(json.loads(read(f"{translations}/{language}.json")))
        for language in ("en", "fr")
    )

    assert english == french


@pytest.mark.parametrize("theme", ["", "dark_"])
@pytest.mark.parametrize(
    ("name", "side"),
    [("icon", 256), ("icon@2x", 512), ("logo", 128), ("logo@2x", 256)],
)
def test_brand_images(theme: str, name: str, side: int) -> None:
    """Each brand image is a transparent PNG of the expected size."""
    header = (INTEGRATION / "brand" / f"{theme}{name}.png").read_bytes()[:26]
    width = int.from_bytes(header[16:20])
    height = int.from_bytes(header[20:24])

    assert header[:8] == b"\x89PNG\r\n\x1a\n"
    assert header[25] == 6, "the image needs an alpha channel"
    assert min(width, height) == side
    if name.startswith("icon"):
        assert width == height
