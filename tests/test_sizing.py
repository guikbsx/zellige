"""Test which size each device is proposed, from how it is used."""

import pytest

from custom_components.zellige import domains, sizing
from custom_components.zellige.domains import Domain
from custom_components.zellige.sizing import Choice, Usage

TABLE = domains.load()


def test_a_device_adjusted_often_is_large() -> None:
    """Eight settings in 30 days, about two a week: the gauge is worth its place."""
    assert sizing.choose(TABLE["light"], Usage(settings=7, toggles=50)) == Choice(
        "medium", "state_glance", 7
    )
    assert sizing.choose(TABLE["light"], Usage(settings=8, toggles=0)) == Choice(
        "large", "adjusted_often", 8
    )
    assert sizing.choose(TABLE["cover"], Usage(settings=41, toggles=3)) == Choice(
        "large", "adjusted_often", 41
    )


def test_a_domain_without_a_large_tile_never_gets_one() -> None:
    """Whatever the settings: the sizes of the table are the only ones."""
    assert sizing.choose(TABLE["lock"], Usage(settings=99, toggles=4)) == Choice(
        "small", "toggle_only", 4
    )
    assert sizing.choose(TABLE["select"], Usage(settings=99, toggles=0)) == Choice(
        "medium", "state_glance", 99
    )


def test_a_device_one_reads_is_medium_and_one_one_switches_is_small() -> None:
    """The shape of the domain, once the usage says nothing more."""
    assert sizing.choose(TABLE["climate"], Usage(settings=1, toggles=9)) == Choice(
        "medium", "state_glance", 1
    )
    assert sizing.choose(TABLE["switch"], Usage(settings=0, toggles=12)) == Choice(
        "small", "toggle_only", 12
    )
    assert sizing.choose(TABLE["vacuum"], Usage(settings=0, toggles=0)) == Choice(
        "small", "toggle_only", 0
    )


@pytest.mark.parametrize("domain", sorted(TABLE))
def test_without_usage_the_shape_of_the_domain_decides(domain: str) -> None:
    """Every domain proposes one of its own sizes, and says it is by shape."""
    choice = sizing.choose(TABLE[domain], None)

    assert choice == Choice(TABLE[domain]["proposed"], "domain_shape", None)
    assert choice.size in TABLE[domain]["sizes"]


def test_a_third_large_tile_on_a_page_comes_down() -> None:
    """Two large tiles per page at most; the third is medium, or small."""
    often = sizing.choose(TABLE["light"], Usage(settings=20, toggles=0))

    assert sizing.capped(TABLE["light"], often, large_on_page=1) == often
    assert sizing.capped(TABLE["light"], often, large_on_page=2) == Choice(
        "medium", "large_limit", 20
    )
    # The other sizes are left alone.
    small = sizing.choose(TABLE["switch"], None)
    assert sizing.capped(TABLE["switch"], small, large_on_page=2) == small
    # A domain without a medium tile goes to small.
    odd: Domain = {
        "template": "light",
        "find": "device",
        "sizes": ["small", "large"],
        "proposed": "small",
    }
    assert sizing.capped(odd, Choice("large", "adjusted_often", 9), 2) == Choice(
        "small", "large_limit", 9
    )


def test_the_most_used_come_first_then_the_names() -> None:
    """Gestures first, then the name without case or accent, then the identifier."""
    devices = [
        ("light.b", "Lampe", Usage(settings=2, toggles=3)),
        ("switch.a", "ampoule", Usage(settings=0, toggles=5)),
        ("light.c", "Étagère", Usage(settings=9, toggles=9)),
        ("light.a", "Lampe", Usage(settings=2, toggles=3)),
        ("fan.none", "Aaa", None),
        ("light.zero", "Zéro", Usage()),
    ]

    ranked = sorted(devices, key=lambda device: sizing.rank(*device))

    assert [device[0] for device in ranked] == [
        "light.c",
        "switch.a",
        "light.a",
        "light.b",
        "fan.none",
        "light.zero",
    ]


def test_the_thresholds_are_the_ones_of_the_plan() -> None:
    """Eight settings, thirty days, two large tiles: a decision, one place to change."""
    assert (sizing.LARGE_FROM_SETTINGS, sizing.WINDOW_DAYS, sizing.MAX_LARGE) == (
        8,
        30,
        2,
    )
