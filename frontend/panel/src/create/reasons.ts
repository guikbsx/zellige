// The sentence for a reason of the proposal. The server sends a code and a number, never a text
// (FR-057): each code has its sentence here, in both languages in the files of the texts.
import type { Say } from '@zellige/shared/strings';
import type { Reason } from '@zellige/shared/websocket/proposal-get';

export function reasonText(say: Say, reason: Reason): string {
  switch (reason.code) {
    case 'adjusted_often':
      // A number the server did not send is not made up: without it, the size is the kind's.
      return reason.count === null
        ? say('editor_reason_domain_shape')
        : say('editor_reason_adjusted_often', { count: reason.count });
    case 'large_limit':
      return reason.count === null
        ? say('editor_reason_domain_shape')
        : say('editor_reason_large_limit', { count: reason.count });
    case 'state_glance':
      return say('editor_reason_state_glance');
    case 'toggle_only':
      return say('editor_reason_toggle_only');
    case 'domain_shape':
      return say('editor_reason_domain_shape');
    case 'scene':
      return say('editor_reason_scene');
    case 'lights_off':
      return say('editor_reason_lights_off');
    default:
      // A code a newer server sends: the sentence that claims the least.
      return say('editor_reason_domain_shape');
  }
}
