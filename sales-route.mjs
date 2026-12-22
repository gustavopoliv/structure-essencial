// A prévia comercial é pública apenas nesta rota; o aplicativo permanece sob o handler de autenticação.
export function withSalesPage(appHandler, salesHtml) {
  return (request, env, ctx) => {
    const { pathname } = new URL(request.url);
    if (pathname !== '/vendas' && pathname !== '/vendas/') return appHandler(request, env, ctx);
    const headers = {
      'content-type':'text/html; charset=utf-8',
      'cache-control':'no-store',
      'x-content-type-options':'nosniff',
      'x-frame-options':'DENY',
      'referrer-policy':'same-origin',
      'x-robots-tag':'noindex, nofollow',
      'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    };
    if (!['GET','HEAD'].includes(request.method)) return new Response('Método não permitido',{status:405,headers:{...headers,allow:'GET, HEAD'}});
    return new Response(request.method === 'HEAD' ? null : salesHtml,{status:200,headers});
  };
}
