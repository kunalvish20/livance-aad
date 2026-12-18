import React,{useEffect,useState} from 'react';
import {RefreshCw,ShieldCheck} from 'lucide-react';
import {supabase} from './supabase.js';
import './admin-marketing.css';
const fmt=d=>d?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(d)):'—';
async function api(){const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in again.');const r=await fetch('/api/v2/digio/admin',{headers:{Authorization:'Bearer '+session.access_token}});const v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Could not load Digio KYC');return v;}
export default function DigioKycAdmin(){const [rows,R]=useState([]),[busy,B]=useState(false),[error,E]=useState(''),[status,S]=useState('all');
 async function load(){B(true);E('');try{R(await api())}catch(e){E(e.message)}finally{B(false)}}
 useEffect(()=>{load()},[]);
 const shown=rows.filter(x=>status==='all'||x.status===status),count=s=>rows.filter(x=>x.status===s).length;
 return <section className="lv-marketing"><div className="lv-marketing-head"><div><h1>Virtual offices & KYC</h1><p>Digio verification records. A verified identity does not automatically activate a service; the agreement and operations approval remain separate.</p></div><button className="secondary" onClick={load} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
 {error&&<p role="alert" className="alert error">{error}</p>}
 <div className="lv-kyc-tabs">{['all','pending','review','verified','rejected'].map(s=><button className={status===s?'selected':''} key={s} onClick={()=>S(s)} type="button">{s==='all'?'All':s[0].toUpperCase()+s.slice(1)} <span>{s==='all'?rows.length:count(s)}</span></button>)}</div>
 <div className="lv-marketing-table"><div className="lv-marketing-scroll"><table><thead><tr><th>Customer</th><th>Service</th><th>Centre</th><th>KYC status</th><th>Consent received</th><th>Verified</th></tr></thead><tbody>
 {shown.map(x=><tr key={x.id}><td><b>{x.customer_name}</b><small>{x.customer_email}</small></td><td>Virtual office · {x.selection?.params?.plan||'—'}</td><td>{x.selection?.centre||'—'}</td><td><span className={'lv-status '+(x.status==='verified'?'active':'')}>{x.status}</span></td><td>{fmt(x.consent_at)}</td><td>{fmt(x.verified_at)}</td></tr>)}
 {!shown.length&&<tr><td colSpan={6}>{busy?'Loading verification records…':'No matching verification records.'}</td></tr>}
 </tbody></table></div></div><p className="muted" style={{marginTop:14}}><ShieldCheck size={16} style={{verticalAlign:'middle'}}/> KYC can be completed by Digio but activation still requires verified payment, signed documents (when applicable), and administrator approval. No private Aadhaar numbers or provider tokens are shown in this panel.</p></section>;
}
