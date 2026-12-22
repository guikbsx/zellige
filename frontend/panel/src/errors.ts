// What the person reads when a write fails: one sentence by cause, never the error of Home
// Assistant (FR-057). Each key is written out in full so that the test of the texts sees it.
import type { PlainKey } from '@zellige/shared/strings';

const BY_CODE: Record<string, PlainKey> = {
  name_taken: 'editor_error_name_taken',
  invalid_screen: 'editor_error_invalid',
  invalid_home: 'editor_error_invalid',
  invalid_settings: 'editor_error_invalid',
  not_loaded: 'editor_error_not_loaded',
  unauthorized: 'editor_error_unauthorized',
};

/** The sentence for a code of `zellige/…/save`, or the general one when it is not known. */
export const errorKey = (code: string | undefined): PlainKey =>
  (code && BY_CODE[code]) || 'editor_error_unknown';
