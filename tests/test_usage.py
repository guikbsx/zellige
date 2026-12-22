"""Test how a device was used, read in the history of the recorder."""

import asyncio
from collections.abc import Callable
import time
from unittest.mock import patch

from homeassistant.components.recorder import history
from homeassistant.core import HomeAssistant, State
from homeassistant.loader import async_get_integration
import pytest

from custom_components.zellige import usage
from custom_components.zellige.const import DOMAIN
from custom_components.zellige.sizing import Usage

from .history import ago, record


async def test_the_recorder_starts_before_zellige(hass: HomeAssistant) -> None:
    """Optional: Zellige works without it, but waits for it when there is one."""
    integration = await async_get_integration(hass, DOMAIN)

    assert integration.after_dependencies == ["recorder"]
    assert "recorder" not in integration.dependencies


@pytest.mark.usefixtures("recorder_mock")
async def test_a_light_that_was_adjusted_and_switched(hass: HomeAssistant) -> None:
    """Gestures, not rows: a slide is one setting, a turn-on is none."""
    await record(
        hass,
        "light.lamp",
        (ago(40), "on", {"brightness": 100}),
        # A slide of the finger: three rows within seconds.
        (ago(20), "on", {"brightness": 120}),
        (ago(20, 4), "on", {"brightness": 140}),
        (ago(20, 9), "on", {"brightness": 160}),
        # Another day, another gesture, and another one five minutes later.
        (ago(19), "on", {"brightness": 80}),
        (ago(19, 300), "on", {"brightness": 90}),
        # Off, then on at a level: two toggles, no setting.
        (ago(18), "off", {}),
        (ago(18, 3600), "on", {"brightness": 200}),
        # A device that drops out and comes back is not toggled.
        (ago(10), "unavailable", {}),
        (ago(10, 300), "on", {"brightness": 200}),
        (ago(5), "off", {}),
    )

    report = await usage.async_read(hass, ["light.lamp"])

    assert report.usage == {"light.lamp": Usage(settings=3, toggles=3)}
    assert report.history == "complete"


@pytest.mark.usefixtures("recorder_mock")
async def test_a_device_that_comes_back_in_another_state_was_toggled(
    hass: HomeAssistant,
) -> None:
    """Off, gone, on again: it was switched on, whatever happened in between."""
    await record(
        hass,
        "switch.plug",
        (ago(40), "off", {}),
        (ago(10), "unavailable", {}),
        (ago(10, 60), "on", {}),
    )

    report = await usage.async_read(hass, ["switch.plug"])

    assert report.usage == {"switch.plug": Usage(settings=0, toggles=1)}


@pytest.mark.usefixtures("recorder_mock")
async def test_a_shutter_on_the_move_is_one_gesture(hass: HomeAssistant) -> None:
    """Closing is a change of state and a change of position, not twenty of them."""
    await record(
        hass,
        "cover.shutter",
        (ago(40), "open", {"current_position": 100}),
        (ago(3), "closing", {"current_position": 90}),
        (ago(3, 5), "closing", {"current_position": 60}),
        (ago(3, 10), "closing", {"current_position": 30}),
        (ago(3, 15), "closed", {"current_position": 0}),
    )

    report = await usage.async_read(hass, ["cover.shutter"])

    assert report.usage == {"cover.shutter": Usage(settings=1, toggles=1)}


@pytest.mark.usefixtures("recorder_mock")
async def test_a_set_point_changed_while_off_is_no_setting(hass: HomeAssistant) -> None:
    """Only a device that is on is adjusted; the other attributes are not settings."""
    await record(
        hass,
        "climate.heater",
        (ago(40), "heat", {"temperature": 19, "current_temperature": 18}),
        (ago(30), "heat", {"temperature": 19, "current_temperature": 19}),
        (ago(20), "heat", {"temperature": 21, "current_temperature": 19}),
        (ago(10), "off", {"temperature": 21, "current_temperature": 20}),
        (ago(9), "off", {"temperature": 16, "current_temperature": 20}),
    )

    report = await usage.async_read(hass, ["climate.heater"])

    assert report.usage == {"climate.heater": Usage(settings=1, toggles=1)}


@pytest.mark.usefixtures("recorder_mock")
async def test_the_attributes_of_a_device_that_has_no_setting_are_left_alone(
    hass: HomeAssistant,
) -> None:
    """A plug that reports its power every minute is toggled, not adjusted."""
    await record(
        hass,
        "switch.plug",
        (ago(40), "on", {"power": 10}),
        *((ago(2, minute * 60), "on", {"power": 10 + minute}) for minute in range(30)),
        (ago(1), "off", {"power": 0}),
    )

    report = await usage.async_read(hass, ["switch.plug"])

    assert report.usage == {"switch.plug": Usage(settings=0, toggles=1)}


@pytest.mark.usefixtures("recorder_mock")
async def test_what_is_older_than_the_window_does_not_count(
    hass: HomeAssistant,
) -> None:
    """Only the state it was in when the window opened is kept, to start from."""
    await record(
        hass,
        "light.lamp",
        (ago(60), "off", {}),
        (ago(50), "on", {"brightness": 10}),
        (ago(45), "on", {"brightness": 200}),
        (ago(40), "off", {}),
        (ago(5), "on", {"brightness": 100}),
    )

    report = await usage.async_read(hass, ["light.lamp"])

    # Off since before the window, on again once.
    assert report.usage == {"light.lamp": Usage(settings=0, toggles=1)}
    assert report.history == "complete"


@pytest.mark.usefixtures("recorder_mock")
async def test_a_history_that_is_younger_than_the_window_is_partial(
    hass: HomeAssistant,
) -> None:
    """What there is is counted, and the answer says it covers part of the time."""
    await record(
        hass,
        "light.lamp",
        (ago(10), "on", {"brightness": 100}),
        (ago(9), "on", {"brightness": 150}),
        (ago(8), "off", {}),
    )

    report = await usage.async_read(hass, ["light.lamp"])

    assert report.usage == {"light.lamp": Usage(settings=1, toggles=1)}
    assert report.history == "partial"


@pytest.mark.usefixtures("recorder_mock")
async def test_a_device_without_rows_is_partial_next_to_one_with_rows(
    hass: HomeAssistant,
) -> None:
    """The new device has no usage to speak of: it is left out, not counted as zero."""
    await record(hass, "light.old", (ago(40), "on", {"brightness": 100}))

    report = await usage.async_read(hass, ["light.old", "light.new"])

    assert report.usage == {"light.old": Usage()}
    assert report.history == "partial"


@pytest.mark.usefixtures("recorder_mock")
async def test_no_row_at_all_is_no_history(hass: HomeAssistant) -> None:
    """Entities the recorder knows nothing about."""
    report = await usage.async_read(hass, ["light.lamp", "switch.plug"])

    assert report.usage == {}
    assert report.history == "none"


async def test_without_recorder_there_is_no_history(hass: HomeAssistant) -> None:
    """Zellige needs no recorder: the answer is the same as for an empty one."""
    hass.states.async_set("light.lamp", "on")

    report = await usage.async_read(hass, ["light.lamp"])

    assert report.usage == {}
    assert report.history == "none"


@pytest.mark.usefixtures("recorder_mock")
async def test_nothing_asked_nothing_read(hass: HomeAssistant) -> None:
    """A room without a device does not touch the database."""
    with patch.object(history, "get_significant_states") as read:
        report = await usage.async_read(hass, [])

    assert report.history == "none"
    read.assert_not_called()


@pytest.mark.usefixtures("recorder_mock")
async def test_a_database_that_fails_is_no_history(
    hass: HomeAssistant, caplog: pytest.LogCaptureFixture
) -> None:
    """Whatever the recorder says, the proposal still comes."""
    await record(hass, "light.lamp", (ago(40), "on", {"brightness": 100}))

    with patch.object(history, "get_significant_states", side_effect=OSError("disk")):
        report = await usage.async_read(hass, ["light.lamp"])

    assert report.usage == {}
    assert report.history == "none"
    assert "disk" in caplog.text


def _slow(calls: list[str], seconds: float) -> Callable[..., dict[str, list[State]]]:
    def read(*_args: object, **_kwargs: object) -> dict[str, list[State]]:
        calls.append("read")
        time.sleep(seconds)
        return {}

    return read


@pytest.mark.usefixtures("recorder_mock")
async def test_an_answer_that_is_too_slow_is_no_history(hass: HomeAssistant) -> None:
    """After 2.5 s, the proposal goes on without it; the reader stops by itself."""
    calls: list[str] = []
    assert usage.TIMEOUT == 2.5

    with (
        patch.object(usage, "TIMEOUT", 0.05),
        patch.object(history, "get_significant_states", _slow(calls, 0.2)),
    ):
        report = await usage.async_read(
            hass, [f"light.lamp_{number}" for number in range(6)]
        )
        # The thread of the executor cannot be cancelled: it must give up on its own.
        await asyncio.sleep(0.8)

    assert report.usage == {}
    assert report.history == "none"
    assert len(calls) == 1


@pytest.mark.usefixtures("recorder_mock")
async def test_an_outage_began_with_its_first_row(hass: HomeAssistant) -> None:
    """A restart writes a row again: the outage is the run of rows, not the last."""
    await record(
        hass,
        "switch.fan",
        (ago(30), "on", {}),
        (ago(8), "unavailable", {}),
        (ago(5), "unavailable", {"restored": True}),
        (ago(5, 60), "on", {}),
        (ago(4), "unavailable", {}),
        (ago(3), "unavailable", {"restored": True}),
    )

    began = await usage.async_outages(hass, ["switch.fan"])

    assert began["switch.fan"].timestamp() == pytest.approx(ago(4), abs=2)


@pytest.mark.usefixtures("recorder_mock")
async def test_a_device_that_answers_or_has_no_row_began_no_outage(
    hass: HomeAssistant,
) -> None:
    """`None`: the history was read and has nothing to say; the state tells."""
    await record(hass, "switch.fan", (ago(8), "unavailable", {}), (ago(2), "on", {}))

    assert await usage.async_outages(hass, ["switch.fan", "switch.pump"]) == {
        "switch.fan": None,
        "switch.pump": None,
    }


@pytest.mark.usefixtures("recorder_mock")
async def test_an_outage_older_than_the_history_begins_with_the_history(
    hass: HomeAssistant,
) -> None:
    """The oldest row there is: the best that can be said."""
    await record(hass, "switch.fan", (ago(9), "unavailable", {}))

    began = await usage.async_outages(hass, ["switch.fan"])

    assert began["switch.fan"].timestamp() == pytest.approx(ago(9), abs=2)


@pytest.mark.usefixtures("recorder_mock")
async def test_nothing_asked_no_outage_is_read(hass: HomeAssistant) -> None:
    """No device that does not answer, no database."""
    with patch.object(history, "get_significant_states") as read:
        assert await usage.async_outages(hass, []) == {}

    read.assert_not_called()


async def test_without_recorder_no_outage_is_known(hass: HomeAssistant) -> None:
    """The answer is the same as for an empty one: the state tells."""
    assert await usage.async_outages(hass, ["switch.fan"]) == {}


@pytest.mark.usefixtures("recorder_mock")
async def test_a_database_that_fails_knows_no_outage(
    hass: HomeAssistant, caplog: pytest.LogCaptureFixture
) -> None:
    """Nothing is said, so that the next try reads again."""
    with patch.object(history, "get_significant_states", side_effect=OSError("disk")):
        assert await usage.async_outages(hass, ["switch.fan"]) == {}

    assert "disk" in caplog.text


@pytest.mark.usefixtures("recorder_mock")
async def test_an_outage_that_is_too_slow_to_read_is_not_known(
    hass: HomeAssistant,
) -> None:
    """After the time it is given, the state tells; the reader stops by itself."""
    calls: list[str] = []

    with (
        patch.object(usage, "TIMEOUT", 0.05),
        patch.object(history, "get_significant_states", _slow(calls, 0.2)),
    ):
        assert (
            await usage.async_outages(
                hass, [f"switch.fan_{number}" for number in range(6)]
            )
            == {}
        )
        await asyncio.sleep(0.8)

    assert len(calls) == 1
