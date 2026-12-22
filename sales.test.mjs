import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withSalesPage} from './sales-route.mjs';
const page = readFileSync(new URL('./vendas.html',import.meta.url),'utf8');
const base = 'https://example.workers.dev';
const calls=[];
const env={};
const ctx={};
const handler=withSalesPage((req,e,c)=>{calls.push({req,e,c});return new Response('AUTH HANDLER',{status:401})},page);
test('public preview GET contains exact offer, demo notice and no active checkout',async()=>{
 for(const path of ['/vendas','/vendas/','/vendas?ref=test']){
  const res=await handler(new Request(base+path),env,ctx);
  assert.equal(res.status,200);
  assert.equal(res.headers.get('x-robots-tag'),'noindex, nofollow');
  assert.match(res.headers.get('content-security-policy'),/form-action 'none'/);
  const html=await res.text();assert.match(html,/47,90/);assert.match(html,/12 meses/);assert.match(html,/Checkout em demonstração/);
  assert.doesNotMatch(html,/pay\.hotmart\.com/);
 }
 assert.equal(calls.length,0);
});
test('HEAD is bodyless, POST is rejected',async()=>{
 assert.equal(await (await handler(new Request(base+'/vendas',{method:'HEAD'}),env,ctx)).text(),'');
 assert.equal((await handler(new Request(base+'/vendas',{method:'POST'}),env,ctx)).status,405);
});
test('all app/auth routes including lookalike paths are delegated untouched',async()=>{
 for(const path of ['/','/index.html','/cadastro','/entrar','/sair','/recuperar','/nova-senha','/vendas/extra','/vendas.html']){
  const req=new Request(base+path);const res=await handler(req,env,ctx);
  assert.equal(res.status,401);assert.equal(calls.at(-1).req,req);assert.equal(calls.at(-1).e,env);assert.equal(calls.at(-1).c,ctx);
 }
});
