// View C: who feeds the house, said in one sentence, and where the rest goes. The same model
// as the other views; only the words are chosen here.
import type { Flows, Source } from '@zellige/shared/energy/flows';
import type { PlainKey } from '@zellige/shared/strings';

export interface Phrase {
  key: PlainKey;
  /** The sources of the words between `*`, in the order of the sentence. */
  colors: Source[];
  note: PlainKey | undefined;
}

export function phraseOf(flows: Flows): Phrase {
  const { home, share, sun, bat, grid, soc } = flows;
  if (home === null) {
    const lost: Source = sun === null ? 'sun' : bat === null ? 'bat' : 'grid';
    return { key: `energy_lost_${lost}` as PlainKey, colors: [lost], note: 'energy_note_lost' };
  }
  const who = (['sun', 'bat', 'grid'] as const).filter(
    (key) => share[key] >= home * 0.05 && share[key] > 0,
  );
  const charging = (bat ?? 0) < 0;
  const selling = (grid ?? 0) < 0;
  const bought = (grid ?? 0) > 0;
  const unsaid = bought && who.indexOf('grid') < 0;
  let key: PlainKey =
    who.length === 0
      ? 'energy_says_little'
      : who.length === 1
        ? `energy_says_${who[0]!}`
        : who.length === 2
          ? (`energy_says_${who[0]!}_${who[1]!}` as PlainKey)
          : 'energy_says_all';
  let colors: Source[] = [...who];
  if (unsaid && charging) {
    key = 'energy_says_apart';
    colors = ['sun', 'grid'];
  }
  const note: PlainKey | undefined =
    charging && bought
      ? (sun ?? 0) > home
        ? 'energy_note_both_charge'
        : 'energy_note_grid_charge'
      : charging && selling
        ? 'energy_note_charge_sell'
        : charging
          ? 'energy_note_charge'
          : selling && (bat ?? 0) > 0
            ? 'energy_note_bat_sells'
            : selling && soc === 100
              ? 'energy_note_full'
              : selling
                ? 'energy_note_sold'
                : unsaid
                  ? 'energy_note_bought'
                  : bat !== undefined && soc === 0
                    ? 'energy_note_empty'
                    : home < 100
                      ? 'energy_note_little'
                      : home >= 6000
                        ? 'energy_note_heavy'
                        : undefined;
  return { key, colors, note };
}
