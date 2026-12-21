"""The Material Design icons of Home Assistant, read from its installed frontend.

Undocumented: this layout comes from the `hass_frontend` package that Home
Assistant ships, not from any official page, and it may change with a release.
`static/mdi/` holds an index, `iconMetadata.json`, and chunk files named after a
content hash. The index lists the chunks in order, each with the first icon name
it holds (`start`, absent for the first one). An icon lives in the last chunk
whose `start` is not after its name, as the frontend itself resolves it. A chunk
is a JSON object from icon name to SVG path data.

Callers must cope with a missing icon and with a missing package: both give no
path, never an error.
"""

from collections.abc import Iterable
import json
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant

PREFIX = "mdi:"

type _Parts = tuple[tuple[str, str], ...]

# Read once per process, keyed by folder; a failed read is never kept.
_parts: dict[Path, _Parts] = {}
_chunks: dict[Path, dict[str, Any]] = {}


async def async_read_icons(hass: HomeAssistant, names: Iterable[str]) -> dict[str, str]:
    """Return the path data of the icons found, keyed by the name as asked (A-31)."""
    return await hass.async_add_executor_job(read_icons, tuple(names))


def read_icons(names: Iterable[str]) -> dict[str, str]:
    """Return the path data of the icons found, keyed by the name as asked.

    Blocking: reads files. Names are bare (`lightbulb`) or prefixed (`mdi:lightbulb`).
    """
    folder = _folder()
    if folder is None:
        return {}
    parts = _read_parts(folder)
    found: dict[str, str] = {}
    for asked in names:
        name = asked.removeprefix(PREFIX)
        file = _chunk_of(parts, name)
        chunk = _read_chunk(folder, file) if file else None
        path = chunk.get(name) if chunk else None
        if isinstance(path, str):
            found[asked] = path
    return found


def _folder() -> Path | None:
    try:
        # Kept here: the import reads files, and the package may be absent.
        import hass_frontend  # noqa: PLC0415
    except ImportError:
        return None
    return hass_frontend.where() / "static" / "mdi"


def _read(path: Path) -> object:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except OSError, ValueError:
        return None


def _read_parts(folder: Path) -> _Parts:
    if (cached := _parts.get(folder)) is not None:
        return cached
    document = _read(folder / "iconMetadata.json")
    raw = document.get("parts") if isinstance(document, dict) else None
    parts: list[tuple[str, str]] = []
    for part in raw if isinstance(raw, list) else ():
        if not isinstance(part, dict):
            return ()
        start, file = part.get("start", ""), part.get("file")
        # A file name is a hash: nothing in it can leave the folder.
        if not (isinstance(start, str) and isinstance(file, str) and file.isalnum()):
            return ()
        parts.append((start, file))
    if parts:
        _parts[folder] = tuple(parts)
    return tuple(parts)


def _chunk_of(parts: _Parts, name: str) -> str | None:
    file = None
    for start, candidate in parts:
        if name < start:
            break
        file = candidate
    return file


def _read_chunk(folder: Path, file: str) -> dict[str, Any] | None:
    path = folder / f"{file}.json"
    if (cached := _chunks.get(path)) is not None:
        return cached
    document = _read(path)
    if not isinstance(document, dict):
        return None
    _chunks[path] = document
    return document
