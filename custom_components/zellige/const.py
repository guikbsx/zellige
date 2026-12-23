"""Constants of the Zellige integration."""

from typing import Final

DOMAIN: Final = "zellige"

# The manifest version in the repository; releases write their own.
DEVELOPMENT_VERSION: Final = "0.0.0"

# Permanent once published: see specs/001-foundation/contracts/names.md.
PANEL_URL_PATH: Final = "zellige"
PANEL_ELEMENT: Final = "zellige-panel"
STATIC_URL: Final = f"/api/{DOMAIN}/static"
PANEL_ENTRY: Final = "panel/zellige-panel.js"

# Permanent once published: see specs/002-wall-display/contracts/names.md.
WALL_URL_PATH: Final = "zellige_wall"
WALL_ELEMENT: Final = "zellige-wall"
WALL_ENTRY: Final = "wall/zellige-wall.js"

# Permanent once published: specs/007-search-dashboards-motion/contracts/dashboards.md
CARD_ENTRY: Final = "card/zellige-card.js"
