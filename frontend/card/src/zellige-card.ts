// The script Home Assistant loads on every one of its pages (B-38): the card of a Zellige
// screen and the strategy of its dashboard. It must be quick, small and harmless there.
import { ZelligeCard } from './card';
import { ZelligeStrategy, ZelligeStrategyEditor } from './strategy';
import { say } from './words';

interface CustomStrategy {
  type: string;
  strategyType: string;
  name: string;
  description: string;
}

// Permanent names (contracts/dashboards.md). Defined at once: Home Assistant waits five
// seconds for a strategy, and the same file can be loaded twice on one page (B-11).
for (const [name, element] of [
  ['zellige-card', ZelligeCard],
  ['zellige-card-strategy-editor', ZelligeStrategyEditor],
  ['ll-strategy-dashboard-zellige', ZelligeStrategy],
] as const) {
  if (!customElements.get(name)) customElements.define(name, element);
}

const page = window as Window & { customStrategies?: CustomStrategy[] };
const known = (page.customStrategies ??= []);
if (!known.some((one) => one.type === 'zellige' && one.strategyType === 'dashboard')) {
  known.push({
    type: 'zellige',
    strategyType: 'dashboard',
    name: 'Zellige',
    description: say('card_description'),
  });
}
