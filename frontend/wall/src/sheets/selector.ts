// The options of a list of modes, in big buttons: Home Assistant's own words.
import { choose } from '@zellige/shared/draw/templates/selector';
import type { Sheet } from '@zellige/shared/draw/templates/types';

export const selectorSheet: Sheet = ({ hass, entityId, state, text }) => {
  const options = (state.attributes.options ?? []) as string[];
  if (!options.length) return { groups: [] };
  return {
    groups: [
      {
        title: text('wall_options'),
        style: 'list',
        choices: options.map((option) => ({
          label: hass.formatEntityState?.(state, option) ?? option,
          selected: state.state === option,
          command: choose(entityId, option),
        })),
      },
    ],
  };
};
