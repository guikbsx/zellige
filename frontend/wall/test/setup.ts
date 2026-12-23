// The wall, the code it shares with the editor and Lit run on Chrome 67.
import { forbidChrome67Methods } from '../../shared/test/chrome67';

forbidChrome67Methods(
  /\/(wall|shared|card)\/src\/|node_modules\/(lit|lit-html|lit-element|@lit)\//,
);
