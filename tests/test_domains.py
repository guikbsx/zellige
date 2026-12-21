"""Test that the domain table says what the product sheet says."""

import json
from pathlib import Path
import re

ROOT = Path(__file__).parent.parent
TABLE = ROOT / "custom_components" / "zellige" / "domains.json"
SHEET = ROOT / "docs" / "produit" / "domaines.md"
SIZES = ("small", "medium", "large")
TEMPLATES = {
    "light",
    "switch",
    "cover",
    "climate",
    "media",
    "action",
    "lock",
    "selector",
    "value",
    "time",
    "robot",
    "image",
    "alarm",
    "list",
}


def _sizes_in_the_sheet() -> dict[str, set[str]]:
    """Read the tables of the 33 domains: a dash means the size does not exist."""
    section = SHEET.read_text(encoding="utf-8")
    start = section.index("## Domaines avec cellule")
    end = section.index("## Domaines sans cellule")
    found: dict[str, set[str]] = {}
    for line in section[start:end].splitlines():
        if not line.startswith("| `"):
            continue
        name, _level, *cells = [cell.strip() for cell in line.strip("|").split("|")]
        sizes = {
            size for size, cell in zip(SIZES, cells[:3], strict=True) if cell != "—"
        }
        # A cover has two rows: shutters, then garages and gates.
        for domain in re.findall(r"`([a-z_]+)`", name):
            found.setdefault(domain, set()).update(sizes)
    return found


def test_table_matches_the_sheet() -> None:
    """The same 33 domains, each with the sizes of its row."""
    table = json.loads(TABLE.read_text(encoding="utf-8"))
    sheet = _sizes_in_the_sheet()

    assert len(sheet) == 33
    assert {domain: set(row["sizes"]) for domain, row in table.items()} == sheet


def test_table_uses_the_fourteen_templates() -> None:
    """Every template of the sheet is used, and no other."""
    table = json.loads(TABLE.read_text(encoding="utf-8"))

    assert {row["template"] for row in table.values()} == TEMPLATES
