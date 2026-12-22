"""Test what the editor may know of the accounts: only whether a wall account exists."""

from homeassistant.auth.const import GROUP_ID_ADMIN, GROUP_ID_READ_ONLY
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from .helpers import Session, setup_entry


@pytest.fixture
async def admin(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    static_dir: object,  # noqa: ARG001
) -> Session:
    """Return an administrator, on a Home Assistant where Zellige is loaded."""
    await setup_entry(hass, config_entry)
    return Session(await hass_ws_client(hass))


async def test_only_administrators_exist(admin: Session) -> None:
    """The one account of the test is the administrator: nobody to warn about."""
    reply = await admin.call("accounts/summary")

    assert reply["result"] == {"has_non_admin": False}


async def test_an_active_account_without_rights_is_a_wall_account(
    hass: HomeAssistant, admin: Session
) -> None:
    """True, and nothing else comes out: no name, no list."""
    await hass.auth.async_create_user("Tablette", group_ids=[GROUP_ID_READ_ONLY])

    reply = await admin.call("accounts/summary")

    assert reply["result"] == {"has_non_admin": True}


async def test_an_account_that_is_switched_off_is_not_counted(
    hass: HomeAssistant, admin: Session
) -> None:
    """No panel can sign in with it."""
    user = await hass.auth.async_create_user("Tablette", group_ids=[GROUP_ID_READ_ONLY])
    await hass.auth.async_deactivate_user(user)

    reply = await admin.call("accounts/summary")

    assert reply["result"] == {"has_non_admin": False}


async def test_an_account_of_the_system_is_not_counted(
    hass: HomeAssistant, admin: Session
) -> None:
    """An account an integration made for itself is nobody's tablet."""
    await hass.auth.async_create_system_user("Service", group_ids=[GROUP_ID_READ_ONLY])

    reply = await admin.call("accounts/summary")

    assert reply["result"] == {"has_non_admin": False}


async def test_a_second_administrator_is_not_a_wall_account(
    hass: HomeAssistant, admin: Session
) -> None:
    """Rights are what counts."""
    await hass.auth.async_create_user("Camille", group_ids=[GROUP_ID_ADMIN])

    reply = await admin.call("accounts/summary")

    assert reply["result"] == {"has_non_admin": False}
