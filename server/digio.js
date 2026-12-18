/** Digio DigiStudio KYC server adapter. Provider data never becomes payment authority. */
import {Router} from 'express';
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import {checkoutDatabase,pricedCheckout} from './checkout.js';
const router=Router();
const fail=(status,message)=>Object.assign(new Error(message),{status});
const route=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const env=()=>String(process.env.DIGIO_ENV||'sandbox').toLowerCase();
const host=()=>env()==='production'?'https://api.digio.in':'https://ext.digio.in:444';
const configured=()=>!!(process.env.DIGIO_CLIENT_ID&&process.env.DIGIO_CLIENT_SECRET&&process.env.DIGIO_KYC_TEMPLATE&&['sandbox','production'].includes(env()));
export const requiresDigio=x=>x?.kind==='virtual_office'&&process.env.DIGIO_REQUIRE_KYC_FOR_VO!=='false';
const sha=v=>createHash('sha256').update(String(v)).digest('hex');
const idRE=/^[0-9a-f]{8}-[0-9a-f-]{27}$/i,tokenRE=/^[A-Za-z0-9_-]{43}$/;
const validEmail=e=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e);
const stable=x=>JSON.stringify(x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(JSON.parse(JSON.stringify(x[k]??null)))])):Array.isArray(x)?x.map(stable):x);
const equalHash=(a,b)=>typeof a==='string'&&typeof b==='string'&&/^[0-9a-f]{64}$/.test(a)&&/^[0-9a-f]{64}$/.test(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
async function request(path,options={}){
 if(!configured())throw fail(503,'Digio KYC is not configured. Set client credentials and workflow template.');
 const url=host()+path;
 const reply=await fetch(url,{...options,headers:{Authorization:'Basic '+Buffer.from(process.env.DIGIO_CLIENT_ID+':'+process.env.DIGIO_CLIENT_SECRET).toString('base64'),'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(15000)});
 const body=await reply.json().catch(()=>({}));
 if(!reply.ok){
  console.error('[digio]',reply.status,body?.error_code||body?.code||'provider_error');
  if(reply.status===429)throw fail(429,'Digio has rate-limited verification requests. Wait before checking again; do not restart KYC.');
  if(reply.status===405)throw fail(502,'Digio rejected the API method for this request. Check the Digio endpoint/version.');
  throw fail(reply.status===401?503:502,'Digio status check failed. Check the Digio environment, workflow and API permissions.');
 }
 return body;
}
async function published(db){const {data,error}=await db.from('livance_public_state').select('payload').eq('id',1).maybeSingle();if(error||!data?.payload)throw fail(503,'Published catalogue unavailable.');return data.payload}
const normPerson=x=>({name:String(x?.name||'').trim().slice(0,120),email:String(x?.email||'').trim().toLowerCase().slice(0,254),phone:String(x?.phone||'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'')});
const identityHash=(customer,quote)=>sha(JSON.stringify({customer,selection:quote.selection,billing:quote.billing}));
const validSecret=(row,attempt,secret)=>row?.attempt_id===attempt&&tokenRE.test(secret)&&equalHash(row.claim_hash,sha(secret));
// Request creation and status polling need separate limits. The former creates billable
// provider requests; the latter reads an already-created request and must not use up
// the same quota. Production deployments should replace the in-memory map with Redis.
const limits=new Map();
function throttle(req,kind){
 const key=kind+'|'+String(req.ip||req.socket?.remoteAddress||'unknown').slice(0,120);
 const now=Date.now(),max=kind==='start'?5:120,windowMs=3600000;
 const p=limits.get(key)||{until:now+windowMs,count:0};
 if(now>p.until){p.until=now+windowMs;p.count=0;}
 p.count++;limits.set(key,p);
 if(limits.size>4000)limits.clear();
 if(p.count>max)throw fail(429,kind==='start'
  ?'Too many new KYC sessions. Do not create another verification; use your existing request or contact support.'
  :'Too many status checks. Please try again later.');
}
// Throttle provider reads by KYC request, not just IP. Do not cache failures as success.
const lastProviderCheck=new Map();
const providerMinGap=12000;

// Completion alone is not a successful identity check. Provider result must explicitly indicate verified/approved.
function normalizeProvider(response){
 const obj=response?.response||response?.data||response||{};
 // DigiStudio returns the request's authoritative status directly; some SDKs also
 // wrap it in request_details. Completion is NOT the same as approval.
 const status=String(obj?.request_details?.status||obj?.kyc_request?.status||obj?.status||obj?.request_status||obj?.kyc_status||'').toLowerCase();
 const verdict=String(obj?.verification_status||obj?.verification_result||obj?.result?.verification_status||obj?.result?.status||obj?.decision||'').toLowerCase();
 if(['rejected','failed','error','declined','expired'].includes(status)||['rejected','failed','invalid','declined'].includes(verdict))return 'rejected';
 // Explicit, server-authenticated Digio request approval is authoritative.
 if(['approved','verified'].includes(status))return 'verified';
 if(['verified','approved','success','successful'].includes(verdict)&&['completed','complete','success','verified','approved'].includes(status))return 'verified';
 if(['approval_pending','review','under_review','completed','complete','success','successful'].includes(status))return 'review';
 return 'pending';
}

async function reconcile(db,row){
 if(!row||!row.digio_request_id||row.status==='verified')return row;
 const now=Date.now(),previous=lastProviderCheck.get(row.digio_request_id);
 // A fresh check of this provider request cannot be forced by repeated UI clicks.
 if(previous&&now-previous<providerMinGap){
  if(previous.error)throw fail(previous.code||503,previous.error);
  return row;
 }
 lastProviderCheck.set(row.digio_request_id,{at:now});
 let response;
 try{
  // Digio's DigiStudio Client Get Details API uses POST for /client/kyc/v2/{id}/response.
  response=await request('/client/kyc/v2/'+encodeURIComponent(row.digio_request_id)+'/response',{method:'POST'});
 }catch(e){
  lastProviderCheck.set(row.digio_request_id,{at:now,error:e.message,code:e.status});
  throw e;
 }
 const obj=response?.response||response?.data||response||{};
 const providerId=String(obj?.id||obj?.request_details?.id||obj?.kyc_request?.id||'');
 if(providerId&&providerId!==row.digio_request_id)throw fail(502,'Digio request identity mismatch; contact support.');
 const providerEmail=String(obj?.customer_identifier||obj?.request_details?.customer_identifier||'').toLowerCase();
 if(providerEmail&&providerEmail!==String(row.customer_email).toLowerCase())throw fail(502,'Digio customer identity mismatch; contact support.');
 const status=normalizeProvider(response);
 lastProviderCheck.set(row.digio_request_id,{at:now});
 if(status!==row.status){
  const {data,error}=await db.from('livance_digio_kyc').update({status,updated_at:new Date().toISOString(),...(status==='verified'?{verified_at:new Date().toISOString()}:{})}).eq('id',row.id).select('*').single();
  if(error)throw fail(503,'Unable to save verification status; apply SQL 016.');return data;
 }
 return row;
}

router.get('/admin',route(async(req,res)=>{
 const {checkoutUser}=await import('./checkout.js');const user=await checkoutUser(req),db=checkoutDatabase();
 const {data:role,error:re}=await db.from('profiles').select('role').eq('id',user.id).maybeSingle();
 if(re||role?.role!=='admin')throw fail(403,'Admin access required.');
 const {data,error}=await db.from('livance_digio_kyc').select('id,customer_name,customer_email,selection,status,environment,consent_at,verified_at,created_at').order('created_at',{ascending:false}).limit(200);
 if(error)throw fail(503,'Unable to load KYC records. Apply SQL 016.');
 res.set('Cache-Control','no-store').json(data||[]);
}));
router.get('/config',(_req,res)=>res.set('Cache-Control','no-store').json({required_for_virtual_office:requiresDigio({kind:'virtual_office'}),enabled:configured(),environment:env(),reason:configured()?null:'Configure Digio credentials and the DigiStudio KYC template on the server.'}));
router.post('/start',route(async(req,res)=>{
 throttle(req,'start');
 if(!configured())throw fail(503,'Digio has not been configured.');
 const b=req.body||{},attempt=String(b.attempt||''),secret=String(b.claim_token||'');
 if(!idRE.test(attempt)||!tokenRE.test(secret)||b.consent!==true)throw fail(400,'Consent and a valid verification session are required.');
 const customer=normPerson(b.customer);
 if(customer.name.length<2||!validEmail(customer.email)||!/^[6-9]\d{9}$/.test(customer.phone))throw fail(400,'Enter a valid name, email and mobile before KYC.');
 const db=checkoutDatabase(),quote=pricedCheckout(b.selection,b.billing,await published(db));
 if(!requiresDigio(quote.selection))throw fail(400,'This service does not require pre-payment Digio KYC.');
 const proof=identityHash(customer,quote),{data:existing,error:oldError}=await db.from('livance_digio_kyc').select('*').eq('attempt_id',attempt).maybeSingle();
 if(oldError)throw fail(503,'Digio SQL migration 016 must be applied before verification.');
 if(existing){if(!validSecret(existing,attempt,secret)||!equalHash(existing.identity_hash,proof))throw fail(409,'Plan or identity details have changed. Start a new verification session.');
  return res.set('Cache-Control','no-store').json({id:existing.id,request_id:existing.digio_request_id,identifier:existing.customer_email,status:existing.status,environment:env(),resumed:true});}
 const referenceId='lv_'+attempt.replaceAll('-','');
 const provider=await request('/client/kyc/v2/request/with_template',{method:'POST',body:JSON.stringify({customer_identifier:customer.email,customer_name:customer.name,template_name:process.env.DIGIO_KYC_TEMPLATE,notify_customer:true,generate_access_token:true,reference_id:referenceId})});
 const requestId=String(provider?.id||provider?.request_id||provider?.kyc_request_id||provider?.data?.id||'');
 if(!/^KID[A-Za-z0-9_-]{6,}$/.test(requestId))throw fail(502,'Digio returned an unexpected KYC request ID. Check workflow configuration.');
 const {data:created,error}=await db.from('livance_digio_kyc').insert({attempt_id:attempt,claim_hash:sha(secret),identity_hash:proof,customer_email:customer.email,customer_phone:customer.phone,customer_name:customer.name,selection:quote.selection,billing:quote.billing,digio_request_id:requestId,status:'pending',consent_at:new Date().toISOString(),environment:env()}).select('*').single();
 if(error)throw fail(503,'Digio request was created but could not be saved. Contact support to avoid duplicate KYC charges.');
 res.set('Cache-Control','no-store').status(201).json({id:created.id,request_id:requestId,identifier:customer.email,status:'pending',environment:env(),access_token:provider?.access_token||provider?.token_id||provider?.data?.access_token||null});
}));
router.post('/status',route(async(req,res)=>{
 throttle(req,'status');
 const attempt=String(req.body?.attempt||''),secret=String(req.body?.claim_token||'');
 if(!idRE.test(attempt)||!tokenRE.test(secret))throw fail(400,'Invalid verification session.');
 const db=checkoutDatabase(),{data,error}=await db.from('livance_digio_kyc').select('*').eq('attempt_id',attempt).maybeSingle();
 if(error)throw fail(503,'Unable to load Digio verification.');if(!validSecret(data,attempt,secret))throw fail(404,'Verification not found.');
 let row=await reconcile(db,data);
 res.set('Cache-Control','no-store').json({status:row.status,verified_at:row.verified_at||null,request_id:row.digio_request_id});
}));
export async function ensureVerifiedKyc(db,{attempt,secret,customer,quote}){
 if(!requiresDigio(quote.selection))return null;
 if(!configured())throw fail(503,'Digio verification is required before purchasing this service.');
 const person=normPerson(customer),{data,error}=await db.from('livance_digio_kyc').select('*').eq('attempt_id',attempt).maybeSingle();
 if(error||!data)throw fail(409,'Complete Digio KYC before payment.');
 if(!validSecret(data,attempt,secret)||!equalHash(data.identity_hash,identityHash(person,quote))||data.environment!==env())throw fail(409,'Identity or plan details changed after KYC. Start verification again.');
 if(Date.now()-Date.parse(data.consent_at)>48*3600000)throw fail(409,'KYC verification expired; start again.');
 const current=await reconcile(db,data);
 if(current.status!=='verified')throw fail(409,'Digio KYC is not yet verified. Complete verification or contact support for a review.');
 return current;
}
router.use((err,_req,res,_next)=>{console.error('[digio KYC]',err.status||500,err.message);res.status(err.status||500).json({error:err.status?err.message:'Digio verification is temporarily unavailable.'});});
export default router;
