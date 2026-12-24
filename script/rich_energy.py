"""The energy of the invented house: meters, live powers and their thirty days of past.

One table of kilowatts by hour of the day gives everything: the meter templates, the
power sensors and the statistics `load_essais.py` imports, so that the past and the
present agree. The meters count from the first of January 2026.
"""

from datetime import date, datetime, timedelta
from typing import Any, Final

EPOCH: Final = date(2026, 1, 1)
SITUATION: Final = "input_select.situation_energie"
# name: solar, house and battery watts, battery level. The grid is the rest; a battery
# that charges counts negative, as does power sold to the grid.
SITUATIONS: Final[dict[str, tuple[int, int, int, int] | None]] = {
    "Automatique (selon l'heure)": None,
    "Grand soleil, on revend": (4200, 600, -800, 82),
    "Soleil, la batterie se charge": (2200, 500, -1700, 45),
    "Soir, sur la batterie": (0, 900, 900, 60),
    "Nuit, tout vient du réseau": (0, 450, 0, 5),
    "Grosse consommation, tout à la fois": (1500, 3800, 1200, 40),
    "Recharge de la batterie sur le réseau": (0, 400, -2000, 30),
    "Capteur solaire muet": (0, 700, 0, 55),
}
MUTE: Final = "Capteur solaire muet"
BATTERY_KWH: Final = 10.0


def _day(hours: dict[int, float], base: float = 0.0) -> tuple[float, ...]:
    return tuple(round(hours.get(hour, base), 3) for hour in range(24))


SOLAR: Final = _day(
    dict(
        zip(
            range(8, 19),
            (0.3, 0.9, 1.5, 2.1, 2.6, 2.8, 2.6, 2.0, 1.3, 0.6, 0.1),
            strict=True,
        )
    )
)
HOME: Final = _day(
    {6: 0.9, 7: 1.4, 8: 1.1, 12: 1.2, 13: 0.9, 18: 1.6, 19: 2.1, 20: 1.8, 21: 1.2},
    base=0.4,
)


def _balance() -> dict[str, tuple[float, ...]]:
    """Charge with the surplus, give back in the evening, buy or sell the rest."""
    charge, discharge, bought, sold = [], [], [], []
    stored = 0.0
    for solar, home in zip(SOLAR, HOME, strict=True):
        hour = len(charge)
        taken = min(max(solar - home, 0.0), 1.5, BATTERY_KWH * 0.8 - stored)
        stored += taken
        given = min(max(home - solar, 0.0), 1.0, stored) if hour >= 17 else 0.0
        stored -= given
        net = home + taken - solar - given
        charge.append(round(taken, 3))
        discharge.append(round(given, 3))
        bought.append(round(max(net, 0.0), 3))
        sold.append(round(max(-net, 0.0), 3))
    return {
        "charge": tuple(charge),
        "discharge": tuple(discharge),
        "bought": tuple(bought),
        "sold": tuple(sold),
    }


_FLOWS: Final = _balance()
GAS: Final = _day({6: 0.35, 7: 0.4, 8: 0.2, 18: 0.3, 19: 0.35, 20: 0.25}, base=0.02)
WATER: Final = _day({6: 45, 7: 90, 8: 30, 12: 20, 19: 35, 20: 60, 22: 15}, base=1)
# name of the appliance: what it takes by hour, part of the house.
DEVICES: Final[dict[str, tuple[float, ...]]] = {
    "la pompe à chaleur": _day({5: 0.6, 6: 0.7, 17: 0.6, 18: 0.7}, base=0.1),
    "le chauffe-eau": _day({2: 1.2, 3: 1.2, 4: 0.6}),
    "le bureau": _day(dict.fromkeys(range(9, 18), 0.18), base=0.01),
    "la cafetière": _day({7: 0.12, 8: 0.05, 13: 0.04}),
    "le four": _day({19: 0.9, 20: 0.3}),
    "le lave-vaisselle": _day({21: 0.8, 22: 0.3}),
    "le lave-linge": _day({11: 0.5}),
    "le sèche-linge": _day({12: 0.9}),
    "la borne de recharge": _day({0: 0.2, 1: 0.2, 23: 0.2}),
}


def _times(profile: tuple[float, ...], price: float) -> tuple[float, ...]:
    return tuple(round(value * price, 4) for value in profile)


# name: kilowatt-hours (or cubic metres, litres, euros) by hour, device class, unit.
METERS: Final[dict[str, tuple[tuple[float, ...], str, str]]] = {
    "Compteur solaire": (SOLAR, "energy", "kWh"),
    "Compteur acheté au réseau": (_FLOWS["bought"], "energy", "kWh"),
    "Compteur revendu au réseau": (_FLOWS["sold"], "energy", "kWh"),
    "Énergie chargée dans la batterie": (_FLOWS["charge"], "energy", "kWh"),
    "Énergie rendue par la batterie": (_FLOWS["discharge"], "energy", "kWh"),
    "Compteur de gaz": (GAS, "gas", "m³"),
    "Compteur d'eau": (WATER, "water", "L"),
    **{
        f"Énergie pour {name}": (profile, "energy", "kWh")
        for name, profile in DEVICES.items()
    },
    "Coût de l'électricité achetée": (
        _times(_FLOWS["bought"], 0.25),
        "monetary",
        "EUR",
    ),
    "Revenu de l'électricité revendue": (
        _times(_FLOWS["sold"], 0.13),
        "monetary",
        "EUR",
    ),
    "Coût du gaz": (_times(GAS, 1.2), "monetary", "EUR"),
    "Coût de l'eau": (_times(WATER, 0.004), "monetary", "EUR"),
}


def meter_value(profile: tuple[float, ...], when: datetime) -> float:
    """Return what a meter reads at this local time."""
    days = (when.date() - EPOCH).days
    today = sum(profile[: when.hour]) + profile[when.hour] * when.minute / 60
    return round(days * sum(profile) + today, 3)


def meter_template(profile: tuple[float, ...]) -> str:
    """Return the template that reads what `meter_value` does, from `now()`."""
    return (
        f"{{% set p = {list(profile)} %}}{{% set n = now() %}}"
        f"{{{{ ((n.toordinal() - {EPOCH.toordinal()}) * (p | sum) "
        "+ (p[:n.hour] | sum) + p[n.hour] * n.minute / 60) | round(3) }}"
    )


def _auto(kind: str) -> str:
    """Return the watts of the hour, for a situation that says nothing."""
    signed = {
        "solar": SOLAR,
        "home": HOME,
        "battery": tuple(
            d - c for c, d in zip(_FLOWS["charge"], _FLOWS["discharge"], strict=True)
        ),
    }[kind]
    return f"({[round(value * 1000) for value in signed]})[now().hour]"


def _situation(kind: str, index: int) -> str:
    fixed = {name: values[index] for name, values in SITUATIONS.items() if values}
    return (
        f"{{% set f = {fixed} %}}{{% set s = states('{SITUATION}') %}}"
        f"{{{{ f[s] if s in f else {kind} }}}}"
    )


def power_template(kind: str) -> str:
    """Return the watts of the sun, the house, the battery or the grid."""
    if kind == "grid":
        fixed = {
            name: values[1] - values[0] - values[2]
            for name, values in SITUATIONS.items()
            if values
        }
        auto = f"{_auto('home')} - {_auto('solar')} - {_auto('battery')}"
        return (
            f"{{% set f = {fixed} %}}{{% set s = states('{SITUATION}') %}}"
            f"{{{{ f[s] if s in f else {auto} }}}}"
        )
    return _situation(_auto(kind), ("solar", "home", "battery").index(kind))


def level_template() -> str:
    """Return the charge of the battery, from what the day put in and took out."""
    gained = [
        round(c - d, 3)
        for c, d in zip(_FLOWS["charge"], _FLOWS["discharge"], strict=True)
    ]
    auto = (
        f"([100, ([5, 20 + (({gained})[:now().hour] | sum) / {BATTERY_KWH} * 100]"
        " | max)] | min) | round(0)"
    )
    return _situation(auto, 3)


# name of the live sensor: the template, device class, unit, and its hourly past.
def powers() -> dict[str, tuple[str, str, str, tuple[float, ...]]]:
    """Return the live power sensors, with the watts of their past by hour."""
    watts = {
        "solar": tuple(value * 1000 for value in SOLAR),
        "home": tuple(value * 1000 for value in HOME),
        "battery": tuple(
            (d - c) * 1000
            for c, d in zip(_FLOWS["charge"], _FLOWS["discharge"], strict=True)
        ),
        "grid": tuple(
            (b - s) * 1000
            for b, s in zip(_FLOWS["bought"], _FLOWS["sold"], strict=True)
        ),
    }
    made = {
        name: (power_template(kind), "power", "W", watts[kind])
        for name, kind in (
            ("Puissance solaire", "solar"),
            ("Puissance de la maison", "home"),
            ("Puissance de la batterie", "battery"),
            ("Puissance du réseau", "grid"),
        )
    }
    for device in ("la pompe à chaleur", "le chauffe-eau", "le bureau"):
        profile = tuple(value * 1000 for value in DEVICES[device])
        template = f"{{{{ {[round(v) for v in profile]}[now().hour] }}}}"
        made[f"Puissance pour {device}"] = (template, "power", "W", profile)
    return made


def statistics(
    profile: tuple[float, ...],
    end: datetime,
    days: int,
    *,
    total: bool,
    anchor: tuple[float, float] | None = None,
) -> list[dict[str, Any]]:
    """Return the hourly statistics of the days that end with the hour of `end`.

    A meter (`total`) must lead to what the recorder has without a jump: `anchor` is
    the reading and the sum of its oldest statistic, at `end`. Without one, the
    recorder starts the sum of a new entity at zero.
    """
    end = end.replace(minute=0, second=0, microsecond=0)
    state, total_sum = anchor or (meter_value(profile, end) if total else 0.0, 0.0)
    rows = []
    for ago in range(days * 24, 0, -1):
        start = end - timedelta(hours=ago)
        if total:
            after = meter_value(profile, start + timedelta(hours=1))
            rows.append(
                {
                    "start": start.isoformat(),
                    "state": after,
                    "sum": round(total_sum - (state - after), 3),
                }
            )
        else:
            value = float(profile[start.hour])
            rows.append(
                {"start": start.isoformat(), "mean": value, "min": value, "max": value}
            )
    return rows


def preferences(entity: Any) -> dict[str, Any]:  # noqa: ANN401 -- a function
    """Return what the energy dashboard is told; `entity` gives an id by its name."""
    return {
        "energy_sources": [
            {
                "type": "grid",
                "stat_energy_from": entity("Compteur acheté au réseau"),
                "stat_energy_to": entity("Compteur revendu au réseau"),
                "stat_cost": entity("Coût de l'électricité achetée"),
                "stat_compensation": entity("Revenu de l'électricité revendue"),
                "stat_rate": entity("Puissance du réseau"),
            },
            {
                "type": "solar",
                "stat_energy_from": entity("Compteur solaire"),
                "stat_rate": entity("Puissance solaire"),
            },
            {
                "type": "battery",
                "stat_energy_from": entity("Énergie rendue par la batterie"),
                "stat_energy_to": entity("Énergie chargée dans la batterie"),
                "stat_rate": entity("Puissance de la batterie"),
                "stat_soc": entity("Niveau de la batterie"),
                "capacity": BATTERY_KWH,
            },
            {
                "type": "gas",
                "stat_energy_from": entity("Compteur de gaz"),
                "stat_cost": entity("Coût du gaz"),
            },
            {
                "type": "water",
                "stat_energy_from": entity("Compteur d'eau"),
                "stat_cost": entity("Coût de l'eau"),
            },
        ],
        "device_consumption": [
            {
                "stat_consumption": entity(f"Énergie pour {device}"),
                "stat_rate": entity(rate),
            }
            for device, rate in (
                ("la pompe à chaleur", "Puissance pour la pompe à chaleur"),
                ("le chauffe-eau", "Puissance pour le chauffe-eau"),
                ("le bureau", "Puissance pour le bureau"),
                ("la cafetière", "Puissance de la cafetière"),
                ("le four", "Puissance du four"),
                ("le lave-vaisselle", "Puissance du lave-vaisselle"),
                ("le lave-linge", "Puissance du lave-linge"),
                ("le sèche-linge", "Puissance du sèche-linge"),
                ("la borne de recharge", "Puissance de la borne de recharge"),
            )
        ],
    }
