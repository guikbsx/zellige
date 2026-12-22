"""Writing the screens: one object at a time, against the revision that was read.

An object is a screen, the shared "Home" page or the settings. Each carries a `rev`
that only the server moves (specs/003-editor/research.md, R7). A write names the
`rev` it was made from; if the object has moved since, nothing is written. All the
functions work on a document and return the next one: they never change what they
are given, and the caller stores the result in one piece (FR-004).
"""

from collections.abc import Mapping
from copy import deepcopy
from dataclasses import dataclass
import re
from typing import Any, Final, cast
import unicodedata

import probatio

from . import layout
from .domains import Domains
from .layout import DEFAULT_FORMAT, HOME_OBJECT, Layout, Screen, Tile

MAX_ID_LENGTH: Final = 64
_LIGATURES = str.maketrans({"œ": "oe", "æ": "ae"})


class EditError(Exception):
    """A write that is refused. Its code is stable: the editor tests it (A-24)."""

    code: str

    def __init__(self, message: str) -> None:
        """Say where it broke: the editor writes the sentence, not the server."""
        super().__init__(message)
        self.message = message


class ConflictError(EditError):
    """The object is not at the revision the write was made from."""

    code = "conflict"


class NameTakenError(EditError):
    """Another screen has this name."""

    code = "name_taken"


class InvalidScreenError(EditError):
    """The screen breaks a rule of the document or of a write."""

    code = "invalid_screen"


class InvalidHomeError(EditError):
    """The shared "Home" page breaks a rule of the document."""

    code = "invalid_home"


class InvalidSettingsError(EditError):
    """The settings break a rule of the document."""

    code = "invalid_settings"


class NotFoundError(EditError):
    """No screen has this id."""

    code = "not_found"


@dataclass(frozen=True)
class Edit:
    """What an accepted write gives: the next document, and what to answer."""

    layout: Layout
    result: dict[str, Any] | None
    # The objects whose part of the file is written anew: see `Screens.async_save`.
    rewritten: frozenset[str]


def create(current: Layout, screen: dict[str, Any], domains: Domains) -> Edit:
    """Add a screen, to which the server gives its id and its first revision."""
    for key in ("id", "rev"):
        if key in screen:
            msg = f"{key} is given by the server at 'screen.{key}'"
            raise InvalidScreenError(msg)
    name = screen.get("name")
    taken = {other["id"] for other in current["screens"]}
    screen_id = make_id(name if isinstance(name, str) else "", taken)
    candidate = _copy(current)
    candidate["screens"].append({**screen, "id": screen_id, "rev": 1})
    document = _validated(candidate, domains, InvalidScreenError)
    _check_screen(document["screens"][-1], document["screens"][:-1])
    return Edit(document, {"id": screen_id, "rev": 1}, frozenset({screen_id}))


def save(
    current: Layout, base_rev: int, screen: dict[str, Any], domains: Domains
) -> Edit:
    """Replace a screen, and raise its revision by one."""
    screen_id = screen.get("id")
    if not isinstance(screen_id, str):
        msg = "the screen has no id at 'screen.id'"
        raise InvalidScreenError(msg)
    index, existing = _find(current, screen_id)
    _check_base(existing["rev"], base_rev)
    candidate = _copy(current)
    # The revision the editor sends is not believed: the server counts. What it does
    # not send of what 0.1.0 knows nothing about is kept.
    candidate["screens"][index] = {
        **_unsaid(existing),
        **screen,
        "rev": existing["rev"],
    }
    document = _validated(candidate, domains, InvalidScreenError)
    others = document["screens"][:index] + document["screens"][index + 1 :]
    _check_screen(document["screens"][index], others)
    document["screens"][index]["rev"] = existing["rev"] + 1
    return Edit(document, {"rev": existing["rev"] + 1}, frozenset({screen_id}))


def delete(current: Layout, screen_id: str, base_rev: int) -> Edit:
    """Remove a screen, and the tiles that showed it, in the same write (FR-022).

    The tiles go from every page that has them: the shared "Home" page, the own
    "Home" page of a screen, and the pages themselves. Their places stay empty.
    """
    index, existing = _find(current, screen_id)
    _check_base(existing["rev"], base_rev)
    document: Layout = deepcopy(current)
    del document["screens"][index]
    rewritten = {screen_id}
    home = document["home"]
    # The shared page of every format: each is cleaned, none is skipped.
    shared = [
        _forget(page["tiles"], screen_id)
        for page in (home, *home.get("formats", {}).values())
    ]
    if any(shared):
        home["rev"] += 1
        rewritten.add(HOME_OBJECT)
    for screen in document["screens"]:
        # Every page is cleaned: none is skipped because an earlier one had a tile.
        cleaned = [_forget(page["tiles"], screen_id) for page in _pages(screen)]
        if any(cleaned):
            screen["rev"] += 1
            rewritten.add(screen["id"])
    return Edit(document, None, frozenset(rewritten))


def save_home(
    current: Layout,
    base_rev: int,
    home: dict[str, Any],
    domains: Domains,
    form: str = DEFAULT_FORMAT,
) -> Edit:
    """Replace the shared "Home" page of one format, and keep those of the others.

    The weather and the revision are of the page as a whole. What the client sends
    back of the other formats is not believed: only the one it names is written.
    """
    _check_base(current["home"]["rev"], base_rev)
    candidate = _copy(current)
    stored = candidate["home"]
    sent = {key: value for key, value in home.items() if key != "formats"}
    if form == DEFAULT_FORMAT:
        candidate["home"] = {**sent, "rev": stored["rev"]}
        if "formats" in stored:
            candidate["home"]["formats"] = stored["formats"]
    else:
        # What is not the weather is the page of the format, and is checked as one.
        sent.pop("rev", None)
        stored["weather"] = sent.pop("weather", stored["weather"])
        stored.setdefault("formats", {})[form] = sent
    document = _validated(candidate, domains, InvalidHomeError)
    document["home"]["rev"] = current["home"]["rev"] + 1
    return Edit(document, {"rev": document["home"]["rev"]}, frozenset({HOME_OBJECT}))


def save_settings(
    current: Layout, base_rev: int, settings: dict[str, Any], domains: Domains
) -> Edit:
    """Replace the settings of the installation."""
    _check_base(current["settings"]["rev"], base_rev)
    candidate = _copy(current)
    candidate["settings"] = {**settings, "rev": current["settings"]["rev"]}
    document = _validated(candidate, domains, InvalidSettingsError)
    document["settings"]["rev"] = current["settings"]["rev"] + 1
    return Edit(document, {"rev": document["settings"]["rev"]}, frozenset())


def keep_revisions(current: Layout, document: Layout) -> Layout:
    """Give a whole document its revisions, for the commands made for tools.

    What has not changed keeps its revision, what has changed gets one more, what
    is new starts at one, whatever the document says: only the server counts.
    """
    before = {screen["id"]: screen for screen in current["screens"]}
    for screen in document["screens"]:
        screen["rev"] = _next_revision(before.get(screen["id"]), screen)
    document["home"]["rev"] = _next_revision(current["home"], document["home"])
    document["settings"]["rev"] = _next_revision(
        current["settings"], document["settings"]
    )
    return document


def keep_unsaid(current: Layout, document: dict[str, Any]) -> dict[str, Any]:
    """Give a whole document what it does not say of 1.3: 0.1.0 knows none of it.

    A screen keeps its format and its colour, and the "Home" page those of the other
    formats, without the tiles that show a screen the document has no more.
    """
    result = dict(document)
    screens = result.get("screens")
    if not isinstance(screens, list):
        return result
    known = {screen["id"]: _unsaid(screen) for screen in current["screens"]}
    sent: set[str] = set()
    result["screens"] = []
    for screen in screens:
        if isinstance(screen, dict) and isinstance(screen.get("id"), str):
            sent.add(screen["id"])
            screen = {**known.get(screen["id"], {}), **screen}  # noqa: PLW2901
        result["screens"].append(screen)
    home = result.get("home", {})
    formats = current["home"].get("formats")
    if formats and isinstance(home, dict) and "formats" not in home:
        result["home"] = {
            **home,
            "formats": {
                name: {
                    "tiles": [
                        tile
                        for tile in page["tiles"]
                        if tile["kind"] != "screen" or tile["screen_id"] in sent
                    ]
                }
                for name, page in formats.items()
            },
        }
    return result


def _unsaid(screen: Screen) -> dict[str, Any]:
    """Return what a screen keeps when a write does not say it."""
    return {"format": screen["format"], "color": screen["color"]}


def make_id(name: str, taken: set[str]) -> str:
    """Draw the id of a new screen from its name: `[a-z0-9_]`, 64 at most, unique."""
    text = _plain(name).translate(_LIGATURES)
    base = re.sub(r"[^a-z0-9]+", "_", text).strip("_")[:MAX_ID_LENGTH] or "screen"
    screen_id, number = base, 2
    while screen_id in taken:
        suffix = f"_{number}"
        screen_id = base[: MAX_ID_LENGTH - len(suffix)] + suffix
        number += 1
    return screen_id


def _plain(name: str) -> str:
    """Return the name without its case, its accents and the spaces around it."""
    decomposed = unicodedata.normalize("NFKD", name.strip().casefold())
    return "".join(letter for letter in decomposed if not unicodedata.combining(letter))


def _copy(current: Layout) -> dict[str, Any]:
    """Return a copy to change: a write must leave the document it comes from whole."""
    return cast("dict[str, Any]", deepcopy(current))


def _validated(candidate: object, domains: Domains, refusal: type[EditError]) -> Layout:
    """Check the whole document as it will be, so a rule never breaks elsewhere."""
    try:
        return layout.validate(candidate, domains)
    except probatio.Invalid as err:
        raise refusal(str(err)) from err


def _check_base(rev: int, base_rev: int) -> None:
    if rev != base_rev:
        msg = f"the object is at revision {rev}, not {base_rev}"
        raise ConflictError(msg)


def _find(current: Layout, screen_id: str) -> tuple[int, Screen]:
    for index, screen in enumerate(current["screens"]):
        if screen["id"] == screen_id:
            return index, screen
    msg = "no screen has this id"
    raise NotFoundError(msg)


def _check_screen(screen: Screen, others: list[Screen]) -> None:
    """Apply the rules a write adds to what reading checks (data-model.md)."""
    name = _plain(screen["name"])
    if not name:
        msg = "the name is blank at 'screen.name'"
        raise InvalidScreenError(msg)
    seen: set[str] = set()
    for number, page in enumerate(screen["pages"]):
        for tile in page["tiles"]:
            entity_id = tile.get("entity_id")
            if entity_id is None:
                continue
            if entity_id in seen:
                msg = f"{entity_id} is on the screen twice at 'screen.pages[{number}]'"
                raise InvalidScreenError(msg)
            seen.add(entity_id)
    if any(_plain(other["name"]) == name for other in others):
        msg = "another screen has this name"
        raise NameTakenError(msg)


def _pages(screen: Screen) -> list[Any]:
    """Return the pages of a screen, its own "Home" page included."""
    return [*screen["pages"], *([screen["home"]] if screen["home"] else [])]


def _forget(tiles: list[Tile], screen_id: str) -> bool:
    """Take the tiles that show a screen off a page, and say whether there were any."""
    kept = [
        tile
        for tile in tiles
        if not (tile["kind"] == "screen" and tile["screen_id"] == screen_id)
    ]
    changed = len(kept) != len(tiles)
    tiles[:] = kept
    return changed


def _next_revision(before: Mapping[str, Any] | None, after: Mapping[str, Any]) -> int:
    if before is None:
        return 1
    same = {k: v for k, v in before.items() if k != "rev"} == {
        k: v for k, v in after.items() if k != "rev"
    }
    return before["rev"] if same else before["rev"] + 1
