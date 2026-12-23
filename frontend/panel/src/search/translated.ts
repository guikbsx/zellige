// The words Home Assistant has for integrations and device classes, in the language of the person
// (developer documentation, « The hass object », loadBackendTranslation; « Integration
// translations », `title` and `entity_component`). Until they arrive, or when they do not, the
// name of the manifest and the identifier of the class stand in.
import type { ReactiveController, ReactiveControllerHost } from 'lit';

import { domainOf } from '@zellige/shared/domains';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

export class Translated implements ReactiveController {
  private asked = '';

  private titles: Localize | undefined;

  private classes: Localize | undefined;

  private copy: { from: Catalog; titles: Localize | undefined; catalog: Catalog } | undefined;

  constructor(private readonly host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostConnected() {}

  /** Asks again only when the language or what there is to name has changed. */
  load(hass: Hass | undefined, catalog: Catalog | undefined) {
    const ask = hass?.loadBackendTranslation;
    if (!ask || !hass?.language || !catalog) return;
    const integrations = catalog.integrations.map((one) => one.domain);
    const domains = [
      ...new Set(catalog.entities.filter((e) => e.device_class).map((e) => domainOf(e.entity_id))),
    ].sort();
    const key = `${hass.language} ${integrations.join()} ${domains.join()}`;
    if (key === this.asked) return;
    this.asked = key;
    void this.fetch(key, ask, integrations, domains);
  }

  /** The catalog with the integrations under their translated names. */
  apply(catalog: Catalog): Catalog {
    const { titles } = this;
    if (this.copy?.from !== catalog || this.copy.titles !== titles) {
      const integrations = catalog.integrations.map((one) => ({
        domain: one.domain,
        name: titles?.(`component.${one.domain}.title`) || one.name,
      }));
      this.copy = { from: catalog, titles, catalog: { ...catalog, integrations } };
    }
    return this.copy.catalog;
  }

  deviceClass(domain: string, deviceClass: string): string {
    const key = `component.${domain}.entity_component.${deviceClass}.name`;
    return this.classes?.(key) || deviceClass;
  }

  private async fetch(
    key: string,
    ask: NonNullable<Hass['loadBackendTranslation']>,
    integrations: string[],
    domains: string[],
  ) {
    try {
      const [titles, classes] = await Promise.all([
        integrations.length ? ask('title', integrations) : undefined,
        domains.length ? ask('entity_component', domains) : undefined,
      ]);
      // A newer question may have been asked while this one was on its way.
      if (key !== this.asked) return;
      this.titles = titles;
      this.classes = classes;
      this.host.requestUpdate();
    } catch {
      // The names that stand in stay.
    }
  }
}
