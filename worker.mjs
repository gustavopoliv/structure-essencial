import appHtml from './index.html';
import salesHtml from './vendas.html';
import { createHandler } from './auth-core.mjs';
import { withSalesPage } from './sales-route.mjs';
export default { fetch: withSalesPage(createHandler(appHtml), salesHtml) };
