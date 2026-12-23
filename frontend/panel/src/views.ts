// The route table of the editor. One paragraph by route: each view takes what it reads.
import { html, type nothing, type TemplateResult } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';

import './create/create';
import './home/home';
import './installation/installation';
import './list/list';
import './panels/panels';
import type { Route } from './route';
import type { Saver } from './saving';
import type { Filters } from './search/filters';
import './screen/screen-view';
import './settings/settings';
import type { EditorState } from './store/store';

/** What every view is given by the page; each takes what it reads. */
export interface ViewProps {
  hass: Hass | undefined;
  localize: Localize | undefined;
  state: EditorState;
  saver: Saver;
  /** Moves each time the saver changes, so that a view that reads it is drawn again. */
  revision: number;
  /** What happens to the last gesture, for the view that writes to show beside its title. */
  status: TemplateResult | typeof nothing;
  /** The name of where one came from, which the way back of a view writes. */
  backName?: string;
  /** What the search of the open screen was left with. */
  filters?: Filters | undefined;
}

// The suggestions of a screen are shown on the screen itself, in place of the settings of a
// tile: the same element stays, so that the page in front and the tile picked stay too.
const screenView = (props: ViewProps, route: Route) =>
  html`<zellige-ed-screen
    .hass=${props.hass}
    .localize=${props.localize}
    .state=${props.state}
    .saver=${props.saver}
    .revision=${props.revision}
    .screenId=${route.view === 'screen' || route.view === 'suggestions' ? route.id : ''}
    .suggesting=${route.view === 'suggestions'}
    .filters=${props.filters}
    .backName=${props.backName}
    >${props.status}</zellige-ed-screen
  >`;

type Views = { [View in Route['view']]: (props: ViewProps, route: Route) => TemplateResult };

const VIEWS: Views = {
  list: (props) =>
    html`<zellige-ed-list
      .hass=${props.hass}
      .localize=${props.localize}
      .state=${props.state}
    ></zellige-ed-list>`,

  create: (props) =>
    html`<zellige-ed-create
      .hass=${props.hass}
      .localize=${props.localize}
      .state=${props.state}
    ></zellige-ed-create>`,

  home: (props) =>
    html`<zellige-ed-home
      .backName=${props.backName}
      .hass=${props.hass}
      .localize=${props.localize}
      .state=${props.state}
      .saver=${props.saver}
      .revision=${props.revision}
      >${props.status}</zellige-ed-home
    >`,

  screen: screenView,

  'screen-settings': (props, route) =>
    html`<zellige-ed-screen-settings
      .hass=${props.hass}
      .localize=${props.localize}
      .state=${props.state}
      .saver=${props.saver}
      .revision=${props.revision}
      .screenId=${route.view === 'screen-settings' ? route.id : ''}
      .backName=${props.backName}
      >${props.status}</zellige-ed-screen-settings
    >`,

  settings: (props) =>
    html`<zellige-ed-installation
      .backName=${props.backName}
      .hass=${props.hass}
      .localize=${props.localize}
      .state=${props.state}
      .saver=${props.saver}
      .revision=${props.revision}
      >${props.status}</zellige-ed-installation
    >`,

  panels: (props) =>
    html`<zellige-ed-panels
      .backName=${props.backName}
      .hass=${props.hass}
      .localize=${props.localize}
      .state=${props.state}
    ></zellige-ed-panels>`,

  suggestions: screenView,
};

export const viewOf = (route: Route, props: ViewProps): TemplateResult =>
  VIEWS[route.view](props, route);
