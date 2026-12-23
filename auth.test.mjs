import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHandler} from './auth-core.mjs';

const app=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const id='12345678-1234-1234-1234-123456789abc';
const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_mock'};
const origin='https://essencial.example';
const authed='__Host-essencial-session=valid; __Host-essencial-refresh=refresh';
function setup(opts={}){
  const calls=[];
  const mock=async (url,init)=>{
    const p=new URL(url);
    calls.push({p,init});
    assert.equal(init.headers.apikey,env.SUPABASE_PUBLISHABLE_KEY);
    const json=(data,status=200)=>Response.json(data,{status});
    if(p.pathname==='/auth/v1/token'){
      if(p.searchParams.get('grant_type')==='password' && opts.invalidLogin)return json({},400);
      return json({access_token:'valid',refresh_token:'refresh',expires_in:3600});
    }
    if(p.pathname==='/auth/v1/user'){
      if(init.method==='PUT')return json({id});
      if(opts.outage)return json({},503);
      if(init.headers.authorization!=='Bearer valid')return json({},401);
      return json({id,email_confirmed_at:opts.unconfirmed?null:'2026-12-22T10:00:00Z'});
    }
    if(p.pathname==='/rest/v1/essencial_access'){
      assert.equal(init.headers.authorization,'Bearer valid');
      assert.equal(p.searchParams.get('user_id'),'eq.'+id);
      return opts.licenseOutage?json({},500):json(opts.active===undefined?[]:[{active:opts.active}]);
    }
    if(p.pathname==='/rest/v1/rpc/essencial_has_hotmart_access'){
      assert.equal(init.headers.authorization,'Bearer valid');
      return opts.paidOutage?json({},503):json(opts.paid===true);
    }
    if(['/auth/v1/signup','/auth/v1/recover','/auth/v1/logout'].includes(p.pathname))return json({});
    throw Error('Unexpected API '+url);
  };
  const handler=createHandler(app,mock);
  const testEnv=opts.hotmart?{...env,HOTMART_ENABLED:'true'}:env;
  const get=(path='/',cookie='')=>handler(new Request(origin+path,{headers:cookie?{cookie}:{}}),testEnv);
  const post=(path,fields={},cookie='',from=origin)=>handler(new Request(origin+path,{method:'POST',headers:{origin:from,cookie,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fields)}),testEnv);
  return {get,post,calls};
}
test('anonymous requests cannot retrieve app at root or direct HTML path',async()=>{
  const {get,calls}=setup();
  for(const path of ['/','/index.html']){
    const r=await get(path);assert.equal(r.status,200);const t=await r.text();
    assert.match(t,/Bem-vindo ao Essencial/);assert.ok(!t.includes("STORAGE='structure.essencial.v1'"));assert.equal(r.headers.get('cache-control'),'private, no-store, max-age=0');
  }
  assert.equal(calls.length,0);
});
test('source/config paths cannot be served directly',async()=>{
  const {get}=setup();
  for(const p of ['/worker.mjs','/auth-core.mjs','/wrangler.toml','/entitlements.sql','/assets/index.html'])assert.equal((await get(p)).status,404);
});
test('login creates secure HTTP-only cookies but does not grant a license',async()=>{
  const {post,get}=setup();const r=await post('/entrar',{email:'user@example.com',password:'password123'});
  assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/');
  for(const c of r.headers.getSetCookie())assert.match(c,/Secure; HttpOnly; SameSite=Lax/);
  const blocked=await get('/',authed);assert.equal(blocked.status,403);assert.match(await blocked.text(),/Acesso ainda não liberado/);
});
test('confirmed active buyer receives the app with per-user browser storage',async()=>{
  const {get}=setup({active:true});const r=await get('/',authed);assert.equal(r.status,200);
  const t=await r.text();assert.ok(t.includes("STORAGE='structure.essencial.v1."+id+"'"));assert.match(t,/aria-label="Sair da conta"/);assert.ok(!t.includes("STORAGE='structure.essencial.v1'"));
});
test('disabled or revoked license denies even a valid authenticated session',async()=>{
  const r=await setup({active:false}).get('/index.html',authed);assert.equal(r.status,403);assert.ok(!(await r.text()).includes("STORAGE='structure.essencial.v1'"));
});
test('unconfirmed email cannot access even an active license',async()=>{
  const {get,calls}=setup({active:true,unconfirmed:true});const r=await get('/',authed);
  assert.match(await r.text(),/Bem-vindo ao Essencial/);assert.ok(!calls.some(c=>c.p.pathname.includes('/rest/')));
});
test('expired session is refreshed before entitlement verification',async()=>{
  const {get,calls}=setup({active:true});const r=await get('/','__Host-essencial-session=expired; __Host-essencial-refresh=refresh');
  assert.equal(r.status,200);assert.ok((await r.text()).includes(id));assert.ok(calls.some(c=>c.p.searchParams.get('grant_type')==='refresh_token'));assert.equal(r.headers.getSetCookie().length,2);
});
test('database or authentication outage fails closed',async()=>{
  for(const option of [{outage:true},{licenseOutage:true}]){
    const r=await setup(option).get('/',authed);assert.equal(r.status,503);assert.ok(!(await r.text()).includes("STORAGE='structure.essencial.v1'"));
  }
});
test('cross-origin writes, invalid login and weak signup are rejected',async()=>{
  const {post}=setup({invalidLogin:true});
  assert.equal((await post('/entrar',{email:'user@example.com',password:'pwd'},'','https://evil.example')).status,403);
  assert.equal((await post('/entrar',{email:'user@example.com',password:'pwd'})).status,401);
  assert.equal((await post('/cadastro',{email:'user@example.com',password:'123'})).status,400);
});
test('signup and reset send distinct approved redirect URLs',async()=>{
  const {post,calls}=setup();
  assert.equal((await post('/cadastro',{email:'user@example.com',password:'password123'})).status,200);
  assert.equal((await post('/recuperar',{email:'user@example.com'})).status,200);
  assert.equal(calls[0].p.searchParams.get('redirect_to'),origin+'/');
  assert.equal(calls[1].p.searchParams.get('redirect_to'),origin+'/recuperar');
});
test('logout clears cookies and redirects',async()=>{
  const {post}=setup();const r=await post('/sair',{},authed);assert.equal(r.status,303);assert.equal(r.headers.getSetCookie().length,2);for(const c of r.headers.getSetCookie())assert.match(c,/Max-Age=0/);
});

test('same-origin form pages retain the Origin header without sharing referrer externally',async()=>{
  const {get}=setup();
  for(const path of ['/','/cadastro','/recuperar']){
    const r=await get(path);
    assert.equal(r.headers.get('referrer-policy'),'same-origin');
    assert.match(r.headers.get('content-security-policy'),/form-action 'self'/);
  }
  const r=await setup({active:true}).get('/',authed);
  assert.equal(r.headers.get('referrer-policy'),'same-origin');
});
test('every POST rejects null, missing and foreign origins before accessing Supabase',async()=>{
  const calls=[];
  const mock=async(url)=>{calls.push(url);throw Error('Unexpected API request')};
  const handler=createHandler(app,mock);
  for(const path of ['/entrar','/cadastro','/recuperar','/nova-senha','/sair']){
    for(const from of [null,'null','https://evil.example',origin+'.evil.example','http://essencial.example','https://essencial.example:444']){
      const headers={'content-type':'application/x-www-form-urlencoded',cookie:authed};
      if(from!==null)headers.origin=from;
      const r=await handler(new Request(origin+path,{method:'POST',headers,body:new URLSearchParams({email:'user@example.com',password:'password123',token:'test'})}),env);
      assert.equal(r.status,403,path+' '+from);
      assert.match(await r.text(),/Solicitação não autorizada/);
    }
  }
  assert.equal(calls.length,0);
});


test('Hotmart paid access only after confirmed session; old manual access remains',async()=>{
  const paid=setup({hotmart:true,paid:true});assert.equal((await paid.get('/',authed)).status,200);assert.match(await (await paid.get('/',authed)).text(),/STORAGE=/);
  assert.equal((await setup({hotmart:true,paid:false}).get('/',authed)).status,403);
  assert.equal((await setup({hotmart:true,paid:true,unconfirmed:true}).get('/',authed)).status,200);
  assert.ok(!(await (await setup({hotmart:true,paid:true,unconfirmed:true}).get('/',authed)).text()).includes("STORAGE='structure.essencial.v1'"));
  assert.equal((await setup({hotmart:true,active:true,paidOutage:true}).get('/',authed)).status,200);
  assert.equal((await setup({hotmart:true,paidOutage:true}).get('/',authed)).status,503);
});
