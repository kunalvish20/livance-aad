// Guest checkout is an additive adapter over the existing, server-authoritative
// Razorpay/Supabase checkout. No public Supabase access to payment tables.
import {Router} from 'express';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {smtpConfigured,smtpSend} from './smtp-mailer.js';
import {ensureVerifiedKyc} from './digio.js';
import {applyGuestCoupon} from './discounts.js';
import {buildGuestPdf,sellerConfigured} from './pdf-receipt.js';
import {checkoutReady,checkoutSetupIssue,pricedCheckout,checkoutDatabase,checkoutMode,checkoutKeyId,razorpayCall,reconcileCheckoutOrder,verifyCheckoutSignature,checkoutUser} from './checkout.js';

const router=Router(),MAX_ATTEMPTS=8,rate=new Map();
const fail=(status,message)=>Object.assign(new Error(message),{status});
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=t=>createHash('sha256').update(String(t)).digest('hex');
const token=()=>randomBytes(32).toString('base64url');
const validToken=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
const text=(x,n=120)=>String(x??'').trim().slice(0,n);
const normalEmail=x=>text(x,254).toLowerCase();
const digits=x=>String(x||'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');
const recipient=x=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x);
const safeOrder=x=>({id:x.id,status:x.status,kind:x.kind,mode:x.mode,key_id:checkoutKeyId,currency:x.currency,amount_paise:x.amount_paise,
  selection:x.selection,quote:x.quote,razorpay_order_id:x.razorpay_order_id,razorpay_payment_id:x.razorpay_payment_id,
  paid_at:x.paid_at,booking_request_id:x.booking_request_id,claimed:!!x.user_id});
function gate(req){
 const key=String(req.ip||req.socket?.remoteAddress||'unknown').slice(0,130),now=Date.now();
 if(rate.size>7000)rate.clear();const item=rate.get(key)||{end:now+3600000,count:0};
 if(now>item.end){item.end=now+3600000;item.count=0;}item.count++;rate.set(key,item);
 if(item.count>MAX_ATTEMPTS)throw fail(429,'Too many checkout attempts. Please retry later.');
}
function configIssue(){if(!checkoutReady())return checkoutSetupIssue();if(!smtpConfigured())return 'Configure SMTP before accepting guest payments so paid bookings can be recovered by email.';if(!process.env.RAZORPAY_WEBHOOK_SECRET)return 'Configure Razorpay captured-payment webhook before enabling guest payments: browser-only verification cannot recover closed sessions.';return null;}
const getOrder=async (id,db)=>{if(!uuid.test(String(id)))throw fail(400,'Invalid checkout reference.');
 const {data,error}=await db.from('livance_checkout_orders').select('*').eq('id',id).eq('mode',checkoutMode).maybeSingle();
 if(error)throw fail(503,'Unable to load checkout record; apply SQL 015.');if(!data)throw fail(404,'Checkout not found.');return data;
};
function guestAccess(row,secret){if(!row.guest_claim_hash||!validToken(secret)||hash(secret)!==row.guest_claim_hash&&hash(secret)!==row.guest_recovery_hash)throw fail(404,'Checkout not found.');}
const paidStatus=x=>x?.status==='paid'&&!!x?.paid_at&&!!x?.razorpay_payment_id;
async function currentQuote(b,catalogue,db){return applyGuestCoupon(db,pricedCheckout(b.selection,b.billing,catalogue),b.coupon_code);}
async function catalogue(db){const {data,error}=await db.from('livance_public_state').select('payload').eq('id',1).maybeSingle();if(error||!data?.payload)throw fail(503,'Live service catalogue is unavailable.');return data.payload;}

router.get('/config',(_req,res)=>{const issue=configIssue();res.set('Cache-Control','no-store').json({enabled:!issue,reason:issue||null,mode:checkoutMode,email:smtpConfigured(),pdf:true});});
router.post('/quote',wrap(async(req,res)=>{if(!checkoutReady())throw fail(503,checkoutSetupIssue());gate(req);const db=checkoutDatabase();const result=await currentQuote(req.body||{},await catalogue(db),db);res.json(result);}));
router.post('/orders',wrap(async(req,res)=>{
 const issue=configIssue();if(issue)throw fail(503,issue);gate(req);
 const b=req.body||{},attempt=text(b.attempt,40),secret=b.claim_token;
 if(!uuid.test(attempt)||!validToken(secret))throw fail(400,'A valid checkout session is required.');
 if(b.termsAccepted!==true)throw fail(400,'Accept the Terms, Privacy and Refund policies to continue.');
 const customer=b.customer||{},email=normalEmail(customer.email),phone=digits(customer.phone),name=text(customer.name,120);
 if(!recipient(email)||!/^[6-9]\d{9}$/.test(phone)||name.length<2)throw fail(400,'Enter your name, valid mobile and email.');
 const db=checkoutDatabase();
 const {data:existing,error:oldErr}=await db.from('livance_checkout_orders').select('*').eq('attempt_id',attempt).eq('mode',checkoutMode).maybeSingle();
 if(oldErr)throw fail(503,'Guest checkout migration is not installed. Apply SQL 015.');
 const cost=await currentQuote(b,await catalogue(db),db);
 if(existing){guestAccess(existing,secret);if(existing.guest_email!==email||existing.guest_phone!==phone||JSON.stringify(existing.selection)!==JSON.stringify(cost.selection)||JSON.stringify(existing.billing)!==JSON.stringify(cost.billing)||existing.coupon_code!==(cost.quote.discount_code||null))throw fail(409,'Checkout details changed. Start a new payment attempt.');
  const up=await reconcileCheckoutOrder(existing,db).catch(()=>existing);return res.json(safeOrder(up));
 }
 const verifiedKyc=await ensureVerifiedKyc(db,{attempt,secret,customer,quote:cost});
 const {error:expireError}=await db.from('livance_checkout_orders').update({status:'expired',updated_at:new Date().toISOString()}).eq('status','created').lt('hold_until',new Date().toISOString());
 if(expireError)throw fail(503,'Unable to clear expired reservations.');
 const payment=await razorpayCall('/orders',{method:'POST',body:JSON.stringify({amount:cost.quote.amount_paise,currency:'INR',receipt:'lvg_'+randomUUID().replaceAll('-','').slice(0,27),notes:{kind:cost.selection.kind,channel:'guest',intent:attempt}})});
 if(!/^order_[A-Za-z0-9_-]+$/.test(payment.id)||payment.amount!==cost.quote.amount_paise||payment.currency!=='INR')throw fail(502,'Unexpected payment order from Razorpay.');
 const p=cost.selection.params;
 const payload={user_id:null,attempt_id:attempt,member_email:email,mode:checkoutMode,razorpay_order_id:payment.id,
  amount_paise:cost.quote.amount_paise,kind:cost.selection.kind,selection:cost.selection,quote:cost.quote,billing:cost.billing,
  guest_name:name,guest_email:email,guest_phone:phone,guest_claim_hash:hash(secret),
  ...(verifiedKyc?{digio_kyc_id:verifiedKyc.id}:{}),
  ...(cost.quote.discount_code?{coupon_code:cost.quote.discount_code}:{}),
  ...(cost.selection.kind==='meeting_room'?{room_id:p.roomId,booking_date:p.date,start_hour:p.start,end_hour:p.start+p.hours}:cost.selection.kind==='day_pass'?{booking_date:p.date}:{})};
 const {data:created,error:e}=await db.rpc('livance_create_checkout',{p_payload:payload});
 if(e){if(e.code==='23P01')throw fail(409,'Someone just reserved this slot. Choose another one.');console.error('[guest create]',e.code);throw fail(503,'Order created with Razorpay but not saved. No payment started. Review your checkout before retrying.');}
 res.status(201).json(safeOrder(Array.isArray(created)?created[0]:created));
}));
router.post('/verify',wrap(async(req,res)=>{
 const {id,claim_token:secret,razorpay_order_id:orderId,razorpay_payment_id:paymentId,razorpay_signature:signature}=req.body||{};
 const db=checkoutDatabase(),row=await getOrder(id,db);guestAccess(row,secret);
 if(row.razorpay_order_id!==orderId||!verifyCheckoutSignature(orderId,paymentId,signature))throw fail(400,'Invalid Razorpay payment signature.');
 const verified=await reconcileCheckoutOrder(row,db,paymentId);
 if(paidStatus(verified))await ensureGuestDocument(verified).catch(e=>console.error('[guest email]',e.message));
 res.set('Cache-Control','no-store').json(safeOrder(verified));
}));
router.post('/:id/status',wrap(async(req,res)=>{
 const db=checkoutDatabase(),row=await getOrder(req.params.id,db);guestAccess(row,req.body?.claim_token);
 const current=await reconcileCheckoutOrder(row,db).catch(()=>row);
 if(paidStatus(current))await ensureGuestDocument(current).catch(e=>console.error('[guest email]',e.message));
 res.set('Cache-Control','no-store').json(safeOrder(current));
}));
router.post('/claim',wrap(async(req,res)=>{
 const user=await checkoutUser(req),id=text(req.body?.id,40),secret=req.body?.claim_token;
 if(!validToken(secret)||!uuid.test(id))throw fail(400,'Invalid booking recovery code.');
 const db=checkoutDatabase(),row=await getOrder(id,db);guestAccess(row,secret);
 if(!paidStatus(row))throw fail(409,'Payment has not been verified. Check the payment status first.');
 // Never link a paid purchase to a different account or to an unconfirmed address.
 // Give the UI a stable, non-sensitive state; only the server log includes diagnostics.
 if(normalEmail(user.email)!==normalEmail(row.guest_email)){
  console.warn('[guest claim] EMAIL_MISMATCH',id);
  return res.status(409).json({ok:false,code:'PURCHASING_EMAIL_REQUIRED',error:'Your payment is saved.'});
 }
 if(!user.email_confirmed_at){
  console.info('[guest claim] EMAIL_CONFIRMATION_PENDING',id);
  return res.status(409).json({ok:false,code:'EMAIL_CONFIRMATION_PENDING',error:'Your payment is saved.'});
 }
 const {data:bookingId,error}=await db.rpc('livance_claim_guest_checkout',{p_order_id:id,p_user_id:user.id,p_claim_hash:hash(secret)});
 if(error){
  console.error('[guest claim]',error.code||'DB_ERROR',error.message);
  return res.status(409).json({ok:false,code:'BOOKING_LINK_PENDING',error:'Your payment is saved.'});
 }
 res.set('Cache-Control','no-store').json({ok:true,booking_request_id:bookingId,account_email:user.email});
}));

// Email status is a DB-backed outbox. SMTP acceptance is recorded, not inbox delivery.
export async function ensureGuestDocument(row,{force=false}={}){
 if(!row?.guest_claim_hash||!paidStatus(row))return null;
 const db=checkoutDatabase();
 const docType=sellerConfigured()&&!row.quote?.override?'tax_invoice':'payment_receipt';
 const {data:inserted,error:addError}=await db.from('livance_guest_documents').upsert({order_id:row.id,document_type:docType},{onConflict:'order_id',ignoreDuplicates:true}).select('*').maybeSingle();
 if(addError)throw fail(503,'Unable to create payment document.');
 let doc=inserted;if(!doc){const r=await db.from('livance_guest_documents').select('*').eq('order_id',row.id).single();if(r.error)throw fail(503,'Unable to load payment document.');doc=r.data;}
 if(row.crm_lead_id){const crm=await db.from('livance_enquiries').update({stage:'won'}).eq('id',row.crm_lead_id);if(crm.error)console.error('[guest CRM update]',crm.error.code);}
 if(doc.email_status==='sent'&&!force)return doc;
 if(doc.email_status==='sending'&&Date.now()-Date.parse(doc.updated_at)<5*60000)return doc;
 const reserved=await db.from('livance_guest_documents').update({email_status:'sending',updated_at:new Date().toISOString(),email_attempts:doc.email_attempts+1}).eq('id',doc.id).eq('email_status',doc.email_status).select('*').maybeSingle();
 if(reserved.error||!reserved.data)return doc;
 // A fresh recovery code is generated for each retry; browser claim token stays valid.
 const recovery=token();
 const saved=await db.from('livance_checkout_orders').update({guest_recovery_hash:hash(recovery)}).eq('id',row.id);
 if(saved.error)throw fail(503,'Unable to prepare secure booking recovery.');
 const file=buildGuestPdf(row,reserved.data);
 const base=(process.env.PUBLIC_SITE_URL||'https://livance.co.in').replace(/\/$/,'');
 if(!/^https:\/\//.test(base)&&process.env.NODE_ENV==='production')throw fail(503,'PUBLIC_SITE_URL must be HTTPS in production.');
 const link=`${base}/user-login#livance_claim=${row.id}.${recovery}`;
 const title=file.tax?'GST tax invoice':'Verified payment receipt';
 const message=`Payment received and verified by Livance.\n\n${title}: ${file.number}\nService: ${row.kind.replaceAll('_',' ')}\nAmount: INR ${(row.amount_paise/100).toFixed(2)}\nPayment reference: ${row.razorpay_payment_id}\n\nTo access your customer dashboard, sign in or create an account using ${row.guest_email}.\nSecure booking recovery link: ${link}\n\nDo not pay again if you have already been charged. Contact hello@livance.co.in for assistance.`;
 try{
  const providerId=await smtpSend({to:row.guest_email,subject:`Livance ${title} ${file.number}`,text:message,
   html:`<main style="font-family:Arial,sans-serif;max-width:600px"><h1>Livance payment confirmed</h1><p>Your ${file.tax?'GST tax invoice':'payment receipt'} is attached.</p><p><b>Reference:</b> ${file.number}</p><p><b>Amount:</b> INR ${(row.amount_paise/100).toFixed(2)}</p><p>To see your booking, <a href="${link}">sign in or create an account</a> with the email used to purchase. This link is private; do not forward it.</p></main>`,
   attachments:[{filename:file.filename,content:file.content,contentType:'application/pdf'}]});
  const saved=await db.from('livance_guest_documents').update({email_status:'sent',smtp_message_id:providerId,email_sent_at:new Date().toISOString(),email_last_error:null,updated_at:new Date().toISOString()}).eq('id',doc.id);
  if(saved.error)console.error('[guest mail log]',saved.error.code);
  return doc;
 }catch(e){
  await db.from('livance_guest_documents').update({email_status:'failed',email_last_error:text(e.message,250),updated_at:new Date().toISOString()}).eq('id',doc.id);
  throw e;
 }
}
// Claimed customers download exactly the PDF document created for their own captured payment.
// The booking secret is NEVER accepted as public document authorization.
router.get('/my/:id/document',wrap(async(req,res)=>{
 const user=await checkoutUser(req),db=checkoutDatabase();
 const row=await getOrder(req.params.id,db);
 if(!row.guest_claim_hash||row.user_id!==user.id||!paidStatus(row))throw fail(404,'Your payment document was not found.');
 const {data:doc,error}=await db.from('livance_guest_documents').select('*').eq('order_id',row.id).maybeSingle();
 if(error||!doc)throw fail(404,'Your payment document is not yet available.');
 const pdf=buildGuestPdf(row,doc);
 res.set({'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${pdf.filename}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
 res.send(pdf.content);
}));

// Restricted retry from CRM admin; never exposes guest claim or recovery hashes.
router.post('/admin/:id/resend',wrap(async(req,res)=>{
 const user=await checkoutUser(req),db=checkoutDatabase();
 const {data:profile,error}=await db.from('profiles').select('role').eq('id',user.id).maybeSingle();
 if(error||profile?.role!=='admin')throw fail(403,'Administrator access required.');
 const row=await getOrder(req.params.id,db);if(!paidStatus(row)||!row.guest_claim_hash)throw fail(404,'Paid guest order unavailable.');
 await ensureGuestDocument(row,{force:true});res.json({ok:true});
}));
router.use((err,_req,res,_next)=>{console.error('[guest checkout]',err.status||500,err.code||'');res.status(err.status||500).json({error:err.status?err.message:'Guest checkout is temporarily unavailable.'});});
export default router;
