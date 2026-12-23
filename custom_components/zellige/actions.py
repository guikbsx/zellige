"""What a row of actions may hold (specs/006, FR-003 and FR-004).

The twin of `frontend/shared/src/actions.ts`; a test keeps the two lists equal.
"""

from typing import Final

from homeassistant.core import HomeAssistant, callback, split_entity_id
from homeassistant.helpers import entity_registry as er

ACTION_KINDS: Final = ("lights", "covers_open", "covers_close", "media_pause", "entity")
# The domains an action of its own may run. Never a lock, a cover, a valve, an alarm
# or a siren: their risky way is asked for on a full screen (FR-004).
ACTION_DOMAINS: Final = frozenset(
    {"automation", "button", "input_button", "scene", "script"}
)
# The classes of button the wall asks to confirm: `update` installs a firmware.
RISKY_BUTTONS: Final = frozenset({"restart", "update"})
MAX_ACTIONS: Final = 8


@callback
def risky_button(hass: HomeAssistant, actions: object) -> str | None:
    """Return the first button of a row that restarts or installs, if there is one.

    The row is what a client sent: what has not the shape of one is the schema's.
    """
    if not isinstance(actions, list):
        return None
    registry = er.async_get(hass)
    for action in actions:
        entity_id = action.get("entity_id") if isinstance(action, dict) else None
        if not isinstance(entity_id, str) or "." not in entity_id:
            continue
        if split_entity_id(entity_id)[0] != "button":
            continue
        state = hass.states.get(entity_id)
        entry = registry.async_get(entity_id)
        found = {
            state.attributes.get("device_class") if state else None,
            entry.device_class if entry else None,
            entry.original_device_class if entry else None,
        }
        if found & RISKY_BUTTONS:
            return entity_id
    return None
