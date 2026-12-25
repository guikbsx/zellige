"""An invented house of fourteen rooms on two floors, for the development instance.

A fifteenth, "Essais", holds what sets off by hand what happens by itself.

Only data and the small functions that read it, so that a test can check the house
without a running Home Assistant. `load_rich.py` makes it, `rich_history.py` gives it
thirty days of past. Everything is invented: first names, rooms, devices, values.

Each `Item` is one entity and the way to get it, in order of preference: the demo
integration when it makes one a room can hold, else the helpers Home Assistant has
(template, group, switch as X, generic thermostat and hygrostat, local file, local
calendar and to-do), else template entities written in YAML (`rich_essais.py`, which
also holds the switches of the "Essais" room), else the files its configuration API
writes. The devices that do not answer are
entries of the registry that `rich_history.py` writes. The demo's own lights, covers,
climates and the like keep their identifiers and get French names; the helpers'
identifiers are made from their names, as Home Assistant makes them.
"""

from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from typing import Any, Final

from homeassistant.util import slugify

from . import rich_energy, rich_essais

# An action that does nothing: the entity is then optimistic, it keeps the state the
# last service call gave it, which is what a wall tile needs to be tried.
NOOP: Final = [{"delay": {"seconds": 0}}]

FLOORS: Final = {"Rez-de-chaussée": 0, "Étage": 1}
# name: colour, and the names of the entities that wear it.
LABELS: Final = {
    "Ambiance": (
        "amber",
        (
            "Lampe d'appoint du canapé",
            "Lampe de lecture",
            "Spots du plan de travail",
            "Lampe de chevet droite",
            "Guirlande de la terrasse",
        ),
    ),
    "Veille": (
        "teal",
        ("Prise de la télévision", "Prise de la console", "Prise de l'ordinateur"),
    ),
    "Sécurité": ("red", ("Éclairage de l'allée", "Veilleuse du palier")),
}
# name, floor (None: outside), icon. "Salon", "Cuisine" and "Chambre" are the rooms
# a new Home Assistant makes for itself: they are kept, not doubled.
ROOMS: Final = {
    "Entrée": ("Rez-de-chaussée", "mdi:door"),
    "Salon": ("Rez-de-chaussée", "mdi:sofa"),
    "Cuisine": ("Rez-de-chaussée", "mdi:stove"),
    "Bureau": ("Rez-de-chaussée", "mdi:desk"),
    "Buanderie": ("Rez-de-chaussée", "mdi:washing-machine"),
    "Garage": ("Rez-de-chaussée", "mdi:garage"),
    "Cave": ("Rez-de-chaussée", "mdi:stairs-down"),
    "Palier": ("Étage", "mdi:stairs"),
    "Chambre": ("Étage", "mdi:bed-king"),
    "Chambre d'Alix": ("Étage", "mdi:bed"),
    "Chambre de Sam": ("Étage", "mdi:bed-single"),
    "Salle de bain": ("Étage", "mdi:shower"),
    "Jardin": (None, "mdi:flower"),
    "Terrasse": (None, "mdi:table-furniture"),
    # Not a room of a house: what sets off by hand what happens by itself.
    rich_essais.ROOM: (None, "mdi:flask"),
}
# The room of more than twenty devices, the kitchen the proposal has to split into
# two pages, and the room with nothing to propose: a hidden device, a disabled one.
BIG_ROOM: Final = "Salon"
KITCHEN: Final = "Cuisine"
EMPTY_ROOM: Final = "Cave"

State = tuple[str, Mapping[str, Any]]


@dataclass(frozen=True)
class Curve:
    """A value that follows the hour of the day, as a cosine: base + amplitude * cos."""

    base: float
    amplitude: float
    peak: float
    floor: float | None = None
    digits: int = 1

    def at(self, hours: float) -> float:
        """Return the value at this hour of the day (0 to 24, local time)."""
        from math import cos, tau  # noqa: PLC0415 -- only this method needs them

        value = self.base + self.amplitude * cos((hours - self.peak) / 24 * tau)
        if self.floor is not None:
            value = max(self.floor, value)
        return round(value, self.digits)

    def template(self) -> str:
        """Return the template that gives the same value, from `now()`."""
        hours = "now().hour + now().minute / 60"
        phase = f"({hours} - {self.peak}) / 24 * tau"
        wave = f"({self.base} + ({self.amplitude}) * cos({phase}))"
        if self.floor is not None:
            wave = f"[{self.floor}, {wave}] | max"
        return f"{{{{ ({wave}) | round({self.digits}) }}}}"


@dataclass(frozen=True)
class Item:
    """One entity of the house, and how to get it."""

    domain: str
    name: str
    room: str | None = None
    # demo, template, yaml, group, wrap, thermostat, hygrostat, camera, image, local,
    # helper, config or ghost.
    how: str = "template"
    # The identifier the entity has already (demo, config), else made from the name.
    known_id: str | None = None
    # The answers of the helper's form, or what a configuration file holds.
    options: Mapping[str, Any] = field(default_factory=dict)
    # The state it is put in once made, and the one its past ends in.
    state: State | None = None
    # How it was used the last thirty days: a key of `rich_history.PROFILES`, with an
    # optional ":days" after it. Empty: the profile of its domain.
    usage: str = ""
    curve: Curve | None = None
    # A power sensor follows this switch.
    follows: str | None = None
    hidden: bool = False
    disabled: bool = False
    # Made `unavailable` from the start, by its availability template.
    unavailable: bool = False
    # The name of the demo device it joins, as a second entity of it.
    device: str | None = None
    # A device that came a few days ago.
    recent: bool = False
    # The entities a group is made of.
    members: tuple[str, ...] = ()

    @property
    def entity_id(self) -> str:
        """Return the identifier of the entity."""
        if self.known_id:
            return self.known_id
        # An entity of a device carries the name of the device before its own.
        full = f"{self.device} {self.name}" if self.device else self.name
        return f"{self.domain}.{slugify(full)}"

    @property
    def source_id(self) -> str:
        """Return the switch a `wrap` makes its entity of."""
        return f"switch.{slugify(self.name)}"


def demo(entity_id: str, name: str, room: str, **kwargs: Any) -> Item:
    """Return an entity the demo integration makes, put in a room and renamed."""
    domain = entity_id.partition(".")[0]
    return Item(domain, name, room, "demo", known_id=entity_id, **kwargs)


def _tpl(
    domain: str, name: str, room: str | None, form: dict[str, Any], **kw: Any
) -> Item:
    return Item(domain, name, room, "template", options=form, **kw)


ON: Final[State] = ("on", {})
OFF: Final[State] = ("off", {})


def lit(level: int, **extra: Any) -> State:
    """Return a light that is on, at a level from 1 to 255."""
    return ("on", {"brightness": level, **extra})


def shutter(position: int) -> State:
    """Return a cover at a position from 0 (closed) to 100 (open)."""
    return ("open" if position else "closed", {"current_position": position})


def heating(target: float, mode: str = "heat") -> State:
    """Return a climate in this mode, aiming at a temperature."""
    return (mode, {"temperature": target})


def lamp(
    name: str, room: str, state: State = OFF, *, colour: bool = False, **kw: Any
) -> Item:
    """Return a template light that can be dimmed, and coloured if asked."""
    form: dict[str, Any] = {"turn_on": NOOP, "turn_off": NOOP, "set_level": NOOP}
    if colour:
        form["set_hs"] = NOOP
    return _tpl("light", name, room, form, state=state, **kw)


def plug(name: str, room: str, state: State = OFF, **kw: Any) -> Item:
    """Return a template switch."""
    return _tpl("switch", name, room, {}, state=state, **kw)


def blind(name: str, room: str, position: int = 100, **kw: Any) -> Item:
    """Return a template cover that goes to a position."""
    form = {"open_cover": NOOP, "close_cover": NOOP, "set_cover_position": NOOP}
    return _tpl("cover", name, room, form, state=shutter(position), **kw)


def radiator(
    name: str, room: str, sensor: str, target: float = 19.0, **kw: Any
) -> Item:
    """Return a template climate that reads the temperature of the room."""
    form = {
        "hvac_modes": "{{ ['off', 'heat'] }}",
        "set_hvac_mode": NOOP,
        "set_temperature": NOOP,
        "current_temperature": f"{{{{ states('{sensor}') }}}}",
        "temperature_unit": "°C",
        "additional_options": {"min_temperature": 7, "max_temperature": 28},
    }
    return _tpl("climate", name, room, form, state=heating(target), **kw)


def speaker(name: str, room: str, state: State = OFF, **kw: Any) -> Item:
    """Return a template media player that plays, pauses and sets its volume."""
    form = {
        "turn_on": NOOP,
        "turn_off": NOOP,
        "media_play": NOOP,
        "media_pause": NOOP,
        "volume_set": NOOP,
    }
    return _tpl("media_player", name, room, form, state=state, **kw)


def vent(name: str, room: str, state: State = OFF, **kw: Any) -> Item:
    """Return a template fan that has a speed."""
    form = {"turn_on": NOOP, "turn_off": NOOP, "set_percentage": NOOP}
    return _tpl("fan", name, room, form, state=state, **kw)


def temperature(
    name: str, room: str | None, base: float, amplitude: float, peak: float, **kw: Any
) -> Item:
    """Return a temperature sensor that rises and falls with the day."""
    curve = Curve(base, amplitude, peak)
    form = {
        "state": curve.template(),
        "device_class": "temperature",
        "state_class": "measurement",
        "unit_of_measurement": "°C",
    }
    return _tpl("sensor", name, room, form, curve=curve, **kw)


def humidity(
    name: str, room: str | None, base: float, amplitude: float, peak: float, **kw: Any
) -> Item:
    """Return a humidity sensor."""
    curve = Curve(base, amplitude, peak, digits=0)
    form = {
        "state": curve.template(),
        "device_class": "humidity",
        "state_class": "measurement",
        "unit_of_measurement": "%",
    }
    return _tpl("sensor", name, room, form, curve=curve, **kw)


def air(name: str, room: str, base: float, amplitude: float, peak: float) -> Item:
    """Return a carbon dioxide sensor."""
    curve = Curve(base, amplitude, peak, digits=0)
    form = {
        "state": curve.template(),
        "device_class": "carbon_dioxide",
        "state_class": "measurement",
        "unit_of_measurement": "ppm",
    }
    return _tpl("sensor", name, room, form, curve=curve)


def light_level(name: str, room: str, peak: float, top: float) -> Item:
    """Return an illuminance sensor: dark at night, `top` lux at the peak."""
    curve = Curve(-top / 3, top * 4 / 3, peak, floor=0, digits=0)
    form = {
        "state": curve.template(),
        "device_class": "illuminance",
        "state_class": "measurement",
        "unit_of_measurement": "lx",
    }
    return _tpl("sensor", name, room, form, curve=curve)


def power(
    name: str, room: str | None, source: Item, watts: int, standby: int = 2
) -> Item:
    """Return a power sensor that reads `watts` while a switch is on."""
    ripple = "(now().minute % 6) * 9"
    state = (
        f"{{{{ (({watts} + {ripple}) if is_state('{source.entity_id}', 'on') "
        f"else {standby}) | round(0) }}}}"
    )
    form = {
        "state": state,
        "device_class": "power",
        "state_class": "measurement",
        "unit_of_measurement": "W",
    }
    return _tpl(
        "sensor",
        name,
        room,
        form,
        follows=source.entity_id,
        usage=f"power:{watts}:{standby}",
    )


def sensor_of_day(
    name: str, room: str | None, curve: Curve, device_class: str, unit: str, **kw: Any
) -> Item:
    """Return a sensor of any other measure that follows the day."""
    form = {
        "state": curve.template(),
        "device_class": device_class,
        "state_class": "measurement",
        "unit_of_measurement": unit,
    }
    return _tpl("sensor", name, room, form, curve=curve, **kw)


def energy(name: str, kilowatts: float) -> Item:
    """Return a meter that only goes up, at a mean power of `kilowatts`."""
    state = f"{{{{ ((now().timestamp() - 1.7e9) / 3600 * {kilowatts}) | round(2) }}}}"
    form = {
        "state": state,
        "device_class": "energy",
        "state_class": "total_increasing",
        "unit_of_measurement": "kWh",
    }
    return _tpl("sensor", name, None, form, usage=f"energy:{kilowatts}")


def contact(name: str, room: str | None, kind: str, period: int, **kw: Any) -> Item:
    """Return a binary sensor of a door, a window, a motion or a presence."""
    minute = "now().hour * 60 + now().minute"
    states = {
        "door": f"{{{{ 6 <= now().hour < 23 and ({minute}) % {period} < 2 }}}}",
        "window": f"{{{{ 8 <= now().hour < 20 and ({minute}) % {period} < 5 }}}}",
        "motion": (
            f"{{{{ 7 <= now().hour < 23 "
            f"and (now().minute // 3 + now().hour) % {period} == 0 }}}}"
        ),
        "occupancy": "{{ 9 <= now().hour < 18 }}",
        "garage_door": f"{{{{ 7 <= now().hour < 21 and ({minute}) % {period} < 3 }}}}",
        # Safety: never on, as long as nothing happens in the house.
        "smoke": "{{ false }}",
        "moisture": "{{ false }}",
    }
    form = {"state": states[kind], "device_class": kind}
    kw.setdefault("usage", f"contact:{period}")
    return _tpl("binary_sensor", name, room, form, **kw)


def helper(domain: str, name: str, room: str | None, **options: Any) -> Item:
    """Return an `input_*` helper or a timer, made through the WebSocket API."""
    return Item(domain, name, room, "helper", options={"name": name, **options})


def _build() -> list[Item]:
    items: list[Item] = []

    def add(*new: Item | list[Item]) -> None:
        for item in new:
            items.extend(item if isinstance(item, list) else [item])

    add(
        lamp("Applique d'entrée", "Entrée", lit(120), usage="evening"),
        lamp("Spots de l'entrée", "Entrée", OFF, usage="evening"),
        demo(
            "light.entrance_color_white_lights",
            "Ruban d'ambiance de l'entrée",
            "Entrée",
            state=lit(90),
        ),
        _tpl(
            "lock",
            "Porte d'entrée",
            "Entrée",
            {"lock": NOOP, "unlock": NOOP},
            state=("locked", {}),
            usage="lock",
        ),
        demo(
            "alarm_control_panel.security",
            "Alarme de la maison",
            "Entrée",
            state=("disarmed", {}),
        ),
        demo("cover.front_gate", "Portail", "Entrée", state=shutter(0)),
        demo("cover.hall_window", "Volet du hall", "Entrée", state=shutter(100)),
        demo("button.push", "Sonnette", "Entrée"),
        Item(
            "camera",
            "Visiophone",
            "Entrée",
            "camera",
            known_id="camera.visiophone",
            options={"file": "visiophone.png"},
        ),
        Item("siren", "Sirène d'entrée", "Entrée", "wrap", state=OFF, usage="never"),
        temperature("Température de l'entrée", "Entrée", 17.5, 1.0, 15),
        contact("Porte d'entrée ouverte", "Entrée", "door", 97),
        contact("Mouvement dans l'entrée", "Entrée", "motion", 4),
    )

    # The living room: more than twenty devices, to fill several pages and more.
    salon_temp = temperature("Température du salon", "Salon", 20.6, 1.1, 17)
    tv = plug("Prise de la télévision", "Salon", ON, usage="evening")
    console = plug("Prise de la console", "Salon", OFF, usage="weekend")
    corner = (
        lamp("Lampe d'appoint du canapé", "Salon", OFF, usage="evening"),
        plug("Chargeur du canapé", "Salon", ON, usage="always"),
        blind("Store du coin repas", "Salon", 100, usage="shutter"),
    )
    lights = [
        demo(
            "light.ceiling_lights",
            "Plafonnier du salon",
            "Salon",
            state=lit(160),
            usage="busy",
        ),
        demo(
            "light.living_room_rgbww_lights",
            "Lampadaire",
            "Salon",
            state=lit(110),
            usage="evening",
        ),
        lamp("Lampe de lecture", "Salon", OFF, usage="evening"),
        lamp(
            "Bandeau derrière la télévision",
            "Salon",
            lit(70),
            colour=True,
            usage="evening",
        ),
        lamp(
            "Éclairage d'ambiance de la bibliothèque côté fenêtre du salon",
            "Salon",
            OFF,
            usage="never",
        ),
    ]
    add(
        lights,
        Item(
            "light",
            "Toutes les lumières du salon",
            "Salon",
            "group",
            options={"group": "light"},
            members=tuple(light.entity_id for light in lights),
            usage="never",
        ),
        demo(
            "switch.decorative_lights",
            "Guirlande du sapin",
            "Salon",
            state=ON,
            usage="evening",
        ),
        plug(
            "Mode veille du lampadaire",
            "Salon",
            OFF,
            device="Living Room RGBWW Lights",
            usage="never",
        ),
        tv,
        console,
        *corner,
        demo(
            "cover.living_room_window",
            "Volet de la baie vitrée",
            "Salon",
            state=shutter(100),
            usage="shutter",
        ),
        blind("Store du coin lecture", "Salon", 60, usage="shutter"),
        blind("Rideau occultant", "Salon", 100, usage="shutter"),
        demo(
            "climate.heatpump",
            "Pompe à chaleur",
            "Salon",
            state=heating(21.0),
            usage="heating",
        ),
        radiator(
            "Radiateur du salon", "Salon", salon_temp.entity_id, 20.0, usage="heating"
        ),
        demo(
            "fan.living_room_fan",
            "Ventilateur du salon",
            "Salon",
            state=OFF,
            usage="summer",
        ),
        speaker(
            "Enceinte du salon",
            "Salon",
            ("playing", {"volume_level": 0.3}),
            usage="media",
        ),
        speaker("Télévision du salon", "Salon", OFF, usage="media"),
        demo(
            "vacuum.demo_vacuum_0_ground_floor",
            "Aspirateur du rez-de-chaussée",
            "Salon",
            state=("docked", {}),
            usage="weekly",
        ),
        demo(
            "number.volume",
            "Volume de la barre de son",
            "Salon",
            state=("42", {}),
            usage="quiet",
        ),
        helper(
            "input_select",
            "Ambiance du salon",
            "Salon",
            options=["Calme", "Fête", "Lecture"],
        ),
        helper("input_boolean", "Mode cinéma", "Salon"),
        salon_temp,
        humidity("Humidité du salon", "Salon", 47, -4, 17),
        air("CO₂ du salon", "Salon", 520, 240, 21),
        light_level("Luminosité du salon", "Salon", 13, 600),
        power("Puissance de la télévision", "Salon", tv, 110, 1),
        power("Puissance de la console", "Salon", console, 160, 1),
        contact("Fenêtre du salon ouverte", "Salon", "window", 131),
        contact("Mouvement dans le salon", "Salon", "motion", 3),
    )

    # The kitchen: more than a dozen devices, with a coffee maker that shows power.
    cuisine_temp = temperature("Température de la cuisine", "Cuisine", 20.2, 1.4, 18)
    coffee = plug("Cafetière", "Cuisine", OFF, usage="morning")
    oven = plug("Four", "Cuisine", OFF, usage="dinner")
    dishwasher = plug("Lave-vaisselle", "Cuisine", OFF, usage="plug")
    add(
        demo(
            "light.kitchen_lights",
            "Plafonnier de la cuisine",
            "Cuisine",
            state=lit(200),
            usage="busy",
        ),
        lamp("Spots du plan de travail", "Cuisine", lit(180), usage="busy"),
        lamp("Suspensions de l'îlot", "Cuisine", OFF, usage="evening"),
        lamp("Éclairage de la hotte", "Cuisine", OFF, usage="dinner"),
        coffee,
        oven,
        dishwasher,
        plug("Bouilloire", "Cuisine", OFF, usage="morning"),
        plug("Réfrigérateur", "Cuisine", ON, usage="always"),
        plug("Congélateur", "Cuisine", ON, usage="always"),
        demo(
            "cover.kitchen_window",
            "Volet de la fenêtre de cuisine",
            "Cuisine",
            state=shutter(100),
            usage="shutter",
        ),
        blind("Store de la baie", "Cuisine", 100, usage="shutter"),
        demo(
            "climate.ecobee",
            "Chauffage de la cuisine",
            "Cuisine",
            state=("heat_cool", {"target_temp_low": 19.0, "target_temp_high": 24.0}),
            usage="heating",
        ),
        vent("Hotte aspirante", "Cuisine", OFF, usage="dinner"),
        speaker(
            "Enceinte de la cuisine",
            "Cuisine",
            ("playing", {"volume_level": 0.2}),
            usage="media",
        ),
        demo(
            "vacuum.demo_vacuum_1_first_floor",
            "Robot laveur de la cuisine",
            "Cuisine",
            state=("docked", {}),
            usage="weekly",
        ),
        Item(
            "valve",
            "Arrivée d'eau de la cuisine",
            "Cuisine",
            "wrap",
            options={"device_class": "water"},
            state=("open", {}),
            usage="never",
        ),
        demo("select.speed", "Vitesse de la hotte", "Cuisine", usage="quiet"),
        demo("todo.shopping_list", "Liste de courses", "Cuisine"),
        helper("timer", "Minuteur du four", "Cuisine", duration="0:25:00"),
        helper(
            "input_number",
            "Durée de cuisson",
            "Cuisine",
            min=5,
            max=180,
            step=5,
            mode="slider",
            unit_of_measurement="min",
        ),
        _tpl("button", "Lancer un café", "Cuisine", {"press": NOOP}, usage="morning"),
        cuisine_temp,
        humidity("Humidité de la cuisine", "Cuisine", 52, 5, 19),
        air("CO₂ de la cuisine", "Cuisine", 560, 260, 19),
        power("Puissance de la cafetière", "Cuisine", coffee, 900, 1),
        power("Puissance du four", "Cuisine", oven, 2100, 1),
        power("Puissance du lave-vaisselle", "Cuisine", dishwasher, 1300, 1),
        contact("Fenêtre de la cuisine ouverte", "Cuisine", "window", 149),
        contact("Détecteur de fumée de la cuisine", "Cuisine", "smoke", 1),
    )

    bureau_temp = temperature("Température du bureau", "Bureau", 20.8, 1.3, 15)
    computer = plug("Prise de l'ordinateur", "Bureau", ON, usage="workday")
    add(
        demo(
            "light.office_rgbw_lights",
            "Plafonnier du bureau",
            "Bureau",
            state=lit(220),
            usage="workday",
        ),
        lamp("Lampe de bureau", "Bureau", lit(180), usage="workday"),
        computer,
        plug("Imprimante", "Bureau", OFF, usage="rare"),
        demo("switch.ac", "Climatiseur mobile", "Bureau", state=OFF, usage="summer"),
        demo(
            "cover.office_blind",
            "Store du bureau",
            "Bureau",
            state=shutter(70),
            usage="shutter",
        ),
        radiator(
            "Radiateur du bureau",
            "Bureau",
            bureau_temp.entity_id,
            20.0,
            usage="heating",
        ),
        demo(
            "fan.percentage_limited_fan",
            "Ventilateur de bureau",
            "Bureau",
            state=OFF,
            usage="summer",
        ),
        speaker("Enceinte du bureau", "Bureau", OFF, usage="workday"),
        demo(
            "number.temperature_setting",
            "Consigne du bureau",
            "Bureau",
            state=("20", {}),
            usage="quiet",
        ),
        demo("time.time", "Fin de la journée", "Bureau"),
        helper("input_boolean", "Ne pas déranger", "Bureau"),
        helper(
            "input_select",
            "Mode de travail",
            "Bureau",
            options=["Concentration", "Réunion", "Pause"],
        ),
        helper(
            "input_datetime",
            "Heure de la pause",
            "Bureau",
            has_time=True,
            has_date=False,
        ),
        bureau_temp,
        humidity("Humidité du bureau", "Bureau", 44, -3, 15),
        light_level("Luminosité du bureau", "Bureau", 13, 500),
        power("Puissance de l'ordinateur", "Bureau", computer, 140, 3),
        contact("Présence au bureau", "Bureau", "occupancy", 1),
    )

    washer = plug("Lave-linge", "Buanderie", OFF, usage="plug")
    dryer = plug("Sèche-linge", "Buanderie", OFF, usage="plug")
    add(
        lamp("Plafonnier de la buanderie", "Buanderie", OFF, usage="rare"),
        washer,
        dryer,
        demo(
            "water_heater.demo_water_heater",
            "Chauffe-eau",
            "Buanderie",
            state=("eco", {"temperature": 55}),
            usage="heating",
        ),
        demo(
            "fan.preset_only_limited_fan",
            "Ventilation de la buanderie",
            "Buanderie",
            state=ON,
            usage="always",
        ),
        _tpl(
            "button",
            "Lancer le cycle court",
            "Buanderie",
            {"press": NOOP},
            usage="rare",
        ),
        helper("timer", "Fin du cycle", "Buanderie", duration="1:30:00"),
        humidity("Humidité de la buanderie", "Buanderie", 58, 6, 8),
        temperature("Température de la buanderie", "Buanderie", 18.5, 0.8, 14),
        power("Puissance du lave-linge", "Buanderie", washer, 500, 1),
        power("Puissance du sèche-linge", "Buanderie", dryer, 1800, 1),
        contact("Fuite sous le lave-linge", "Buanderie", "moisture", 1),
    )

    charger = plug("Chargeur de la voiture", "Garage", OFF, usage="night")
    add(
        demo(
            "cover.garage_door",
            "Porte de garage",
            "Garage",
            state=shutter(0),
            usage="garage",
        ),
        lamp("Éclairage du garage", "Garage", OFF, usage="rare"),
        contact(
            "Capteur de la porte du côté",
            "Garage",
            "door",
            45,
            unavailable=True,
            usage="unreachable:12",
        ),
        lamp("Éclairage de l'établi", "Garage", OFF, usage="never"),
        charger,
        _tpl(
            "lock",
            "Porte de service du garage",
            "Garage",
            {"lock": NOOP, "unlock": NOOP},
            state=("locked", {}),
            usage="lock",
        ),
        Item(
            "camera",
            "Caméra du garage",
            "Garage",
            "camera",
            known_id="camera.camera_garage",
            options={"file": "camera_garage.png"},
        ),
        _tpl(
            "number",
            "Seuil de charge",
            "Garage",
            {
                "min": 20,
                "max": 100,
                "step": 5,
                "unit_of_measurement": "%",
                "set_value": NOOP,
            },
            state=("80", {}),
            usage="quiet",
        ),
        temperature("Température du garage", "Garage", 12.5, 2.5, 15),
        power("Puissance de la borne de recharge", "Garage", charger, 3600, 1),
        contact("Porte du garage ouverte", "Garage", "garage_door", 211),
    )

    # The cellar: nothing to propose. A device hidden, one disabled, a scene.
    add(
        demo(
            "vacuum.demo_vacuum_3_third_floor",
            "Robot de la cave (masqué)",
            "Cave",
            hidden=True,
            usage="never",
        ),
        demo(
            "vacuum.demo_vacuum_4_fourth_floor",
            "Robot de la cave (désactivé)",
            "Cave",
            disabled=True,
            usage="never",
        ),
        humidity("Humidité de la cave", "Cave", 68, 3, 16),
        demo("binary_sensor.basement_floor_wet", "Fuite à la cave", "Cave"),
    )

    add(
        lamp("Éclairage du palier", "Palier", OFF, usage="evening"),
        lamp("Veilleuse du palier", "Palier", lit(20), usage="night"),
        demo(
            "vacuum.demo_vacuum_2_second_floor",
            "Aspirateur de l'étage",
            "Palier",
            state=("docked", {}),
            usage="weekly",
        ),
        temperature("Température du palier", "Palier", 19.0, 0.8, 16),
        contact("Mouvement du palier", "Palier", "motion", 5),
        contact("Détecteur de fumée du palier", "Palier", "smoke", 1),
    )

    chambre_temp = temperature("Température de la chambre", "Chambre", 18.6, 1.0, 7)
    add(
        demo(
            "light.bed_light",
            "Lampe de chevet gauche",
            "Chambre",
            state=OFF,
            usage="night",
        ),
        plug(
            "Mode nuit de la lampe de chevet",
            "Chambre",
            OFF,
            device="Bed Light",
            usage="night",
        ),
        lamp("Lampe de chevet droite", "Chambre", OFF, usage="night"),
        lamp("Plafonnier de la chambre", "Chambre", OFF, usage="morning"),
        demo(
            "cover.bedroom_curtains",
            "Rideaux de la chambre",
            "Chambre",
            state=shutter(100),
            usage="shutter",
        ),
        blind("Volet de la chambre", "Chambre", 100, usage="shutter"),
        demo(
            "climate.hvac",
            "Climatisation de la chambre",
            "Chambre",
            state=heating(19.0, "cool"),
            usage="summer",
        ),
        demo(
            "fan.ceiling_fan",
            "Ventilateur de plafond",
            "Chambre",
            state=OFF,
            usage="summer",
        ),
        speaker("Enceinte de la chambre", "Chambre", OFF, usage="night"),
        plug("Couverture chauffante", "Chambre", OFF, usage="winter"),
        helper(
            "input_select",
            "Réveil",
            "Chambre",
            options=["Semaine", "Week-end", "Vacances"],
        ),
        chambre_temp,
        humidity("Humidité de la chambre", "Chambre", 49, 3, 7),
        air("CO₂ de la chambre", "Chambre", 600, 320, 4),
    )

    # Alix's room: a name too long for a tile.
    alix_temp = temperature("Température chez Alix", "Chambre d'Alix", 19.2, 1.0, 17)
    add(
        lamp(
            "Lampe de chevet articulée à intensité variable côté fenêtre",
            "Chambre d'Alix",
            lit(60),
            colour=True,
            usage="night",
        ),
        lamp("Guirlande lumineuse d'Alix", "Chambre d'Alix", OFF, usage="evening"),
        blind("Volet d'Alix", "Chambre d'Alix", 100, usage="shutter"),
        radiator(
            "Radiateur d'Alix",
            "Chambre d'Alix",
            alix_temp.entity_id,
            19.0,
            usage="heating",
        ),
        speaker("Enceinte d'Alix", "Chambre d'Alix", OFF, usage="media"),
        plug("Prise du bureau d'Alix", "Chambre d'Alix", ON, usage="workday"),
        _tpl(
            "select",
            "Ambiance lumineuse d'Alix",
            "Chambre d'Alix",
            {"options": "{{ ['Douce', 'Studieuse', 'Nuit'] }}", "select_option": NOOP},
            state=("Douce", {}),
            usage="quiet",
        ),
        alix_temp,
        humidity("Humidité chez Alix", "Chambre d'Alix", 48, 3, 17),
    )

    # Sam's room: a recent lamp, two devices that stopped answering.
    sam_temp = temperature("Température chez Sam", "Chambre de Sam", 19.0, 1.0, 17)
    sam_humidity = humidity("Humidité chez Sam", "Chambre de Sam", 41, 4, 17)
    add(
        lamp("Plafonnier de Sam", "Chambre de Sam", OFF, usage="evening"),
        lamp("Lampe à lave de Sam", "Chambre de Sam", OFF, usage="rare"),
        lamp(
            "Nouvelle lampe LED de Sam",
            "Chambre de Sam",
            lit(150),
            recent=True,
            usage="arrived:3",
        ),
        blind("Volet de Sam", "Chambre de Sam", 100, usage="shutter"),
        speaker(
            "Enceinte de Sam",
            "Chambre de Sam",
            OFF,
            unavailable=True,
            usage="unreachable:6",
        ),
        plug(
            "Console de jeux de Sam",
            "Chambre de Sam",
            OFF,
            unavailable=True,
            usage="unreachable:4",
        ),
        sam_temp,
        sam_humidity,
        plug(
            "Relais du radiateur de Sam",
            "Chambre de Sam",
            None,
            hidden=True,
            usage="never",
        ),
        plug(
            "Relais de l'humidificateur de Sam",
            "Chambre de Sam",
            None,
            hidden=True,
            usage="never",
        ),
        Item(
            "climate",
            "Radiateur de Sam",
            "Chambre de Sam",
            "thermostat",
            options={
                "sensor": sam_temp.entity_id,
                "relay": "switch.relais_du_radiateur_de_sam",
            },
            state=heating(19.5),
            usage="heating",
        ),
        Item(
            "humidifier",
            "Humidificateur de Sam",
            "Chambre de Sam",
            "hygrostat",
            options={
                "sensor": sam_humidity.entity_id,
                "relay": "switch.relais_de_l_humidificateur_de_sam",
            },
            state=("on", {"humidity": 50}),
            usage="night",
        ),
    )

    sdb_temp = temperature(
        "Température de la salle de bain", "Salle de bain", 21.0, 1.6, 7.5
    )
    sdb_humidity = humidity("Humidité de la salle de bain", "Salle de bain", 62, 14, 7)
    towel = plug("Sèche-serviettes", "Salle de bain", OFF, usage="morning")
    add(
        lamp(
            "Éclairage de la salle de bain", "Salle de bain", lit(230), usage="morning"
        ),
        lamp("Miroir lumineux", "Salle de bain", OFF, usage="morning"),
        towel,
        demo(
            "fan.percentage_full_fan",
            "Extracteur d'air",
            "Salle de bain",
            state=OFF,
            usage="morning",
        ),
        demo(
            "water_heater.demo_water_heater_celsius",
            "Chauffe-eau de la salle de bain",
            "Salle de bain",
            state=("eco", {"temperature": 52}),
            usage="heating",
        ),
        radiator(
            "Chauffage de la salle de bain",
            "Salle de bain",
            sdb_temp.entity_id,
            22.0,
            usage="morning",
        ),
        blind("Vasistas", "Salle de bain", 0, usage="rare"),
        sdb_temp,
        sdb_humidity,
        power("Puissance du sèche-serviettes", "Salle de bain", towel, 500, 1),
        contact("Fuite du lavabo", "Salle de bain", "moisture", 1),
    )

    add(
        temperature(
            "Sonde du potager",
            "Jardin",
            12.0,
            5.0,
            15,
            unavailable=True,
            usage="unreachable:9",
        ),
        demo(
            "valve.front_garden",
            "Arrosage de la pelouse avant",
            "Jardin",
            state=("closed", {}),
            usage="watering",
        ),
        demo(
            "valve.back_garden",
            "Arrosage de la pelouse arrière",
            "Jardin",
            state=("closed", {}),
            usage="watering",
        ),
        demo(
            "valve.orchard",
            "Arrosage du verger",
            "Jardin",
            state=("closed", {}),
            usage="watering",
        ),
        demo(
            "valve.trees",
            "Arrosage des arbres",
            "Jardin",
            state=("closed", {}),
            usage="watering",
        ),
        demo("lawn_mower.my_lawn_mower", "Tondeuse", "Jardin", usage="weekly"),
        lamp("Spots du jardin", "Jardin", OFF, usage="evening"),
        lamp("Éclairage de l'allée", "Jardin", lit(140), usage="evening"),
        plug("Pompe du bassin", "Jardin", ON, usage="always"),
        Item(
            "camera",
            "Caméra du jardin",
            "Jardin",
            "camera",
            known_id="camera.camera_jardin",
            options={"file": "camera_jardin.png"},
        ),
        Item("siren", "Sirène du jardin", "Jardin", "wrap", state=OFF, usage="never"),
        demo("weather.demo_weather_north", "Météo du jardin", "Jardin"),
        demo(
            "number.small_range",
            "Débit d'arrosage",
            "Jardin",
            state=("60", {}),
            usage="quiet",
        ),
        temperature("Température du jardin", "Jardin", 10.5, 4.5, 15),
        sensor_of_day(
            "Humidité du sol", "Jardin", Curve(38, -6, 6, digits=0), "moisture", "%"
        ),
        sensor_of_day(
            "Vitesse du vent",
            "Jardin",
            Curve(14, 8, 15, floor=0, digits=0),
            "wind_speed",
            "km/h",
        ),
        demo(
            "binary_sensor.movement_backyard", "Mouvement au fond du jardin", "Jardin"
        ),
    )

    add(
        lamp("Guirlande de la terrasse", "Terrasse", OFF, usage="evening"),
        demo(
            "cover.pergola_roof",
            "Toit de la pergola",
            "Terrasse",
            usage="shutter",
        ),
        blind("Store banne", "Terrasse", 0, usage="summer"),
        plug("Chauffage de la terrasse", "Terrasse", OFF, usage="winter"),
        speaker("Enceinte extérieure", "Terrasse", OFF, usage="summer"),
        temperature("Température de la terrasse", "Terrasse", 11.0, 4.0, 15),
        contact("Pluie sur la terrasse", "Terrasse", "moisture", 1),
    )

    # The house as a whole. The demo makes a calendar and a remote
    # that have no identifier of their own: no room holds them, no name changes.
    add(
        demo("calendar.calendar_1", "Calendar 1", None),
        demo("remote.remote_one", "Remote One", None),
        energy("Énergie consommée par la maison", 0.42),
        sensor_of_day(
            "Production solaire",
            None,
            Curve(0, 3200, 13, floor=0, digits=0),
            "power",
            "W",
        ),
        sensor_of_day(
            "Consommation de la maison",
            None,
            Curve(520, 380, 19, floor=120, digits=0),
            "power",
            "W",
        ),
        temperature("Température extérieure", None, 9.5, 4.0, 15),
        humidity("Humidité extérieure", None, 71, -9, 15),
        sensor_of_day(
            "Pression atmosphérique",
            None,
            Curve(1016, 4, 10, digits=0),
            "atmospheric_pressure",
            "hPa",
        ),
        helper("input_boolean", "Mode invité", None),
        helper("input_boolean", "Vacances", None),
        helper("input_button", "Sonner l'alerte", None),
        helper(
            "input_number",
            "Seuil de chauffe",
            None,
            min=15,
            max=23,
            step=0.5,
            mode="box",
            unit_of_measurement="°C",
        ),
        helper("input_select", "Saison", None, options=["Hiver", "Mi-saison", "Été"]),
        helper(
            "input_datetime", "Départ en vacances", None, has_time=False, has_date=True
        ),
        helper("timer", "Minuteur de l'arrosage", None, duration="0:10:00"),
        Item(
            "weather",
            "Météo de la maison",
            None,
            "template",
            options={
                "condition": "{{ 'sunny' if 8 <= now().hour < 17 else 'clear-night' }}",
                "humidity": "{{ states('sensor.humidite_exterieure') | float(70) }}",
                "temperature": (
                    "{{ states('sensor.temperature_exterieure') | float(10) }}"
                ),
                "temperature_unit": "°C",
            },
        ),
        Item(
            "image",
            "Plan de la maison",
            None,
            "image",
            options={"file": "plan.png"},
        ),
        Item(
            "image",
            "Façade",
            "Entrée",
            "image",
            options={"file": "facade.png"},
        ),
    )
    return items


# A device that does not answer is not made by a flow: it is a registry entry that no
# integration claims, which `rich_history.haunt` writes (a template entity says
# `unknown` at each start, which would hide how long it has been silent).
def yaml_item(
    domain: str,
    name: str,
    room: str | None,
    config: dict[str, Any],
    triggers: list[dict[str, Any]] | None = None,
    state: State | None = None,
) -> Item:
    """Return a template entity written in YAML, which keeps what it is told."""
    options = {"name": name, "config": config, "triggers": triggers}
    return Item(domain, name, room, "yaml", options=options, state=state, usage="never")


# What the YAML entities are told once made; the others say what their template does.
_YAML_STATES: Final[dict[str, State]] = {
    "Réglette de la cuisine": lit(180, color_temp_kelvin=3000),
    "Lampe d'ambiance du bureau": lit(120, xy_color=[0.5, 0.4]),
    "Globe de couleur": lit(160, rgb_color=[200, 80, 220]),
    "Ruban LED de la télévision": lit(140, hs_color=[30, 80], effect="candle"),
    "Guirlande segment 1": lit(200, xy_color=[0.68, 0.31]),
    "Guirlande segment 2": lit(160, xy_color=[0.55, 0.41]),
    "Guirlande segment 3": lit(120, xy_color=[0.17, 0.7]),
    "Guirlande segment 4": lit(90, xy_color=[0.15, 0.06]),
    "Guirlande segment 5": OFF,
    "Néon de la buanderie": OFF,
    "Brise-soleil du bureau": shutter(60),
    "Store banne du balcon": shutter(0),
    "Rideau du salon": shutter(45),
    "Fenêtre de toit": shutter(0),
    "Volet à deux vitesses": shutter(70),
    "Porte de l'atelier": shutter(0),
    "Volet du cellier sans position": shutter(0),
    "Climatisation du salon": (
        "cool",
        {
            "temperature": 22.0,
            "humidity": 50,
            "fan_mode": "auto",
            "swing_mode": "off",
            "swing_horizontal_mode": "center",
            "preset_mode": "comfort",
        },
    ),
    "Convecteur sans consigne": ("heat", {}),
    "Ballon sans consigne": ("eco", {}),
    "Portillon à loquet": ("locked", {}),
    # Any four digits: the template does not check them.
    "Serrure à code": ("locked", {"code": "0000"}),
    "Alarme sans code": ("disarmed", {}),
    "Alarme à deux modes avec code": ("disarmed", {"code": "0000"}),
    "Ampli du salon": (
        "playing",
        {
            "volume_level": 0.35,
            "is_volume_muted": False,
            "source": "Platine",
            "sound_mode": "Stéréo",
            "shuffle": False,
            "repeat": "off",
        },
    ),
}


def _settings(device: str) -> list[Item]:
    """Return the settings and measures a real appliance has beside its switch."""

    def add(domain: str, name: str, form: dict[str, Any], **kw: Any) -> Item:
        return _tpl(domain, name, None, form, device=device, usage="never", **kw)

    if device == "Living Room RGBWW Lights":
        return [
            add(
                "number",
                "Vitesse de l'effet",
                {"min": 0, "max": 255, "step": 1, "set_value": NOOP},
                state=("128", {}),
            ),
            add(
                "select",
                "Palette de l'effet",
                {
                    "options": "{{ ['Océan', 'Forêt', 'Lave', 'Arc-en-ciel'] }}",
                    "select_option": NOOP,
                },
                state=("Océan", {}),
            ),
            add("switch", "Sens inversé de l'effet", {}, state=OFF),
            add(
                "button",
                "Redémarrer le ruban",
                {"press": NOOP, "device_class": "restart"},
            ),
        ]
    if device == "Decorative Lights":
        return [
            add(
                "select",
                "Au retour du courant",
                {
                    "options": "{{ ['éteinte', 'allumée', 'comme avant'] }}",
                    "select_option": NOOP,
                },
                state=("comme avant", {}),
            ),
            add("switch", "Verrou enfant", {}, state=OFF),
            *(
                add(
                    "sensor",
                    name,
                    {
                        "state": f"{{{{ {value} }}}}",
                        "device_class": kind,
                        "state_class": "measurement",
                        "unit_of_measurement": unit,
                    },
                )
                for name, value, kind, unit in (
                    ("Tension de la prise", 231, "voltage", "V"),
                    ("Courant de la prise", 0.12, "current", "A"),
                    ("Puissance de la prise", 27, "power", "W"),
                )
            ),
        ]
    return [
        *(
            add(
                "sensor",
                name,
                {"state": f"{{{{ {value} }}}}", "unit_of_measurement": "%"},
            )
            for name, value in (
                ("Filtre restant", 64),
                ("Brosse principale restante", 41),
                ("Brosse latérale restante", 8),
                ("Capteurs à nettoyer dans", 55),
            )
        ),
        add("button", "Remettre le filtre à neuf", {"press": NOOP}),
    ]


def _trials() -> list[Item]:
    """Return what the Essais room and the rarer features add to the house."""
    items: list[Item] = [
        yaml_item(domain, name, room, config, triggers, _YAML_STATES.get(name))
        for domain, name, room, config, triggers in rich_essais.TEMPLATES
    ]
    segments = tuple(f"light.guirlande_segment_{n}" for n in range(1, 6))
    items.append(
        Item(
            "light",
            "Guirlande à segments",
            "Terrasse",
            "group",
            options={"group": "light"},
            members=segments,
            usage="never",
        )
    )
    for switch, *_rest in rich_essais.TRIGGERS:
        items.append(helper("input_boolean", switch, rich_essais.ROOM))
    items.append(helper("input_boolean", rich_essais.MUTE_SENSORS, rich_essais.ROOM))
    items.append(
        replace(
            helper(
                "input_select",
                "Situation énergie",
                rich_essais.ROOM,
                options=list(rich_energy.SITUATIONS),
            ),
            state=(next(iter(rich_energy.SITUATIONS)), {}),
        )
    )
    items.extend(
        replace(
            helper(
                "input_select",
                rich_essais.whereabouts(person),
                rich_essais.ROOM,
                options=list(rich_essais.PLACES),
            ),
            state=("Travail" if person == "Camille" else "Maison", {}),
        )
        for person in rich_essais.PEOPLE
    )
    for name, low, high, step, value, unit in (
        ("Essai : température", 5, 35, 0.5, "20", "°C"),
        ("Essai : humidité", 0, 100, 1, "72", "%"),
        ("Essai : CO₂", 400, 2500, 10, "1240", "ppm"),
    ):
        items.append(
            replace(
                helper(
                    "input_number",
                    name,
                    rich_essais.ROOM,
                    min=low,
                    max=high,
                    step=step,
                    mode="slider",
                    unit_of_measurement=unit,
                ),
                state=(value, {}),
            )
        )
    items += [
        helper("timer", "Minuteur des pâtes", "Cuisine", duration="0:09:00"),
        helper("timer", "Minuteur du thé", "Cuisine", duration="0:04:00"),
        helper("counter", "Cafés du jour", "Cuisine", initial=0, step=1),
        helper("counter", "Lessives du mois", "Buanderie", initial=0, step=1),
        helper(
            "input_select",
            "Programme du lave-linge",
            "Buanderie",
            options=[
                "Coton 40",
                "Coton 60",
                "Synthétique",
                "Délicat",
                "Laine",
                "Rapide 15 min",
                "Rinçage",
                "Essorage",
            ],
        ),
        helper(
            "input_datetime",
            "Coucher des enfants",
            "Chambre d'Alix",
            has_time=True,
            has_date=True,
        ),
        *(
            plug(
                f"Multiprise du bureau, prise {n}",
                "Bureau",
                ON if n <= 3 else OFF,
                usage="never",
            )
            for n in range(1, 8)
        ),
        Item(
            "valve",
            "Arrivée de gaz",
            "Cuisine",
            "wrap",
            options={"device_class": "gas"},
            state=("open", {}),
            usage="never",
        ),
        Item("todo", "Travaux", None, "local", options={"handler": "local_todo"}),
        Item(
            "calendar", "Famille", None, "local", options={"handler": "local_calendar"}
        ),
        *_settings("Living Room RGBWW Lights"),
        *_settings("Decorative Lights"),
        *_settings("Demo vacuum 0 ground floor"),
        demo("lock.openable_lock", "Serrure de la remise", "Jardin"),
        demo("lock.poorly_installed_door", "Porte qui coince", "Buanderie"),
        demo("siren.siren_with_all_features", "Sirène réglable", "Garage", state=OFF),
        demo("humidifier.humidifier", "Humidificateur du salon", "Salon"),
        demo("humidifier.dehumidifier", "Déshumidificateur", "Buanderie"),
        demo("humidifier.hygrostat", "Hygrostat du bureau", "Bureau"),
        demo("weather.demo_weather_south", "Météo du littoral", "Jardin"),
        demo(
            "update.demo_update_with_progress",
            "Mise à jour de la box",
            "Bureau",
        ),
        demo(
            "update.demo_update_with_decimal_progress",
            "Mise à jour de la passerelle",
            "Bureau",
        ),
        demo(
            "update.demo_living_room_bulb_update",
            "Mise à jour du lampadaire",
            "Salon",
        ),
        demo("update.demo_add_on", "Mise à jour du module", "Bureau"),
        demo("update.demo_update_no_install", "Mise à jour à la main", "Bureau"),
        demo("update.demo_no_update", "Déjà à jour", "Bureau"),
    ]
    # The demo gives these no identifier of their own: no room holds them.
    items += [
        demo(f"{entity}", name, None)
        for entity, name in (
            ("media_player.walkman", "Walkman"),
            ("media_player.kitchen", "Kitchen"),
            ("media_player.living_room", "Living Room"),
            ("media_player.lounge_room", "Lounge room"),
            ("media_player.browse", "Browse"),
            ("media_player.group", "Group"),
            ("camera.demo_camera", "Demo camera"),
            ("calendar.calendar_2", "Calendar 2"),
        )
    ]
    return items


ITEMS: Final[tuple[Item, ...]] = tuple(
    replace(item, how="ghost") if item.unavailable else item
    for item in (*_build(), *_trials())
)


def _by_name() -> dict[str, Item]:
    return {item.name: item for item in ITEMS}


BY_NAME: Final = _by_name()


def eid(name: str) -> str:
    """Return the identifier of the item that has this name."""
    return BY_NAME[name].entity_id


def in_room(room: str, *domains: str) -> list[str]:
    """Return the identifiers of what a room holds, of these domains."""
    return [
        item.entity_id
        for item in ITEMS
        if item.room == room and (not domains or item.domain in domains)
    ]


def _configurations() -> list[Item]:
    """Return the scenes, scripts and automations, the same every time."""
    everywhere = [item.entity_id for item in ITEMS if item.domain == "light"]
    covers = [item.entity_id for item in ITEMS if item.domain == "cover" and item.room]

    def scene(name: str, room: str | None, entities: dict[str, dict[str, Any]]) -> Item:
        return Item(
            "scene", name, room, "config", options={"name": name, "entities": entities}
        )

    def script(name: str, room: str | None, sequence: list[dict[str, Any]]) -> Item:
        return Item(
            "script",
            name,
            room,
            "config",
            options={"alias": name, "sequence": sequence},
        )

    def act(action: str, *entity_ids: str, **data: Any) -> dict[str, Any]:
        step: dict[str, Any] = {
            "action": action,
            "target": {"entity_id": list(entity_ids)},
        }
        if data:
            step["data"] = data
        return step

    def automation(
        name: str,
        room: str | None,
        trigger: dict[str, Any],
        actions: list[dict[str, Any]],
    ) -> Item:
        body = {
            "alias": name,
            "triggers": [trigger],
            "actions": actions,
            "mode": "single",
        }
        return Item("automation", name, room, "config", options=body)

    return [
        scene(
            "Cinéma",
            "Salon",
            {
                eid("Lampadaire"): {"state": "off"},
                "light.ceiling_lights": {"state": "on", "brightness": 40},
                eid("Rideau occultant"): {"state": "closed"},
                eid("Télévision du salon"): {"state": "on"},
            },
        ),
        scene(
            "Dîner",
            "Cuisine",
            {
                "light.kitchen_lights": {"state": "on", "brightness": 120},
                eid("Suspensions de l'îlot"): {"state": "on", "brightness": 200},
                eid("Enceinte de la cuisine"): {"state": "on"},
            },
        ),
        scene(
            "Ventilation de la cave",
            "Cave",
            {"fan.preset_only_limited_fan": {"state": "on"}},
        ),
        scene(
            "Nuit",
            "Chambre",
            {
                eid("Plafonnier de la chambre"): {"state": "off"},
                "light.bed_light": {"state": "off"},
                eid("Volet de la chambre"): {"state": "closed"},
            },
        ),
        scene(
            "Soirée entre amis",
            None,
            {
                "light.living_room_rgbww_lights": {"state": "on", "brightness": 255},
                eid("Enceinte du salon"): {"state": "on"},
                eid("Guirlande de la terrasse"): {"state": "on"},
            },
        ),
        scene("Départ", None, {entity: {"state": "off"} for entity in everywhere[:6]}),
        scene(
            "Retour à la maison",
            None,
            {
                eid("Applique d'entrée"): {"state": "on", "brightness": 200},
                eid("Porte d'entrée"): {"state": "unlocked"},
            },
        ),
        script(
            "Éteindre le salon",
            "Salon",
            [act("light.turn_off", *in_room("Salon", "light"))],
        ),
        script(
            "Lancer le lave-vaisselle",
            "Cuisine",
            [act("switch.turn_on", eid("Lave-vaisselle"))],
        ),
        script(
            "Bonne nuit",
            "Chambre",
            [
                act("light.turn_off", *in_room("Chambre", "light")),
                act("cover.close_cover", eid("Volet de la chambre")),
            ],
        ),
        script(
            "Arroser le jardin",
            "Jardin",
            [
                act("valve.open_valve", "valve.front_garden"),
                {"delay": {"seconds": 5}},
                act("valve.close_valve", "valve.front_garden"),
            ],
        ),
        script("Tout éteindre", None, [act("light.turn_off", *everywhere)]),
        script("Fermer tous les volets", None, [act("cover.close_cover", *covers)]),
        script(
            "Mode vacances",
            None,
            [
                act("input_boolean.turn_on", eid("Vacances")),
                act("light.turn_off", *everywhere),
            ],
        ),
        script(
            "Sonner à la porte",
            rich_essais.ROOM,
            [{"event": rich_essais.DOORBELL_EVENT}],
        ),
        script(
            "Pâtes : lancer 3 minutes",
            rich_essais.ROOM,
            [act("timer.start", eid("Minuteur des pâtes"), duration="0:03:00")],
        ),
        script(
            "Thé : lancer 20 secondes",
            rich_essais.ROOM,
            [act("timer.start", eid("Minuteur du thé"), duration="0:00:20")],
        ),
        script(
            "Pâtes : mettre en pause",
            rich_essais.ROOM,
            [act("timer.pause", eid("Minuteur des pâtes"))],
        ),
        script(
            "Déclencher l'alarme",
            rich_essais.ROOM,
            [act("alarm_control_panel.alarm_trigger", eid("Alarme sans code"))],
        ),
        script(
            "Faire sonner la sirène",
            rich_essais.ROOM,
            [act("siren.turn_on", "siren.siren_with_all_features")],
        ),
        script(
            "Tout remettre au calme",
            rich_essais.ROOM,
            [
                act(
                    "input_boolean.turn_off",
                    *in_room(rich_essais.ROOM, "input_boolean"),
                ),
                act(
                    "timer.cancel",
                    eid("Minuteur des pâtes"),
                    eid("Minuteur du thé"),
                ),
                act("alarm_control_panel.alarm_disarm", eid("Alarme sans code")),
                act("siren.turn_off", "siren.siren_with_all_features"),
                act(
                    "input_select.select_option",
                    eid("Situation énergie"),
                    option=next(iter(rich_energy.SITUATIONS)),
                ),
                *(
                    act(
                        "input_select.select_option",
                        eid(rich_essais.whereabouts(person)),
                        option="Maison",
                    )
                    for person in rich_essais.PEOPLE
                ),
            ],
        ),
        automation(
            "Volets du soir",
            None,
            {"trigger": "time", "at": "19:30:00"},
            [act("cover.close_cover", *covers)],
        ),
        automation(
            "Lumière de l'entrée au mouvement",
            "Entrée",
            {
                "trigger": "state",
                "entity_id": eid("Mouvement dans l'entrée"),
                "to": "on",
            },
            [
                act("light.turn_on", eid("Applique d'entrée")),
                {"delay": {"minutes": 3}},
                act("light.turn_off", eid("Applique d'entrée")),
            ],
        ),
        automation(
            "Chauffage de la salle de bain le matin",
            "Salle de bain",
            {"trigger": "time", "at": "06:30:00"},
            [
                act(
                    "climate.set_temperature",
                    eid("Chauffage de la salle de bain"),
                    temperature=22,
                )
            ],
        ),
        automation(
            "Alerte fumée",
            None,
            {
                "trigger": "state",
                "entity_id": [
                    eid("Détecteur de fumée du palier"),
                    eid("Détecteur de fumée de la cuisine"),
                ],
                "to": "on",
            },
            [
                {
                    "action": "persistent_notification.create",
                    "data": {"message": "Smoke detected."},
                }
            ],
        ),
    ]


CONFIGURATIONS: Final[tuple[Item, ...]] = tuple(_configurations())
EVERYTHING: Final[tuple[Item, ...]] = (*ITEMS, *CONFIGURATIONS)
BY_NAME.update({item.name: item for item in CONFIGURATIONS})


def entity_ids(item: Item) -> list[str]:
    """Return every entity the item makes: a wrapped switch makes two."""
    return [item.entity_id, item.source_id] if item.how == "wrap" else [item.entity_id]


def all_entity_ids() -> list[str]:
    """Return every entity of the house, in the order of the table."""
    return [entity for item in EVERYTHING for entity in entity_ids(item)]


def made_entity_ids() -> list[str]:
    """Return the entities the loader makes: the demo's are there already."""
    return [
        entity
        for item in EVERYTHING
        if item.how not in ("demo", "ghost")
        for entity in entity_ids(item)
    ]


def flows(
    item: Item, *, address: str, assets: str, device_id: str | None = None
) -> list[tuple[str, list[dict[str, Any]]]]:
    """Return the config flows that make the item: a handler and its answers.

    `address` is where the Home Assistant listens, `assets` the folder the pictures of
    the cameras are in, `device_id` the demo device the item joins, if it does.
    """
    name = item.name
    extra: dict[str, Any] = {}
    if device_id:
        extra["device_id"] = device_id

    def template(domain: str, form: dict[str, Any]) -> tuple[str, list[dict[str, Any]]]:
        return "template", [{"next_step_id": domain}, {"name": name, **form, **extra}]

    match item.how:
        case "template":
            return [template(item.domain, dict(item.options))]
        case "image":
            url = f"{address}/local/zellige-dev/{item.options['file']}"
            return [template("image", {"url": url, "verify_ssl": True})]
        case "group":
            form = {"name": name, "entities": list(item.members), "hide_members": False}
            if item.domain in ("light", "switch", "binary_sensor", "fan"):
                form["all"] = False
            return [("group", [{"next_step_id": item.domain}, form])]
        case "wrap":
            source = template("switch", {})
            wrap = {
                "entity_id": item.source_id,
                "invert": False,
                "target_domain": item.domain,
            }
            return [source, ("switch_as_x", [wrap])]
        case "thermostat":
            form = {
                "name": name,
                "ac_mode": False,
                "target_sensor": item.options["sensor"],
                "heater": item.options["relay"],
                "cold_tolerance": 0.3,
                "hot_tolerance": 0.3,
                "min_temp": 7,
                "max_temp": 28,
                "precision": "0.1",
                "target_temp_step": "0.5",
            }
            return [("generic_thermostat", [form, {}])]
        case "hygrostat":
            form = {
                "name": name,
                "device_class": "humidifier",
                "target_sensor": item.options["sensor"],
                "humidifier": item.options["relay"],
                "dry_tolerance": 3,
                "wet_tolerance": 3,
            }
            return [("generic_hygrostat", [form])]
        case "camera":
            return [("local_file", [{"file_path": f"{assets}/{item.options['file']}"}])]
        case "local":
            handler = item.options["handler"]
            field = "todo_list_name" if handler == "local_todo" else "calendar_name"
            return [(handler, [{field: name}])]
    msg = f"{item.entity_id} is not made by a flow"
    raise ValueError(msg)


def calls(item: Item) -> list[tuple[str, str, dict[str, Any]]]:
    """Return the service calls that put an entity in its state."""
    if item.state is None:
        return []
    state, attributes = item.state
    domain = item.domain
    on_off = [(domain, "turn_on" if state == "on" else "turn_off", {})]
    match domain:
        case "light":
            if state == "off":
                return on_off
            return [("light", "turn_on", dict(attributes))]
        case "switch" | "siren":
            return on_off
        case "fan":
            if state == "off":
                return on_off
            return [
                ("fan", "turn_on", {}),
                *(
                    [
                        (
                            "fan",
                            "set_percentage",
                            {"percentage": attributes["percentage"]},
                        )
                    ]
                    if "percentage" in attributes
                    else []
                ),
            ]
        case "cover":
            position = attributes.get("current_position")
            if position in (0, 100):
                return [("cover", "close_cover" if position == 0 else "open_cover", {})]
            return [("cover", "set_cover_position", {"position": position})]
        case "valve":
            return [("valve", "open_valve" if state == "open" else "close_valve", {})]
        case "lock":
            action = "lock" if state == "locked" else "unlock"
            return [("lock", action, dict(attributes))]
        case "climate":
            steps: list[tuple[str, str, dict[str, Any]]] = [
                ("climate", "set_hvac_mode", {"hvac_mode": state})
            ]
            setpoints = ("temperature", "target_temp_low", "target_temp_high")
            aims = {k: v for k, v in attributes.items() if k in setpoints}
            if aims:
                steps.append(("climate", "set_temperature", aims))
            steps.extend(
                ("climate", f"set_{key}", {key: value})
                for key, value in attributes.items()
                if key not in setpoints
            )
            return steps
        case "water_heater":
            steps = [("water_heater", "set_operation_mode", {"operation_mode": state})]
            if attributes:
                steps.append(("water_heater", "set_temperature", dict(attributes)))
            return steps
        case "alarm_control_panel" if item.how == "yaml":
            return [("alarm_control_panel", "alarm_disarm", dict(attributes))]
        case "input_select":
            return [("input_select", "select_option", {"option": state})]
        case "input_number":
            return [("input_number", "set_value", {"value": float(state)})]
        case "humidifier":
            return [
                ("humidifier", "turn_on", {}),
                ("humidifier", "set_humidity", {"humidity": attributes["humidity"]}),
            ]
        case "media_player":
            if state == "off":
                return on_off
            steps = [("media_player", "turn_on", {})]
            if state == "playing":
                steps.append(("media_player", "media_play", {}))
            services = {
                "volume_level": "volume_set",
                "source": "select_source",
                "sound_mode": "select_sound_mode",
                "is_volume_muted": "volume_mute",
                "shuffle": "shuffle_set",
                "repeat": "repeat_set",
            }
            steps.extend(
                ("media_player", services[key], {key: value})
                for key, value in attributes.items()
            )
            return steps
        case "number":
            return [("number", "set_value", {"value": float(state)})]
        case "select":
            return [("select", "select_option", {"option": state})]
    return []


def assets() -> tuple[str, ...]:
    """Return the names of the pictures the cameras and the images show."""
    return (
        "visiophone.png",
        "camera_garage.png",
        "camera_jardin.png",
        "plan.png",
        "facade.png",
    )


# The light of a ceiling that was taken down: a tile still shows it, nothing answers.
GONE_TILE: Final = "light.ancienne_suspension"
COLUMNS: Final = 4
ROWS: Final = 3
CELLS: Final = {"small": (1, 1), "medium": (2, 1), "large": (2, 2)}
LIGHTS_OFF: Final = "lights_off"


def pack(wanted: list[tuple[str, str]]) -> list[dict[str, Any]]:
    """Lay tiles out on pages of four columns by three rows, first place that fits.

    Each tile is a reference (an entity, or `lights_off`) and a size. Returns the pages,
    as the layout document writes them.
    """
    pages: list[list[dict[str, Any]]] = []
    taken: list[set[tuple[int, int]]] = []
    for reference, size in wanted:
        width, height = CELLS[size]
        for index in range(len(pages) + 1):
            if index == len(pages):
                pages.append([])
                taken.append(set())
            spot = next(
                (
                    (col, row)
                    for row in range(ROWS - height + 1)
                    for col in range(COLUMNS - width + 1)
                    if not {
                        (col + x, row + y) for x in range(width) for y in range(height)
                    }
                    & taken[index]
                ),
                None,
            )
            if spot is None:
                continue
            col, row = spot
            taken[index] |= {
                (col + x, row + y) for x in range(width) for y in range(height)
            }
            tile: dict[str, Any] = {"col": col, "row": row, "size": size}
            if reference == LIGHTS_OFF:
                tile["kind"] = LIGHTS_OFF
            else:
                tile |= {"kind": "entity", "entity_id": reference}
            pages[index].append(tile)
            break
    return [{"tiles": tiles} for tiles in pages]


def _screen(
    key: str,
    room: str,
    mode: str,
    header: tuple[str | None, str | None, str | None],
    wanted: list[tuple[str, str]],
) -> dict[str, Any]:
    temperature, humidity, third = header
    return {
        "id": key,
        "name": room,
        "area_id": slugify(room),
        "mode": mode,
        "header": {"temperature": temperature, "humidity": humidity, "third": third},
        "pages": pack(wanted),
    }


def layout() -> dict[str, Any]:
    """Return the screens of the house: five rooms and Essais, nine without."""
    salon = _screen(
        "salon",
        "Salon",
        "light",
        (eid("Température du salon"), eid("Humidité du salon"), eid("CO₂ du salon")),
        [
            ("light.ceiling_lights", "large"),
            ("climate.heatpump", "medium"),
            ("light.living_room_rgbww_lights", "small"),
            (eid("Lampe de lecture"), "small"),
            (LIGHTS_OFF, "small"),
            (eid("Enceinte du salon"), "medium"),
            (eid("Bandeau derrière la télévision"), "medium"),
            ("switch.decorative_lights", "small"),
            ("cover.living_room_window", "medium"),
            (eid("Store du coin lecture"), "medium"),
            (eid("Radiateur du salon"), "medium"),
            (eid("Télévision du salon"), "medium"),
            ("vacuum.demo_vacuum_0_ground_floor", "small"),
            ("fan.living_room_fan", "small"),
            (eid("Cinéma"), "small"),
            (eid("Éteindre le salon"), "small"),
            (eid("Mode cinéma"), "small"),
            (eid("Ambiance du salon"), "medium"),
            # A tile whose device has been removed: the editor suggests to drop it.
            (GONE_TILE, "small"),
        ],
    )
    chambre = _screen(
        "chambre",
        "Chambre",
        "dark",
        (
            eid("Température de la chambre"),
            eid("Humidité de la chambre"),
            eid("CO₂ de la chambre"),
        ),
        [
            ("light.bed_light", "medium"),
            (eid("Lampe de chevet droite"), "medium"),
            (eid("Plafonnier de la chambre"), "small"),
            (LIGHTS_OFF, "small"),
            ("climate.hvac", "large"),
            (eid("Volet de la chambre"), "medium"),
            ("cover.bedroom_curtains", "medium"),
            ("fan.ceiling_fan", "small"),
            (eid("Nuit"), "small"),
            (eid("Bonne nuit"), "small"),
            (eid("Réveil"), "medium"),
        ],
    )
    entree = _screen(
        "entree",
        "Entrée",
        "auto",
        (eid("Température de l'entrée"), None, None),
        [
            (eid("Porte d'entrée"), "medium"),
            ("alarm_control_panel.security", "medium"),
            (eid("Applique d'entrée"), "medium"),
            ("cover.front_gate", "medium"),
            (eid("Spots de l'entrée"), "small"),
            (eid("Visiophone"), "small"),
            ("button.push", "small"),
            (LIGHTS_OFF, "small"),
        ],
    )
    jardin = _screen(
        "jardin",
        "Jardin",
        "auto",
        (eid("Température du jardin"), None, None),
        [
            ("valve.front_garden", "medium"),
            ("valve.back_garden", "medium"),
            ("valve.orchard", "small"),
            ("valve.trees", "small"),
            ("lawn_mower.my_lawn_mower", "medium"),
            (eid("Spots du jardin"), "small"),
            (eid("Éclairage de l'allée"), "small"),
            (eid("Pompe du bassin"), "small"),
            (eid("Caméra du jardin"), "small"),
            (eid("Arroser le jardin"), "small"),
            ("weather.demo_weather_north", "medium"),
        ],
    )
    # Two of its devices have not answered for days, a lamp came three days ago and is
    # on no tile: what the editor suggests to look at.
    sam = _screen(
        "sam",
        "Chambre de Sam",
        "dark",
        (eid("Température chez Sam"), eid("Humidité chez Sam"), None),
        [
            (eid("Plafonnier de Sam"), "small"),
            (eid("Lampe à lave de Sam"), "small"),
            (eid("Volet de Sam"), "medium"),
            (eid("Enceinte de Sam"), "medium"),
            (eid("Console de jeux de Sam"), "small"),
            (eid("Radiateur de Sam"), "medium"),
            (eid("Humidificateur de Sam"), "medium"),
        ],
    )
    essais = _screen(
        "essais",
        rich_essais.ROOM,
        "auto",
        (eid("Température d'essai"), eid("Humidité d'essai"), eid("CO₂ d'essai")),
        [
            *((eid(switch), "small") for switch, *_rest in rich_essais.TRIGGERS),
            (eid(rich_essais.MUTE_SENSORS), "small"),
            (eid("Sonner à la porte"), "small"),
            (eid("Pâtes : lancer 3 minutes"), "small"),
            (eid("Thé : lancer 20 secondes"), "small"),
            (eid("Pâtes : mettre en pause"), "small"),
            (eid("Déclencher l'alarme"), "small"),
            (eid("Faire sonner la sirène"), "small"),
            (eid("Tout remettre au calme"), "small"),
            (eid("Situation énergie"), "medium"),
            *(
                (eid(rich_essais.whereabouts(person)), "medium")
                for person in rich_essais.PEOPLE
            ),
            (eid("Essai : température"), "medium"),
            (eid("Essai : humidité"), "medium"),
            (eid("Essai : CO₂"), "medium"),
        ],
    )
    link = {"size": "medium", "kind": "screen"}
    return {
        "screens": [salon, chambre, entree, jardin, sam, essais],
        "home": {
            "weather": eid("Météo de la maison"),
            "tiles": [
                {
                    "col": 0,
                    "row": 0,
                    **link,
                    "screen_id": "salon",
                    "icon": "room-living",
                },
                {
                    "col": 2,
                    "row": 0,
                    **link,
                    "screen_id": "chambre",
                    "icon": "room-bedroom",
                },
                {
                    "col": 0,
                    "row": 1,
                    **link,
                    "screen_id": "entree",
                    "icon": "room-entrance",
                },
                {
                    "col": 2,
                    "row": 1,
                    **link,
                    "screen_id": "jardin",
                    "icon": "room-terrace",
                },
                {
                    "col": 0,
                    "row": 2,
                    "size": "small",
                    "kind": "entity",
                    "entity_id": eid("Tout éteindre"),
                },
                {
                    "col": 1,
                    "row": 2,
                    "size": "small",
                    "kind": "entity",
                    "entity_id": eid("Fermer tous les volets"),
                },
                {
                    "col": 2,
                    "row": 2,
                    "size": "small",
                    "kind": "screen",
                    "screen_id": "sam",
                    "icon": "room-baby",
                },
                {"col": 3, "row": 2, "size": "small", "kind": LIGHTS_OFF},
            ],
        },
    }
