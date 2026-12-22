// The editor is built for Chrome 100: its own code, and Lit under it, may use what Chrome 67
// lacks. The code it shares with the wall may not, and a test that draws the wall's tiles in
// the editor catches it all the same.
import { forbidChrome67Methods } from '../../shared/test/chrome67';

forbidChrome67Methods(/\/shared\/src\//);
