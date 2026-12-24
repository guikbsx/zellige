"""What the house needs to try every screen by hand, as data.

Template entities written in YAML (`TEMPLATES`), for the features the demo and the
helpers' forms do not give, and the "Essais" room, whose switches, choices and scripts
set off what happens by itself in a real house. `rich_house.py` makes items of them.
An action left out of a template entity is a feature it does not have; a state left out
is kept from the last service call.
"""

from typing import Any, Final

from homeassistant.util import slugify

from . import rich_energy

# An action that does nothing: the entity keeps what it was told.
NOOP: Final = [{"delay": {"seconds": 0}}]
ROOM: Final = "Essais"
DOORBELL_EVENT: Final = "essai_sonnette"

# The switches that set something off: name, and what the binary sensor it drives is.
TRIGGERS: Final = (
    ("Essai : fuite sous l'évier", "Fuite sous l'évier", "Cuisine", "moisture"),
    ("Essai : fumée dans la cuisine", "Fumée dans la cuisine", "Cuisine", "smoke"),
    (
        "Essai : monoxyde dans la buanderie",
        "Monoxyde dans la buanderie",
        "Buanderie",
        "carbon_monoxide",
    ),
    (
        "Essai : fenêtre ouverte dans la chambre",
        "Fenêtre de la chambre ouverte",
        "Chambre",
        "window",
    ),
    ("Essai : porte du jardin ouverte", "Porte du jardin ouverte", "Jardin", "door"),
    ("Essai : pluie", "Pluie sur le toit", "Terrasse", "moisture"),
    ("Essai : batterie faible", "Batterie faible au jardin", "Jardin", "battery"),
)
MUTE_SENSORS: Final = "Essai : capteurs muets"
PEOPLE: Final = ("Alix", "Sam", "Camille")
PLACES: Final = ("Maison", "Travail", "École", "Ailleurs")
# name: latitude, longitude, radius. Invented, a few streets from the demo's home.
ZONES: Final = {
    "Travail": (32.90, 117.25, 150),
    "École": (32.86, 117.20, 120),
}


def whereabouts(person: str) -> str:
    """Return the name of the choice that moves a person."""
    return f"Où est {person}"


def _id(domain: str, name: str) -> str:
    return f"{domain}.{slugify(name)}"


def _actions(*names: str) -> dict[str, Any]:
    return dict.fromkeys(names, NOOP)


def _list(*values: str) -> str:
    return f"{{{{ {list(values)} }}}}"


Template = tuple[str, str, str | None, dict[str, Any], list[dict[str, Any]] | None]


def _light(name: str, room: str, *actions: str, **extra: Any) -> Template:
    config = {**_actions("turn_on", "turn_off", *actions), **extra}
    return ("light", name, room, config, None)


def _cover(name: str, room: str, kind: str, *actions: str, **extra: Any) -> Template:
    config = {"device_class": kind, **_actions(*actions), **extra}
    return ("cover", name, room, config, None)


def _sensor(
    name: str, room: str | None, state: str, kind: str, unit: str, **extra: Any
) -> Template:
    config = {
        "state": state,
        "device_class": kind,
        "unit_of_measurement": unit,
        "state_class": "measurement",
        **extra,
    }
    return ("sensor", name, room, config, None)


def _climate(name: str, room: str, config: dict[str, Any]) -> Template:
    return ("climate", name, room, config, None)


def _lights() -> list[Template]:
    effects = (
        "off",
        "candle",
        "fire",
        "prism",
        "sparkle",
        "opal",
        "glisten",
        "underwater",
        "cosmos",
        "sunbeam",
        "enchant",
        "sunrise",
        "sunset",
    )
    white = {"min_kelvin": 2200, "max_kelvin": 6500}
    return [
        _light("Néon de la buanderie", "Buanderie"),
        _light(
            "Réglette de la cuisine",
            "Cuisine",
            "set_level",
            "set_temperature",
            **white,
        ),
        _light("Lampe d'ambiance du bureau", "Bureau", "set_level", "set_xy"),
        _light("Globe de couleur", "Chambre d'Alix", "set_level", "set_rgb"),
        _light(
            "Ruban LED de la télévision",
            "Salon",
            "set_level",
            "set_hs",
            "set_temperature",
            "set_effect",
            effect_list=_list(*effects),
            **white,
        ),
        *(
            _light(f"Guirlande segment {n}", "Terrasse", "set_level", "set_xy")
            for n in range(1, 6)
        ),
    ]


def _covers() -> list[Template]:
    moves = ("open_cover", "close_cover", "stop_cover")
    place = "set_cover_position"
    return [
        _cover(
            "Brise-soleil du bureau",
            "Bureau",
            "blind",
            *moves,
            place,
            "set_cover_tilt_position",
        ),
        _cover("Volet du cellier sans position", "Buanderie", "shutter", *moves),
        _cover("Store banne du balcon", "Terrasse", "awning", *moves, place),
        _cover("Rideau du salon", "Salon", "curtain", *moves, place),
        _cover("Fenêtre de toit", "Chambre d'Alix", "window", *moves, place),
        _cover("Porte de l'atelier", "Garage", "door", "open_cover", "close_cover"),
        _cover(
            "Volet à deux vitesses",
            "Salon",
            "shutter",
            *moves,
            place,
            supported_speeds=["normal", "quiet"],
        ),
    ]


def _climates() -> list[Template]:
    return [
        _climate(
            "Climatisation du salon",
            "Salon",
            {
                "hvac_modes": _list("off", "cool", "heat", "dry", "fan_only", "auto"),
                "fan_modes": _list("auto", "low", "medium", "high"),
                "swing_modes": _list("off", "vertical", "both"),
                "swing_horizontal_modes": _list("off", "left", "center", "right"),
                "preset_modes": _list("eco", "comfort", "boost", "away", "sleep"),
                "current_temperature": "{{ 23.4 }}",
                "current_humidity": "{{ 52 }}",
                "hvac_action": (
                    "{{ {'off': 'off', 'cool': 'cooling', 'heat': 'heating', "
                    "'dry': 'drying', 'fan_only': 'fan'}.get(this.state, 'idle') }}"
                ),
                "temperature_unit": "°C",
                "min_temperature": 16,
                "max_temperature": 30,
                "min_humidity": 30,
                "max_humidity": 70,
                **_actions(
                    "set_hvac_mode",
                    "set_temperature",
                    "set_humidity",
                    "set_fan_mode",
                    "set_swing_mode",
                    "set_swing_horizontal_mode",
                    "set_preset_mode",
                ),
            },
        ),
        _climate(
            "Convecteur sans consigne",
            "Garage",
            {
                "hvac_modes": _list("off", "heat"),
                "current_temperature": "{{ 12.5 }}",
                "temperature_unit": "°C",
                **_actions("set_hvac_mode"),
            },
        ),
    ]


def _others() -> list[Template]:
    water = _list("eco", "electric", "performance", "off")
    moves = _actions("start", "pause", "stop", "return_to_base", "locate")
    return [
        (
            "water_heater",
            "Ballon sans consigne",
            "Garage",
            {
                "operation_list": water,
                "current_temperature": "{{ 48 }}",
                **_actions("set_operation_mode"),
            },
            None,
        ),
        (
            "lock",
            "Serrure à code",
            "Entrée",
            {**_actions("lock", "unlock"), "code_format": "{{ '^\\\\d{4}$' }}"},
            None,
        ),
        (
            "lock",
            "Portillon à loquet",
            "Jardin",
            _actions("lock", "unlock", "open"),
            None,
        ),
        (
            "alarm_control_panel",
            "Alarme sans code",
            "Garage",
            {
                "code_arm_required": False,
                **_actions(
                    "arm_away",
                    "arm_home",
                    "arm_night",
                    "arm_vacation",
                    "arm_custom_bypass",
                    "disarm",
                    "trigger",
                ),
            },
            None,
        ),
        (
            "alarm_control_panel",
            "Alarme à deux modes avec code",
            "Palier",
            {
                "code_format": "number",
                **_actions("arm_away", "arm_home", "disarm"),
            },
            None,
        ),
        (
            "media_player",
            "Ampli du salon",
            "Salon",
            {
                "device_class": "receiver",
                "source_list": _list("Radio", "Télévision", "Platine", "Console"),
                "sound_mode_list": _list("Stéréo", "Cinéma", "Nuit"),
                "media_title": "{{ 'Une chanson inventée' }}",
                "media_artist": "{{ 'Les Carreaux' }}",
                "media_album_name": "{{ 'Mosaïque' }}",
                "media_duration": "{{ 214 }}",
                "media_position": "{{ 37 }}",
                "media_image_url": "/local/zellige-dev/facade.png",
                **_actions(
                    "turn_on",
                    "turn_off",
                    "media_play",
                    "media_pause",
                    "media_stop",
                    "media_next_track",
                    "media_previous_track",
                    "volume_set",
                    "volume_up",
                    "volume_down",
                    "volume_mute",
                    "select_source",
                    "select_sound_mode",
                    "shuffle_set",
                    "repeat_set",
                    "clear_playlist",
                    "play_media",
                ),
            },
            None,
        ),
        (
            "vacuum",
            "Robot en panne",
            "Buanderie",
            {"state": "{{ 'error' }}", **moves},
            None,
        ),
        (
            "event",
            "Sonnette de la porte",
            "Entrée",
            {
                "device_class": "doorbell",
                "event_types": _list("ring"),
                "event_type": "{{ 'ring' }}",
            },
            [{"trigger": "event", "event_type": DOORBELL_EVENT}],
        ),
    ]


def _weather(name: str, *forecasts: str) -> Template:
    day = (
        "{% set out = namespace(f=[]) %}{% for i in range(COUNT) %}"
        "{% set c = ['sunny', 'partlycloudy', 'rainy', 'cloudy', 'lightning-rainy',"
        " 'snowy', 'windy'][i % 7] %}"
        "{% set out.f = out.f + [{'datetime': (today_at() + timedelta(STEP))"
        ".isoformat(), 'condition': c, 'temperature': 11 + i % 5,"
        " 'templow': 4 + i % 3, 'precipitation_probability': (i * 17) % 100,"
        " 'wind_speed': 8 + i % 20 EXTRA}] %}{% endfor %}{{ out.f }}"
    )
    shapes = {
        "forecast_daily": (7, "days=i", ""),
        "forecast_hourly": (24, "hours=i", ""),
        "forecast_twice_daily": (10, "hours=12 * i", ", 'is_daytime': i % 2 == 0"),
    }
    config: dict[str, Any] = {
        "condition": "{{ 'partlycloudy' }}",
        "temperature": "{{ 11.5 }}",
        "temperature_unit": "°C",
        "humidity": "{{ 68 }}",
        "apparent_temperature": "{{ 9.8 }}",
        "pressure": "{{ 1017 }}",
        "pressure_unit": "hPa",
        "wind_speed": "{{ 18 }}",
        "wind_gust_speed": "{{ 34 }}",
        "wind_speed_unit": "km/h",
        "wind_bearing": "{{ 230 }}",
        "visibility": "{{ 25 }}",
        "visibility_unit": "km",
        "cloud_coverage": "{{ 40 }}",
        "dew_point": "{{ 6 }}",
        "uv_index": "{{ 2 }}",
        "ozone": "{{ 290 }}",
    }
    for kind in forecasts:
        count, step, extra = shapes[kind]
        config[kind] = (
            day.replace("COUNT", str(count))
            .replace("STEP", step)
            .replace("EXTRA", extra)
        )
    return ("weather", name, "Jardin", config, None)


def _essays() -> list[Template]:
    """Return the sensors the switches and numbers of the Essais room drive."""
    shown: list[Template] = []
    for switch, name, room, kind in TRIGGERS:
        state = f"{{{{ is_state('{_id('input_boolean', switch)}', 'on') }}}}"
        config = {"state": state, "device_class": kind}
        shown.append(("binary_sensor", name, room, config, None))
    there = f"{{{{ is_state('{_id('input_boolean', MUTE_SENSORS)}', 'off') }}}}"
    for name, source, kind, unit in (
        ("Température d'essai", "Essai : température", "temperature", "°C"),
        ("Humidité d'essai", "Essai : humidité", "humidity", "%"),
        ("CO₂ d'essai", "Essai : CO₂", "carbon_dioxide", "ppm"),
    ):
        state = f"{{{{ states('{_id('input_number', source)}') }}}}"
        shown.append(_sensor(name, ROOM, state, kind, unit, availability=there))
    pile = _id("input_boolean", TRIGGERS[-1][0])
    low = f"{{{{ 6 if is_state('{pile}', 'on') else 87 }}}}"
    shown.append(_sensor("Niveau de la pile du jardin", "Jardin", low, "battery", "%"))
    return shown


def _energy() -> list[Template]:
    shown: list[Template] = []
    mute = f"{{{{ not is_state('{rich_energy.SITUATION}', '{rich_energy.MUTE}') }}}}"
    for name, (state, kind, unit, _past) in rich_energy.powers().items():
        extra = {"availability": mute} if name == "Puissance solaire" else {}
        shown.append(_sensor(name, None, state, kind, unit, **extra))
    shown.append(
        _sensor(
            "Niveau de la batterie",
            None,
            rich_energy.level_template(),
            "battery",
            "%",
        )
    )
    for name, (profile, kind, unit) in rich_energy.METERS.items():
        state = rich_energy.meter_template(profile)
        total = "total" if kind == "monetary" else "total_increasing"
        shown.append(_sensor(name, None, state, kind, unit, state_class=total))
    return shown


def _trackers() -> list[Template]:
    zones = {
        "Maison": ["zone.home"],
        **{name: [_id("zone", name)] for name in ZONES},
    }
    return [
        (
            "device_tracker",
            f"Téléphone de {person}" if person != "Alix" else "Téléphone d'Alix",
            None,
            {
                "in_zones": (
                    f"{{{{ {zones}.get(states("
                    f"'{_id('input_select', whereabouts(person))}'), []) }}}}"
                )
            },
            None,
        )
        for person in PEOPLE
    ]


TEMPLATES: Final[tuple[Template, ...]] = (
    *_lights(),
    *_covers(),
    *_climates(),
    *_others(),
    _weather(
        "Météo complète",
        "forecast_daily",
        "forecast_hourly",
        "forecast_twice_daily",
    ),
    _weather("Météo jour et nuit", "forecast_twice_daily"),
    *_essays(),
    *_energy(),
    *_trackers(),
)


def tracker_of(person: str) -> str:
    """Return the tracker that says where a person is."""
    name = f"Téléphone de {person}" if person != "Alix" else "Téléphone d'Alix"
    return _id("device_tracker", name)


def blocks(entities: list[tuple[str, str, dict[str, Any]]]) -> list[dict[str, Any]]:
    """Return the `template:` blocks of configuration.yaml, as JSON is YAML too.

    `entities` are a domain, the entity id and the configuration, with its
    "triggers" if it has some.
    """
    made = []
    for domain, entity_id, options in entities:
        config = {
            **options["config"],
            "name": options["name"],
            "unique_id": f"zellige_dev_{entity_id.partition('.')[2]}",
            "default_entity_id": entity_id,
        }
        block: dict[str, Any] = {domain: [config]}
        if options.get("triggers"):
            block = {"triggers": options["triggers"], **block}
        made.append(block)
    return made
