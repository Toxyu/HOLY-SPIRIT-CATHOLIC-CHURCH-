"use client";
import {useEffect,useState} from "react";
type Receipt={receipt_number:string;transaction_id:string;payer_name:string;login_id:string;payment_purpose:string;payment_category:string;amount_kes:number;phone:string;mpesa_receipt:string;account_reference:string;jumuia_name:string|null;zone_name:string|null;family_name:string|null;jumuia_name_entered:string|null;zone_name_entered:string|null;issued_at:string;name_evidence:{payer_name_entered:string;profile_name_snapshot:string|null;mpesa_account_name_entered:string|null;provider_payer_name:string|null;name_match_status:string}|null};
export default function ReceiptView({transactionId}:{transactionId:string}){
 const [receipt,setReceipt]=useState<Receipt|null>(null);const [error,setError]=useState("");const [resourceId,setResourceId]=useState("");
 useEffect(()=>{const q=new URLSearchParams(window.location.search);setResourceId(q.get("resource")||"");let active=true;fetch("/api/payments/receipt?id="+encodeURIComponent(transactionId),{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Receipt unavailable.");return d as Receipt}).then(d=>{if(active)setReceipt(d)}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load receipt.")});return()=>{active=false}},[transactionId]);
 if(error)return <main style={{maxWidth:760,margin:"48px auto",padding:24,color:"inherit"}}><h1>Church receipt</h1><p role="alert">{error}</p><a href="/account">Sign in ↗</a></main>;
 if(!receipt)return <main style={{maxWidth:760,margin:"48px auto",padding:24}}><p>Loading verified receipt…</p></main>;
 const issued=new Intl.DateTimeFormat("en-KE",{dateStyle:"full",timeStyle:"medium",timeZone:"Africa/Nairobi"}).format(new Date(receipt.issued_at));
 return <main style={{maxWidth:760,margin:"36px auto",padding:24,color:"#171717",background:"#fff",borderRadius:18,fontFamily:"Arial,sans-serif",boxShadow:"0 12px 50px #0002"}}>
  <style>{`@media print{body{background:#fff!important}.no-print{display:none!important}main{box-shadow:none!important;margin:0!important;max-width:none!important;border:0!important}} .receipt-line{display:flex;justify-content:space-between;gap:20px;padding:12px 0;border-bottom:1px solid #ddd}.receipt-label{color:#555}.receipt-value{text-align:right;font-weight:600;overflow-wrap:anywhere}`}</style>
  <div style={{textAlign:"center",borderBottom:"2px solid #b08a35",paddingBottom:18}}>
   <div style={{fontSize:28,color:"#b08a35"}}>✝</div><h1 style={{fontSize:24,margin:"8px 0"}}>HOLY SPIRIT CATHOLIC CHURCH</h1><p style={{margin:0,color:"#555"}}>Ruai Parish · St. Peter's · Nairobi, Kenya</p><h2 style={{fontSize:20,letterSpacing:2,marginTop:24}}>OFFICIAL PAYMENT RECEIPT</h2>
  </div>
  <div style={{display:"flex",justifyContent:"space-between",gap:12,margin:"20px 0",flexWrap:"wrap"}}><div><small style={{color:"#666"}}>CHURCH RECEIPT NUMBER</small><div style={{fontSize:20,fontWeight:700}}>{receipt.receipt_number}</div></div><div style={{textAlign:"right"}}><small style={{color:"#666"}}>ISSUED (EAT)</small><div style={{fontWeight:600}}>{issued}</div></div></div>
  <div className="receipt-line"><span className="receipt-label">Payer name (entered)</span><span className="receipt-value">{receipt.payer_name}</span></div>
  <div className="receipt-line"><span className="receipt-label">Profile name on member account</span><span className="receipt-value">{receipt.name_evidence?.profile_name_snapshot||"Not available"}</span></div>
  <div className="receipt-line"><span className="receipt-label">M-Pesa account name supplied</span><span className="receipt-value">{receipt.name_evidence?.mpesa_account_name_entered||"Not supplied"}</span></div>
  <div className="receipt-line"><span className="receipt-label">Name returned by Safaricom</span><span className="receipt-value">{receipt.name_evidence?.provider_payer_name||"Not returned in STK callback"}</span></div>
  <div className="receipt-line"><span className="receipt-label">Name comparison</span><span className="receipt-value">{(receipt.name_evidence?.name_match_status||"provider_name_unavailable").replaceAll("_"," ")}</span></div>
  <div className="receipt-line"><span className="receipt-label">Permanent member login ID</span><span className="receipt-value">{receipt.login_id}</span></div>
  <div className="receipt-line"><span className="receipt-label">Payment purpose</span><span className="receipt-value">{receipt.payment_purpose.toUpperCase()}</span></div>
  <div className="receipt-line"><span className="receipt-label">Category / description</span><span className="receipt-value">{receipt.payment_category}</span></div>
  <div className="receipt-line"><span className="receipt-label">Amount received</span><span className="receipt-value">KES {receipt.amount_kes.toLocaleString("en-KE")}</span></div>
  <div className="receipt-line"><span className="receipt-label">M-Pesa phone</span><span className="receipt-value">{receipt.phone}</span></div>
  <div className="receipt-line"><span className="receipt-label">Safaricom M-Pesa receipt</span><span className="receipt-value">{receipt.mpesa_receipt}</span></div>
  <div className="receipt-line"><span className="receipt-label">Church payment reference</span><span className="receipt-value">{receipt.account_reference}</span></div>
  <div className="receipt-line"><span className="receipt-label">Jumuiya entered for this tithe</span><span className="receipt-value">{receipt.jumuia_name_entered||receipt.jumuia_name||"Not supplied"}</span></div>
  <div className="receipt-line"><span className="receipt-label">Zone entered for this tithe</span><span className="receipt-value">{receipt.zone_name_entered||receipt.zone_name||"Not supplied"}</span></div>
  <div className="receipt-line"><span className="receipt-label">Family</span><span className="receipt-value">{receipt.family_name||"Not supplied"}</span></div>
  <p style={{marginTop:24,fontSize:13,color:"#555"}}>This receipt is generated only after server-side verification of the M-Pesa transaction. Keep the M-Pesa receipt code for independent reconciliation. This digital receipt is an official church record; it does not replace the Safaricom confirmation message.</p>
  {resourceId&&<p className="no-print" style={{marginTop:20}}><a href={"/api/resources/"+encodeURIComponent(resourceId)+"/download"} style={{color:"#6d4b00",fontWeight:700}}>Open purchased PDF ↗</a></p>}
  <div className="no-print" style={{display:"flex",gap:12,marginTop:24,flexWrap:"wrap"}}><button onClick={()=>window.print()} style={{padding:"12px 20px",border:0,borderRadius:8,background:"#161616",color:"#fff",fontWeight:700}}>Print / Save as PDF</button><a href="/account" style={{padding:"12px 16px",color:"#333"}}>Member account</a><a href="/giving" style={{padding:"12px 16px",color:"#333"}}>Giving</a></div>
 </main>;
}
