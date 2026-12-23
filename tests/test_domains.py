"""Test that the domain table says what the product sheet says."""

import json
from pathlib import Path
import re

ROOT = Path(__file__).parent.parent
TABLE = ROOT / "custom_components" / "zellige" / "domains.json"
SHEET = ROOT / "docs" / "produit" / "domaines.md"
SIZES = ("small", "medium", "large")
# The "Niveau" column of the sheet, as the table says it (rule 7).
FINDS = {"1": "device", "à la main": "hand", "à la main si sans pièce": "area"}
# What a domain proposes without history, by the shape of its template.
PROPOSED = {
    "medium": {
        "light",
        "cover",
        "climate",
        "media",
        "value",
        "selector",
        "time",
        "list",
        "image",
    },
    "small": {"switch", "action", "lock", "robot", "alarm"},
}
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


def _rows_of_the_sheet() -> dict[str, tuple[str, set[str]]]:
    """Read the tables of the 33 domains: how each is found, and its sizes.

    A dash means the size does not exist. The tall shape, a thin gauge, exists
    where the large one does (rule 1).
    """
    section = SHEET.read_text(encoding="utf-8")
    start = section.index("## Domaines avec cellule")
    end = section.index("## Domaines sans cellule")
    found: dict[str, tuple[str, set[str]]] = {}
    for line in section[start:end].splitlines():
        if not line.startswith("| `"):
            continue
        name, level, *cells = [cell.strip() for cell in line.strip("|").split("|")]
        sizes = {
            size for size, cell in zip(SIZES, cells[:3], strict=True) if cell != "—"
        }
        if "large" in sizes:
            sizes.add("tall")
        # A cover has two rows: shutters, then garages and gates.
        for domain in re.findall(r"`([a-z_]+)`", name):
            _, known = found.get(domain, (FINDS[level], set()))
            found[domain] = (FINDS[level], known | sizes)
    return found


def test_table_matches_the_sheet() -> None:
    """The same 33 domains, each with the sizes of its row."""
    table = json.loads(TABLE.read_text(encoding="utf-8"))
    sheet = _rows_of_the_sheet()

    assert len(sheet) == 33
    assert {
        domain: (row["find"], set(row["sizes"])) for domain, row in table.items()
    } == sheet


def test_what_each_domain_proposes() -> None:
    """The size of the shape of each template, always one the domain has."""
    table = json.loads(TABLE.read_text(encoding="utf-8"))

    assert len(table) == 33
    for domain, row in table.items():
        assert row["proposed"] in row["sizes"], domain
        assert row["template"] in PROPOSED[row["proposed"]], domain


def test_table_uses_the_fourteen_templates() -> None:
    """Every template of the sheet is used, and no other."""
    table = json.loads(TABLE.read_text(encoding="utf-8"))

    assert {row["template"] for row in table.values()} == TEMPLATES
