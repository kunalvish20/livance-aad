/* Guest payment-first flow. Data is never marked paid by the browser. */
(() => {
 const bridge=window.parent?.LIVANCE_BRIDGE,host=window.parent?.LIVANCE_RAZORPAY;
 if(!bridge?.enabled||!host||!window.LIVANCE_CHECKOUT)return;
 let busy=false;
 const money=v=>'₹'+(Number(v||0)/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const msg=(s,error=false)=>{const el=document.querySelector('#pay-err');if(el){el.hidden=false;el.className=error?'alert error':'small muted';el.textContent=s;}else if(error)console.error('[guest checkout]',s);};
 const allowed=x=>['paid','authorized'].includes(x.status);
 const store=(id,secret,email)=>{try{sessionStorage.setItem('livance-pending-claim',JSON.stringify({id,token:secret,email:String(email||'').trim().toLowerCase()}));}catch{}};
 // Mark this tab's payment only after the server confirms it was captured.
 // This prevents an accidental second payment while the customer creates an account.
 const markPaid=id=>{try{sessionStorage.setItem('livance-last-paid-order',String(id));}catch{}};
 const alreadyPaid=()=>{try{const claim=JSON.parse(sessionStorage.getItem('livance-pending-claim')||'null');return Boolean(claim?.id&&claim.id===sessionStorage.getItem('livance-last-paid-order'));}catch{return false;}};
 const clearAttempt=k=>{try{sessionStorage.removeItem(k);}catch{}};
 async function startGuest(selection,billing,customer,estimate,onVerified){
  if(busy)return;
  if(alreadyPaid()){msg('Your payment is saved.');onVerified();return;}
  if(!customer?.email||!customer?.phone||!customer?.name){msg('Fill your name, email and mobile first.',true);return;}
  const button=document.querySelector('#pay-btn'),label=button?.textContent;
  const coupon_code=(document.querySelector('#cp-code')?.dataset.code||'').trim().toUpperCase();
  const release=()=>{busy=false;if(button?.isConnected){button.disabled=false;button.removeAttribute('aria-busy');button.textContent=label;}};
  busy=true;if(button){button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='Checking final amount…';}
  const key='livance-guest-attempt:'+JSON.stringify({selection,billing,coupon_code}),raw=sessionStorage.getItem(key);
  let intent=raw?JSON.parse(raw):null;
  if(selection.kind==='virtual_office'){try{const kyc=JSON.parse(sessionStorage.getItem('livance-vo-kyc')||'null');if(kyc?.attempt&&kyc?.token)intent={attempt:kyc.attempt,token:kyc.token,customer_email:customer.email.trim().toLowerCase(),customer_phone:customer.phone};}catch{}}
  if(intent&&(intent.customer_email!==customer.email.trim().toLowerCase()||intent.customer_phone!==customer.phone))intent=null;
  if(!intent?.attempt||!intent?.token){intent={attempt:crypto.randomUUID(),token:randomToken(),customer_email:customer.email.trim().toLowerCase(),customer_phone:customer.phone};sessionStorage.setItem(key,JSON.stringify(intent));}
  let order;
  try{
   const config=await bridge.guestConfig();if(!config.enabled)throw Error(config.reason||'Guest checkout is currently unavailable.');
   const quote=await bridge.guestQuote({selection,billing,coupon_code});
   const amount=quote.quote?.amount_paise;
   if(!Number.isInteger(amount)||amount<=0)throw Error('The final price is not available.');
   if(estimate!==amount&&!window.confirm('The confirmed price is '+money(amount)+'. Continue?')){release();return;}
   const sdk=host.preload();
   msg('Creating your secure Razorpay order…');
   order=await bridge.guestOrder({selection,billing,coupon_code,customer,termsAccepted:true,attempt:intent.attempt,claim_token:intent.token});
   store(order.id,intent.token,customer.email);
   if(order.status==='paid'){markPaid(order.id);clearAttempt(key);if(selection.kind==='virtual_office')sessionStorage.removeItem('livance-vo-kyc');release();onVerified();return;}
   if(order.status==='authorized'){msg('Payment is authorized. Waiting for capture; please do not pay again.');release();await checkUntilPaid(order,intent.token,onVerified);return;}
   if(!['created','failed'].includes(order.status))throw Error('This checkout has ended. Contact Livance before paying again.');
   await sdk;
   if(button?.isConnected)button.textContent='Opening secure payment…';
   host.open({key:order.key_id,order_id:order.razorpay_order_id,amount:order.amount_paise,currency:'INR',
     name:'Livance',description:'Livance booking · '+money(order.amount_paise),
     prefill:{name:customer.name,email:customer.email,contact:customer.phone},theme:{color:'#D9692A'},retry:{enabled:true},
     handler:async response=>{
       msg('Verifying payment with Razorpay…');
       try{
        const updated=await bridge.guestVerify({id:order.id,claim_token:intent.token,...response});
        if(updated.status==='paid'){markPaid(order.id);clearAttempt(key);if(selection.kind==='virtual_office')sessionStorage.removeItem('livance-vo-kyc');release();onVerified();return;}
        msg('Payment authorization received. Capture pending. Do not pay twice.');release();await checkUntilPaid(order,intent.token,onVerified);
       }catch(e){msg('Payment status is uncertain. Do NOT pay again. '+e.message,true);release();await checkUntilPaid(order,intent.token,onVerified).catch(()=>{});}
     },modal:{ondismiss:()=>{msg('Checkout closed. No new payment has been started. Return here to resume, or use your email recovery link.');release();}}},
     response=>{msg('Payment failed. '+String(response?.error?.description||'Please check your bank and retry safely.'),true);release();});
  }catch(e){msg(e.message||'Checkout unavailable; no payment was initiated.',true);release();}
 }
 async function checkUntilPaid(order,secret,onVerified){
  for(let i=0;i<4;i++){
   await new Promise(resolve=>setTimeout(resolve,2500*(i+1)));
   try{const r=await bridge.guestStatus(order.id,secret);
    if(r.status==='paid'){markPaid(order.id);onVerified();return;}
    if(['refunded','refund_pending','expired','cancelled_no_refund'].includes(r.status)){msg('Payment could not be completed. Please contact Livance support.');return;}
   }catch(e){if(i===3)msg('We cannot confirm the payment yet. Check your email or contact support. Do not pay twice.',true);}
  }
  msg('Payment confirmation is pending. Your booking reference is '+order.id+'. We will email you after verification.');
 }
 function randomToken(){const b=new Uint8Array(32);crypto.getRandomValues(b);return btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
 window.LIVANCE_CHECKOUT.startGuest=startGuest;
})();
