// The script of the wall, the very one its panel loads: same address, same fingerprint, which
// the integration puts in the address of this script (card.py).

export function wallAddress(own: string): string {
  const address = new URL(own);
  const fingerprint = address.searchParams.get('wall') ?? '';
  address.pathname = address.pathname.replace(/card\/[^/]+$/, 'wall/zellige-wall.js');
  address.search = `?v=${fingerprint}`;
  return address.href;
}

let loaded: Promise<unknown> | undefined;

/** An object, so that a test can stand in for the network. */
export const loader = {
  wall(): Promise<unknown> {
    loaded ??= import(/* @vite-ignore */ wallAddress(import.meta.url)).catch((error: unknown) => {
      loaded = undefined;
      throw error;
    });
    return loaded;
  },
};
