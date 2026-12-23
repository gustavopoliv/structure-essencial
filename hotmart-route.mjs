const PATH = '/webhook/hotmart';
const REVOKE = new Set(['PURCHASE_REFUNDED','PURCHASE_CHARGEBACK','PURCHASE_CANCELED']);
const BODY_LIMIT=128*1024;
const answer=(status,code)=>Response.json({status:code},{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
async function sameToken(expected,received){
  if(typeof received!=='string'||received.length>256)return false;
  const enc=new TextEncoder();
  const [a,b]=await Promise.all([expected,received].map(v=>crypto.subtle.digest('SHA-256',enc.encode(v))));
  const aa=new Uint8Array(a),bb=new Uint8Array(b);let diff=0;
  for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];return diff===0;
}
async function readPayload(req){
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Error();
  if(Number(req.headers.get('content-length'))>BODY_LIMIT||!req.body)throw Error();
  const reader=req.body.getReader();let total=0;const decoder=new TextDecoder();let content='';
  try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>BODY_LIMIT)throw Error();content+=decoder.decode(value,{stream:true});}
    return JSON.parse(content+decoder.decode());
  }finally{await reader.cancel().catch(()=>{});}
}
export function withHotmart(app,fetcher=globalThis.fetch){
  return async (req,env,ctx)=>{
    const url=new URL(req.url);
    if(url.pathname!==PATH)return app(req,env,ctx);
    if(req.method!=='POST')return new Response(null,{status:405,headers:{allow:'POST','cache-control':'no-store'}});
    const token=env?.HOTMART_HOTTOK,product=env?.HOTMART_PRODUCT_ID,secret=env?.SUPABASE_HOTMART_SECRET;
    if(env?.HOTMART_ENABLED!=='true'||typeof token!=='string'||token.length<16||!/^[0-9]+$/.test(product||'')||!secret?.startsWith('sb_secret_')||!env?.SUPABASE_URL?.startsWith('https://'))return answer(503,'not_configured');
    if(!await sameToken(token,req.headers.get('x-hotmart-hottok')))return answer(401,'unauthorized');
    let e;try{e=await readPayload(req)}catch{return answer(400,'invalid_payload')}
    if(e?.version!=='2.0.0'||!e.data||String(e.data.product?.id)!==product)return answer(422,'invalid_product_or_version');
    const approved=e.event==='PURCHASE_APPROVED',revoked=REVOKE.has(e.event);
    if(!approved&&!revoked)return answer(200,'ignored');
    const p=e.data.purchase,email=String(e.data.buyer?.email||'').trim().toLowerCase();
    if(typeof e.id!=='string'||!e.id||e.id.length>128||typeof p?.transaction!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(p.transaction))return answer(400,'invalid_event');
    if(approved&&(p.status!=='APPROVED'||!/^\S+@\S+\.\S+$/.test(email)||email.length>254))return answer(422,'invalid_approval');
    const timestamp=Number(e.creation_date);
    if(!Number.isSafeInteger(timestamp)||timestamp<946684800000||timestamp>Date.now()+300000)return answer(422,'invalid_date');
    try{
      const result=await fetcher(new URL('/rest/v1/rpc/essencial_hotmart_event',env.SUPABASE_URL).toString(),{
        method:'POST',headers:{apikey:secret,'content-type':'application/json'},
        body:JSON.stringify({p_event_id:e.id,p_transaction:p.transaction,p_email:approved?email:null,p_event:e.event,p_created_at:new Date(timestamp).toISOString()})
      });
      if(!result.ok)return answer(503,'persistence_failed');
      return answer(200,'accepted');
    }catch{return answer(503,'persistence_failed')}
  };
}
