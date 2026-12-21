"""The screens `script/examples` loads into the Home Assistant of development."""

import json
from pathlib import Path

from custom_components.zellige import domains, layout
from script.load_examples import AREAS, SCREENS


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
