import appHtml from './index.html';
import { createHandler } from './auth-core.mjs';
export default { fetch: createHandler(appHtml) };
