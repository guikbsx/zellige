"""How two names are compared: as a person reads them."""

from collections.abc import Collection
from typing import Final
import unicodedata

# The longest name of a screen.
MAX_NAME: Final = 100


def fold(text: str) -> str:
    """Return the text without case, accents or the spaces around it.

    "  Étagère " and "etagere" are the same name.
    """
    return "".join(
        char
        for char in unicodedata.normalize("NFKD", text.casefold())
        if not unicodedata.combining(char)
    ).strip()


def free_name(base: str, taken: Collection[str]) -> str:
    """Return the name, with a number once it is taken; `taken` as `fold` writes it."""
    name, number = base[:MAX_NAME], 1
    while fold(name) in taken:
        number += 1
        suffix = f" {number}"
        name = base[: MAX_NAME - len(suffix)] + suffix
    return name
