# Contrat : `zellige/catalog/subscribe`

La commande, ses droits (administrateurs) et son rythme ne changent pas (specs/003-editor/contracts/websocket.md). L'événement gagne des champs ; aucun ne disparaît, et un éditeur 0.4.0 resté ouvert les ignore.

```ts
interface Catalog {
  areas: Array<{ id: string; name: string; floor_id: string | null }>; // ordre : par nom, comme aujourd'hui
  floors: Array<{ id: string; name: string }>;                         // ordre de Home Assistant
  labels: Array<{ id: string; name: string; color: string | null }>;   // par nom
  integrations: Array<{ domain: string; name: string }>;               // par nom
  entities: Array<CatalogEntity & {
    platform: string | null;
    device_class: string | null;
    labels: string[];                                                  // triées
  }>;
  sensors: CatalogSensor[];
}
```

Le catalogue est renvoyé quand changent aussi les étages et les étiquettes, avec la même attente d'une seconde.
