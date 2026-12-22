"""What the tests of the commands share: a connection that keeps the events aside."""

from typing import Any

from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import MockHAClientWebSocket

# How long to wait to be sure that no more message comes.
QUIET = 0.1


async def setup_entry(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    """Add Zellige and wait until it is loaded."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()


class Session:
    """One WebSocket connection, with commands and the events it follows.

    A command is answered after the events its change sends to a connection that
    follows the layout, so the events are kept aside until they are asked for.
    """

    def __init__(self, client: MockHAClientWebSocket) -> None:
        """Wrap a connection."""
        self.client = client
        self.events: list[dict[str, Any]] = []

    async def call(self, command: str, **data: object) -> dict[str, Any]:
        """Send `zellige/<command>` and return the whole answer."""
        message = {"type": f"zellige/{command}", **data}
        await self.client.send_json_auto_id(message)
        while True:
            reply = await self.client.receive_json()
            if reply["type"] == "result" and reply["id"] == message["id"]:
                return reply
            self.events.append(reply)

    async def follow(self) -> dict[str, Any]:
        """Follow the layout and return the first event."""
        assert (await self.call("layout/subscribe"))["success"]
        return await self.event()

    async def event(self) -> dict[str, Any]:
        """Return the next event of what is followed."""
        if self.events:
            return self.events.pop(0)["event"]
        return (await self.client.receive_json())["event"]

    async def quiet(self) -> bool:
        """Return whether nothing more arrives."""
        if self.events:
            return False
        try:
            await self.client.receive_json(timeout=QUIET)
        except TimeoutError:
            return True
        return False
