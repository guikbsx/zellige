"""How two names are compared: as a person reads them."""

import unicodedata


def fold(text: str) -> str:
    """Return the text without case, accents or the spaces around it.

    "  Étagère " and "etagere" are the same name.
    """
    return "".join(
        char
        for char in unicodedata.normalize("NFKD", text.casefold())
        if not unicodedata.combining(char)
    ).strip()
