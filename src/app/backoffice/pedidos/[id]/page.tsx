import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FileText, Download, UserRound, CreditCard } from "lucide-react";
import { hasBackofficeAccess } from "@/lib/backoffice/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { BackofficeLogoutButton } from "@/components/BackofficeLogoutButton";
import { BackofficeRequestActions } from "@/components/BackofficeRequestActions";
import { BackofficeTaskManager } from "@/components/BackofficeTaskManager";


export const dynamic = "force-dynamic";
export default async function RequestDetail({params}:{params:Promise<{id:string}>}) {
 if(!(await hasBackofficeAccess())) redirect("/backoffice/entrar");
 const {id}=await params; const db=createAdminSupabaseClient();
 const {data:request,error}=await db.from("service_requests").select("*").eq("id",id).maybeSingle();
 if(error) throw new Error("Não foi possível carregar o pedido."); if(!request) notFound();
 const [customerResult,answersResult,paymentsResult,historyResult,documentsResult]=await Promise.all([
  db.from("customers").select("*").eq("id",request.customer_id).maybeSingle(),
  db.from("request_answers").select("*").eq("request_id",id).order("position"),
  db.from("payment_submissions").select("*").eq("request_id",id).order("created_at",{ascending:false}),
  db.from("request_history").select("*").eq("request_id",id).order("created_at",{ascending:false}).limit(30),
  db.from("process_documents").select("*").eq("request_id",id).order("created_at",{ascending:false})
 ]);
 if(customerResult.error||answersResult.error||paymentsResult.error||historyResult.error||documentsResult.error) throw new Error("Não foi possível carregar todos os elementos do processo.");
 const customer=customerResult.data; const payments=paymentsResult.data||[];
 const paymentFiles=await Promise.all(payments.map(async payment=>{const {data}=await db.storage.from("request-private-files").createSignedUrl(payment.proof_path,300);return {id:payment.id,url:data?.signedUrl||null}}));
 const documents=documentsResult.data||[];
 const documentFiles=await Promise.all(documents.map(async document=>{const {data}=await db.storage.from("request-private-files").createSignedUrl(document.storage_path,300);return {id:document.id,url:data?.signedUrl||null}}));
 const money=(value:number|null)=>value==null?"Por definir":new Intl.NumberFormat("pt-MZ",{style:"currency",currency:"MZN"}).format(value);
 return <main className="backoffice-dashboard"><div className="backoffice-wrap">
  <div className="backoffice-detail-top"><Link href="/backoffice/pedidos"><ArrowLeft size={16}/> Voltar aos pedidos</Link><BackofficeLogoutButton/></div>
  <div className="backoffice-topline"><div><span className="eyebrow">PROCESSO · {request.reference}</span><h1>{request.service_name}</h1><p>Recebido em {new Date(request.submitted_at).toLocaleString("pt-MZ")}</p></div><span className={"status-pill status-"+request.operational_status}>{request.operational_status.replaceAll("_"," ")}</span></div>
  <div className="backoffice-detail-grid">
   <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">IDENTIFICAÇÃO</span><h2>Dados do cliente</h2></div><UserRound size={20}/></div>
    <dl className="backoffice-dl"><dt>Nome</dt><dd>{customer?.name||"—"}</dd><dt>Empresa</dt><dd>{customer?.company||"—"}</dd><dt>Telefone / WhatsApp</dt><dd>{customer?.phone||"—"}</dd><dt>Email</dt><dd>{customer?.email||"—"}</dd><dt>NUIT</dt><dd>{customer?.nuit||"—"}</dd><dt>Localização</dt><dd>{customer?.location||"—"}</dd></dl>
   </section>
   <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">ESTADO COMERCIAL</span><h2>Resumo do pedido</h2></div><FileText size={20}/></div>
    <dl className="backoffice-dl"><dt>Estado comercial</dt><dd>{request.commercial_status}</dd><dt>Estado operacional</dt><dd>{request.operational_status}</dd><dt>Estado financeiro</dt><dd>{request.financial_status}</dd><dt>Valor proposto</dt><dd>{money(request.amount_total)}</dd><dt>Valor recebido</dt><dd>{money(request.amount_paid)}</dd></dl>
   </section>
  </div>
  <BackofficeRequestActions id={id} commercialStatus={request.commercial_status} operationalStatus={request.operational_status} amountTotal={request.amount_total} payments={payments.map(payment=>({id:payment.id,status:payment.status}))}/>
  <BackofficeTaskManager requestId={id}/>
  <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">BRIEFING</span><h2>Informação submetida</h2></div></div>
   {(answersResult.data||[]).map(answer=><div className="backoffice-answer" key={answer.id}><strong>{answer.question}</strong><p>{answer.answer}</p></div>)}
  </section>
  <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">CONFERÊNCIA FINANCEIRA</span><h2>Comprovativos bancários</h2></div><CreditCard size={20}/></div>
   {payments.length ? payments.map(payment=>{const file=paymentFiles.find(item=>item.id===payment.id);return <div className="backoffice-payment" key={payment.id}><div><strong>{money(payment.amount)} · {payment.bank_name}</strong><p>Data: {payment.paid_at} · Estado: <span className={"status-pill status-"+payment.status}>{payment.status.replaceAll("_"," ")}</span></p>{payment.transaction_reference&&<small>Referência: {payment.transaction_reference}</small>}</div>{file?.url?<a href={file.url} target="_blank" rel="noreferrer" className="backoffice-open"><Download size={15}/> Ver comprovativo</a>:<span>Ficheiro indisponível</span>}</div>}) : <p className="backoffice-muted">Não foram submetidos comprovativos.</p>}
  </section>
  <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">ARQUIVO DIGITAL</span><h2>Documentos do processo</h2></div></div>
   {documents.length ? documents.map(document=>{const file=documentFiles.find(item=>item.id===document.id);return <div className="backoffice-payment" key={document.id}><div><strong>{document.document_name}</strong><p>{document.mime_type} · {Math.max(1,Math.round(Number(document.file_size)/1024))} KB</p><small>WhatsApp: {document.whatsapp_delivery_status.replaceAll("_"," ")}</small></div>{file?.url?<a href={file.url} target="_blank" rel="noreferrer" className="backoffice-open"><Download size={15}/> Abrir documento</a>:<span>Ficheiro indisponível</span>}</div>}) : <p className="backoffice-muted">Ainda não existem documentos associados a este processo.</p>}
  </section>
  <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">AUDITORIA</span><h2>Histórico do processo</h2></div></div>
   {(historyResult.data||[]).map(event=><div className="backoffice-history" key={event.id}><time>{new Date(event.created_at).toLocaleString("pt-MZ")}</time><div><strong>{event.description}</strong><small>{event.actor_type}</small></div></div>)}
  </section>
 </div></main>;
}
