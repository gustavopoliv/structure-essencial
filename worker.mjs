import appHtml from './index.html';
import salesHtml from './vendas.html';
import { createHandler } from './auth-core.mjs';
import { withSalesPage } from './sales-route.mjs';
import { withHotmart } from './hotmart-route.mjs';
export default { fetch: withHotmart(withSalesPage(createHandler(appHtml), salesHtml)) };

