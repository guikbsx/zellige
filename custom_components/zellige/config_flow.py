"""Add Zellige: one confirmation step, nothing to fill in."""

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN


class ZelligeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Config flow of Zellige. The manifest allows a single entry."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Confirm, then create the entry."""
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title="Zellige", data={})
