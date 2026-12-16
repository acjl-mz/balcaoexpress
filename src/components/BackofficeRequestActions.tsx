"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
const commercial=[["new","Novo"],["under_review","Em análise"],["proposal_sent","Proposta enviada"],["accepted","Aceite"],["declined","Recusado"]];
const operational=[["received","Recebido"],["awaiting_documents","A aguardar documentos"],["ready","Pronto"],["in_progress","Em execução"],["in_review","Em revisão"],["completed","Concluído"],["cancelled","Cancelado"]];
export function BackofficeRequestActions({id,commercialStatus,operationalStatus,amountTotal,payments}:{id:string;commercialStatus:string;operationalStatus:string;amountTotal:number|null;payments:{id:string;status:string}[]}) {
 const [commercialValue,setCommercial]=useState(commercialStatus),[operationalValue,setOperational]=useState(operationalStatus),[amount,setAmount]=useState(amountTotal===null?"":String(amountTotal)),[note,setNote]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const router=useRouter();
 async function send(body:Record<string,unknown>){setBusy(true);setMessage("");try{const response=await fetch("/api/backoffice/pedidos/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw new Error(result.error||"Falha ao actualizar.");setMessage("Alterações guardadas.");router.refresh();}catch(e){setMessage(e instanceof Error?e.message:"Erro.");}finally{setBusy(false);}}
 return <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">ACÇÕES DA EQUIPA</span><h2>Actualizar processo</h2></div></div>
 <div className="backoffice-action-grid"><label>Estado comercial<select value={commercialValue} onChange={e=>setCommercial(e.target.value)}>{commercial.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label>Estado operacional<select value={operationalValue} onChange={e=>setOperational(e.target.value)}>{operational.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label>Honorários / valor acordado (MZN)<input type="number" min="0" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></label></div>
 <button className="button dark" disabled={busy} onClick={()=>send({commercial_status:commercialValue,operational_status:operationalValue,amount_total:amount===""?null:Number(amount)})}>{busy?"A guardar…":"Guardar estados e valor"}</button>
 <div className="backoffice-review-list"><h3>Conferência de comprovativos pendentes</h3>{payments.filter(p=>p.status==="pending_review").length?payments.filter(p=>p.status==="pending_review").map(p=><div className="backoffice-review-row" key={p.id}><span>Comprovativo {p.id.slice(0,8)}</span><button disabled={busy} onClick={()=>send({payment_id:p.id,payment_status:"verified",review_note:note})}>Validar</button><button className="reject" disabled={busy} onClick={()=>send({payment_id:p.id,payment_status:"rejected",review_note:note})}>Rejeitar</button></div>):<p className="backoffice-muted">Não há comprovativos pendentes.</p>}</div>
 <label className="backoffice-review-note">Nota de análise (opcional)<textarea value={note} onChange={e=>setNote(e.target.value)} rows={2} maxLength={1000}/></label>
 {message&&<p className="backoffice-action-message" role="status">{message}</p>}
 </section>;
}
