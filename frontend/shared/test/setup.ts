// What the wall runs on Chrome 67 is tested as such: for the shared code, and for Lit under it.
import { forbidChrome67Methods } from './chrome67';

forbidChrome67Methods(
  /\/(wall|shared|card)\/src\/|node_modules\/(lit|lit-html|lit-element|@lit)\//,
);
