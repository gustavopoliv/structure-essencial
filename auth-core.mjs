const SESSION = '__Host-essencial-session';
const REFRESH = '__Host-essencial-refresh';
const MAX_REFRESH = 7 * 24 * 60 * 60;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const headers = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'private, no-store, max-age=0',
  'pragma': 'no-cache',
  // Prevent cross-origin referrers without nulling Origin on same-origin form POSTs.
  'referrer-policy': 'same-origin',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'permissions-policy': 'camera=(), microphone=(), geolocation=()'
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cookie = (name, value, maxAge) => name + '=' + encodeURIComponent(value) + '; Path=/; Max-Age=' + maxAge + '; Secure; HttpOnly; SameSite=Lax';
function cookies(req) {
  const out = {};
  for (const item of (req.headers.get('cookie') || '').split(';')) {
    const i = item.indexOf('=');
    if (i > 0) try { out[item.slice(0,i).trim()] = decodeURIComponent(item.slice(i+1).trim()); } catch {}
  }
  return out;
}
const clear = () => [cookie(SESSION,'',0),cookie(REFRESH,'',0)];
function tokens(data) {
  if (typeof data?.access_token !== 'string' || typeof data?.refresh_token !== 'string') return [];
  const age = Math.max(1,Math.min(86400, Number(data.expires_in) || 3600));
  return [cookie(SESSION,data.access_token,age),cookie(REFRESH,data.refresh_token,MAX_REFRESH)];
}
function html(content,status=200,setCookies=[]) {
  const h = new Headers(headers);
  setCookies.forEach(c=>h.append('set-cookie',c));
  return new Response(content,{status,headers:h});
}
function redirect(location,setCookies=[]) {
  const h = new Headers(headers);
  h.set('location',location);
  setCookies.forEach(c=>h.append('set-cookie',c));
  return new Response(null,{status:303,headers:h});
}
const emailField = '<label>E-mail<input type="email" name="email" required autocomplete="email" maxlength="254" placeholder="voce@exemplo.com"></label>';
const passwordField = (newPassword=false) => '<label>Senha<input type="password" name="password" required autocomplete="'+(newPassword?'new-password':'current-password')+'" '+(newPassword?'minlength="8"':'')+' maxlength="128"></label>';
const logoutForm = '<form method="post" action="/sair"><button class="secondary" type="submit">Sair</button></form>';
function screen(title,subtitle,content,notice='',script='') {
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>'+esc(title)+' | Structure Essencial</title><style>*{box-sizing:border-box}body{margin:0;background:#09090c;color:#f5f0ff;font:15px/1.5 system-ui,-apple-system,sans-serif;display:grid;place-items:center;min-height:100dvh;padding:20px;background-image:radial-gradient(ellipse at top left,#3c168d66,transparent 55%)}main{width:min(100%,440px);border:1px solid #3a3049;border-radius:22px;padding:30px;background:#17141c;box-shadow:0 24px 80px #0004}header{display:flex;gap:12px;align-items:center;margin-bottom:30px}.brand-mark{width:42px;height:42px;border-radius:13px;background:linear-gradient(135deg,#6d2ad8,#b691ff);display:grid;place-items:center;font-weight:800;font-size:24px}header strong{display:block;font-size:17px;letter-spacing:.4px}header small{color:#bdb1cd}h1{font-size:26px;line-height:1.2;margin:0 0 8px}p{margin:0 0 20px;color:#c2b7d2}form{display:grid;gap:13px}label{display:grid;gap:6px;font-weight:600;font-size:13px}input{font:inherit;color:#fff;background:#100e14;border:1px solid #514360;padding:12px;border-radius:10px;width:100%}input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #b891ff;outline-offset:2px}button{border:0;border-radius:10px;background:#7437d8;color:white;padding:13px;font:inherit;font-weight:700;cursor:pointer}button.secondary{background:#332742;border:1px solid #57426e}nav{display:flex;gap:18px;justify-content:center;flex-wrap:wrap;margin-top:18px}a{color:#c59eff;text-decoration:underline;font-size:13px}.notice{background:#39265a;color:#e8d5ff;padding:12px;border-radius:10px;margin:0 0 15px;font-size:13px;overflow-wrap:anywhere}.foot{font-size:11px;color:#a99bbb;text-align:center;margin:23px 0 0}</style></head><body><main><header><div class="brand-mark" aria-hidden="true">S</div><div><strong>Structure</strong><small>Essencial</small></div></header><h1>'+esc(title)+'</h1><p>'+esc(subtitle)+'</p>'+(notice?'<div class="notice" role="status">'+esc(notice)+'</div>':'')+content+'<p class="foot">Gestão financeira pessoal • Structure Essencial</p></main>'+script+'</body></html>';
}
function login(notice='',status=200,setCookies=[]) {
  return html(screen('Bem-vindo ao Essencial','Entre com seu e-mail e senha para acessar seu espaço financeiro.','<form action="/entrar" method="post">'+emailField+passwordField()+'<button>Entrar</button></form><nav><a href="/cadastro">Criar conta</a><a href="/recuperar">Esqueci minha senha</a></nav>',notice,'<script>if(location.hash.includes("access_token=")||location.hash.includes("error=")){history.replaceState(null,"",location.pathname+location.search)}</script>'),status,setCookies);
}
function signup(notice='',status=200) {
  return html(screen('Crie sua conta','A conta é gratuita, mas a entrada no aplicativo exige liberação do comprador.','<form method="post" action="/cadastro">'+emailField+passwordField(true)+'<button>Criar conta</button></form><nav><a href="/">Já tenho conta</a></nav>',notice),status);
}
const recoveryScript = `<script>
(() => {
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get('access_token');
  const type = params.get('type');
  if (location.hash) history.replaceState(null,'',location.pathname+location.search);
  if (!token || type !== 'recovery') {
    if (params.has('error') || params.has('error_description')) document.getElementById('recovery-message').textContent = 'O link expirou ou é inválido. Solicite outro.';
    return;
  }
  document.getElementById('request-recovery').hidden=true;
  const form=document.getElementById('change-password');
  form.hidden=false;form.style.display='grid';
  document.getElementById('recovery-message').textContent='Defina a nova senha da sua conta.';
  form.addEventListener('submit', async e=>{
    e.preventDefault();
    const status=document.getElementById('change-result');
    const password=form.elements.password.value;
    if(password !== form.elements.confirm.value){status.textContent='As senhas precisam ser iguais.';return}
    const button=form.querySelector('button');button.disabled=true;
    try{
      const response=await fetch('/nova-senha',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token,password})});
      if(response.ok){location.assign('/?senha=atualizada');return}
      status.textContent='Não foi possível alterar a senha. Solicite outro link ou tente novamente.';
    }catch{status.textContent='Falha de conexão. Tente novamente.'}
    finally{button.disabled=false}
  });
})();
</script>`;
function recovery(notice='',status=200) {
  const form='<div id="recovery-message" class="notice" role="status">'+esc(notice||'Enviaremos um link para redefinir sua senha.')+'</div><form id="request-recovery" method="post" action="/recuperar">'+emailField+'<button>Enviar link</button></form><form id="change-password" hidden style="display:none"><label>Nova senha<input type="password" name="password" autocomplete="new-password" required minlength="8" maxlength="128"></label><label>Confirme a senha<input type="password" name="confirm" autocomplete="new-password" required minlength="8" maxlength="128"></label><button>Salvar senha</button><div id="change-result" role="status"></div></form><nav><a href="/">Voltar ao login</a></nav>';
  // O CSS padrão usa display:grid; hidden precisa de uma regra própria.
  return html(screen('Recuperar acesso','Use o e-mail da sua conta Structure Essencial.',form,'',recoveryScript).replace('</style>','[hidden]{display:none!important}</style>'),status);
}
function denied(setCookies=[], status=403) {
  return html(screen('Acesso ainda não liberado','Sua conta está autenticada, mas não possui uma licença ativa. Entre em contato com o suporte do Structure para liberação.',logoutForm),status,setCookies);
}
function unavailable(setCookies=[]) {
  return html(screen('Acesso temporariamente indisponível','Não conseguimos validar a sua conta ou licença. Tente novamente em alguns instantes.','<nav><a href="/">Tentar de novo</a></nav>'+logoutForm),503,setCookies);
}
function validEmail(email){ return typeof email==='string' && email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
function validPassword(p,min=1){ return typeof p==='string' && p.length>=min && p.length<=128; }
async function body(req) {
  if (!(req.headers.get('content-type')||'').toLowerCase().startsWith('application/x-www-form-urlencoded')) throw new Error('formato');
  if(Number(req.headers.get('content-length')||0)>16000) throw new Error('tamanho');
  const raw=await req.text();
  if(raw.length>16000) throw new Error('tamanho');
  return Object.fromEntries(new URLSearchParams(raw));
}
function api(env,fetcher,path,method='GET',body,token) {
  const h = {'apikey':env.SUPABASE_PUBLISHABLE_KEY,'accept':'application/json','cache-control':'no-store'};
  if(body!==undefined) h['content-type']='application/json';
  if(token) h.authorization='Bearer '+token;
  return fetcher(new URL(path,env.SUPABASE_URL).toString(),{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)});
}
async function session(req,env,fetcher) {
  const c=cookies(req);
  let access=c[SESSION], refresh=c[REFRESH], setCookies=[];
  async function getuser(){ return api(env,fetcher,'/auth/v1/user','GET',undefined,access); }
  let current=access?await getuser():null;
  if(current && !current.ok && ![401,403].includes(current.status)) throw new Error('auth unavailable');
  if(!current?.ok && refresh) {
    const response=await api(env,fetcher,'/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:refresh});
    if(!response.ok) {
      if(response.status>=500||response.status===429)throw new Error('auth unavailable');
      return {user:null,setCookies:clear()};
    }
    const data=await response.json();setCookies=tokens(data);
    if(!setCookies.length)return {user:null,setCookies:clear()};
    access=data.access_token;
    current=await getuser();
  }
  if(!current?.ok) {
    if(current && ![401,403].includes(current.status)) throw new Error('auth unavailable');
    return {user:null,setCookies:access||refresh?clear():[]};
  }
  const user=await current.json();
  if(!uuid.test(user?.id||'') || !user.email_confirmed_at)return {user:null,setCookies:clear()};
  return {user,access,setCookies};
}
async function entitled(env,fetcher,session) {
  const response=await api(env,fetcher,'/rest/v1/essencial_access?select=active&user_id=eq.'+encodeURIComponent(session.user.id)+'&limit=1','GET',undefined,session.access);
  if(!response.ok)throw new Error('access unavailable');
  const rows=await response.json();
  if(Array.isArray(rows) && rows.length===1 && rows[0].active===true)return true;
  if(env.HOTMART_ENABLED!=='true')return false;
  const paid=await api(env,fetcher,'/rest/v1/rpc/essencial_has_hotmart_access','POST',{},session.access);
  if(!paid.ok)throw new Error('paid access unavailable');
  return (await paid.json())===true;
}
export function createHandler(original,fetcher=globalThis.fetch) {
  if (!original.includes("STORAGE='structure.essencial.v1'") || !original.includes('<div class="top-actions">')) throw new Error('HTML incompatível');
  return async (req,env) => {
    const u=new URL(req.url),path=u.pathname;
    if(!env?.SUPABASE_URL?.startsWith('https://') || !env?.SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_'))return unavailable();
    if(!['GET','HEAD','POST'].includes(req.method))return html('Método não permitido',405);
    if(req.method==='POST' && req.headers.get('origin')!==u.origin)return html('Solicitação não autorizada',403);
    if(req.method==='POST') {
      let f;try{f=await body(req)}catch{return html('Solicitação inválida',400)}
      try {
        if(path==='/entrar'){
          if(!validEmail(f.email)||!validPassword(f.password))return login('Informe um e-mail e uma senha válidos.',400);
          const r=await api(env,fetcher,'/auth/v1/token?grant_type=password','POST',{email:f.email.trim(),password:f.password});
          if(!r.ok)return r.status>=500||r.status===429?unavailable():login('E-mail ou senha inválidos, ou e-mail ainda não confirmado.',401);
          const set=tokens(await r.json());
          return set.length?redirect('/',set):unavailable();
        }
        if(path==='/cadastro'){
          if(!validEmail(f.email)||!validPassword(f.password,8))return signup('Use um e-mail válido e uma senha com pelo menos 8 caracteres.',400);
          const r=await api(env,fetcher,'/auth/v1/signup?redirect_to='+encodeURIComponent(u.origin+'/'),'POST',{email:f.email.trim(),password:f.password});
          if(!r.ok && (r.status>=500||r.status===429))return unavailable();
          // Resposta genérica para não expor a existência de uma conta.
          return login('Se o cadastro foi aceito, confirme o e-mail recebido. O acesso ao aplicativo depende de uma licença ativa.');
        }
        if(path==='/recuperar'){
          if(!validEmail(f.email))return recovery('Informe um e-mail válido.',400);
          const r=await api(env,fetcher,'/auth/v1/recover?redirect_to='+encodeURIComponent(u.origin+'/recuperar'),'POST',{email:f.email.trim()});
          if(!r.ok && (r.status>=500||r.status===429))return unavailable();
          return recovery('Se a conta existir, você receberá as instruções por e-mail.');
        }
        if(path==='/nova-senha'){
          if(!validPassword(f.password,8)||typeof f.token!=='string'||f.token.length>8192)return html('Dados inválidos',400);
          const r=await api(env,fetcher,'/auth/v1/user','PUT',{password:f.password},f.token);
          if(!r.ok)return html('Não foi possível atualizar a senha',400);
          try{await api(env,fetcher,'/auth/v1/logout','POST',{},f.token)}catch{}
          return html('Senha atualizada',200,clear());
        }
        if(path==='/sair'){
          const c=cookies(req);
          try{if(c[SESSION])await api(env,fetcher,'/auth/v1/logout','POST',{},c[SESSION]);}catch{}
          return redirect('/',clear());
        }
        return html('Não encontrado',404);
      } catch {return unavailable();}
    }
    if(path==='/recuperar')return recovery();
    if(path==='/cadastro')return signup();
    if(path==='/entrar')return redirect('/');
    if(path!=='/' && path!=='/index.html')return html('Não encontrado',404);
    try {
      const s=await session(req,env,fetcher);
      if(!s.user)return login(u.searchParams.get('senha')==='atualizada'?'Senha atualizada. Entre com sua nova senha.':'',200,s.setCookies);
      if(!(await entitled(env,fetcher,s)))return denied(s.setCookies);
      // Separação dos dados de cada comprador neste mesmo navegador.
      const app=original.replace("STORAGE='structure.essencial.v1'","STORAGE='structure.essencial.v1."+s.user.id+"'")
        .replace('<div class="top-actions">','<div class="top-actions"><form method="post" action="/sair" style="margin:0"><button class="secondary" type="submit" aria-label="Sair da conta">Sair</button></form>');
      return html(app,200,s.setCookies);
    } catch {return unavailable();}
  }
}

