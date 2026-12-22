"""The domains the wall draws a tile for, with their template and sizes.

The table is a data file so that the interface reads the very same one. It also
says how the editor finds each domain (`find`) and which size it proposes
without any history (`proposed`).
"""

from pathlib import Path
from typing import TypedDict

from homeassistant.util.json import load_json_object

TABLE = Path(__file__).parent / "domains.json"


class Domain(TypedDict):
    """One row of the table."""

    template: str
    # "device": proposed with the main entity of a device; "hand": added by hand;
    # "area": proposed when it has a room (scenes, scripts).
    find: str
    sizes: list[str]
    proposed: str


type Domains = dict[str, Domain]


def load() -> Domains:
    """Read the table. Blocking: run in the executor."""
    return load_json_object(TABLE)  # type: ignore[return-value]
