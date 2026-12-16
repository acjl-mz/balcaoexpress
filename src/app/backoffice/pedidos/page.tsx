import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Search, ChevronLeft, ChevronRight, FilterX } from "lucide-react";
import { hasBackofficeAccess } from "@/lib/backoffice/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { BackofficeLogoutButton } from "@/components/BackofficeLogoutButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pedidos | Back-office BalcaoExpress" };

const pageSize = 25;
const commercial = ["new","under_review","proposal_sent","accepted","declined"];
const operational = ["received","awaiting_documents","ready","in_progress","in_review","completed","cancelled"];
const financial = ["not_due","pending","partially_paid","paid","failed","refunded"];
const labels: Record<string,string> = {
  new:"Novo", under_review:"Em análise", proposal_sent:"Proposta enviada", accepted:"Aceite", declined:"Recusado",
  received:"Recebido", awaiting_documents:"A aguardar documentos", ready:"Pronto", in_progress:"Em execução",
  in_review:"Em revisão", completed:"Concluído", cancelled:"Cancelado",
  not_due:"Não vencido", pending:"Pendente", partially_paid:"Parcialmente pago", paid:"Pago", failed:"Falhado", refunded:"Reembolsado"
};
type SearchParams = Promise<{q?:string; commercial?:string; operational?:string; financial?:string; page?:string}>;

export default async function BackofficeRequestsPage({searchParams}:{searchParams:SearchParams}) {
  if (!(await hasBackofficeAccess())) redirect("/backoffice/entrar");
  const params = await searchParams;
  const q = (params.q || "").trim().slice(0,100);
  const commercialFilter = commercial.includes(params.commercial || "") ? params.commercial! : "";
  const operationalFilter = operational.includes(params.operational || "") ? params.operational! : "";
  const financialFilter = financial.includes(params.financial || "") ? params.financial! : "";
  const pageNumber = Math.max(1, Math.min(10000, Number.parseInt(params.page || "1",10) || 1));
  const db = createAdminSupabaseClient();
  let matchingIds: string[] | null = null;

  if (q) {
    const pattern = "%" + q.replace(/[\\%_]/g, "\\$&") + "%";
    const [byReference, byService, byCustomerName, byCustomerEmail, byCustomerPhone] = await Promise.all([
      db.from("service_requests").select("id").ilike("reference",pattern).limit(1000),
      db.from("service_requests").select("id").ilike("service_name",pattern).limit(1000),
      db.from("customers").select("id").ilike("name",pattern).limit(500),
      db.from("customers").select("id").ilike("email",pattern).limit(500),
      db.from("customers").select("id").ilike("phone",pattern).limit(500)
    ]);
    const customerIds = [...new Set([...(byCustomerName.data||[]),...(byCustomerEmail.data||[]),...(byCustomerPhone.data||[])].map(x=>x.id))];
    const byCustomer = customerIds.length ? await db.from("service_requests").select("id").in("customer_id",customerIds).limit(1000) : {data:[]};
    matchingIds = [...new Set([...(byReference.data||[]),...(byService.data||[]),...(byCustomer.data||[])].map(x=>x.id))];
  }

  let query = db.from("service_requests").select("id,reference,service_name,commercial_status,financial_status,operational_status,amount_total,amount_paid,submitted_at,customer_id",{count:"exact"});
  if (commercialFilter) query = query.eq("commercial_status",commercialFilter);
  if (operationalFilter) query = query.eq("operational_status",operationalFilter);
  if (financialFilter) query = query.eq("financial_status",financialFilter);
  if (matchingIds) query = matchingIds.length ? query.in("id",matchingIds) : query.eq("id","00000000-0000-0000-0000-000000000000");
  const from = (pageNumber-1)*pageSize;
  const {data,error,count} = await query.order("submitted_at",{ascending:false}).range(from,from+pageSize-1);
  if (error) throw new Error("Não foi possível carregar a lista de pedidos.");
  const requests = data || [];
  const customerIds = [...new Set(requests.map(item=>item.customer_id))];
  const customersResult = customerIds.length ? await db.from("customers").select("id,name,phone,email,company").in("id",customerIds) : {data:[],error:null};
  if (customersResult.error) throw new Error("Não foi possível carregar os contactos.");
  const customers = new Map((customersResult.data||[]).map(item=>[item.id,item]));
  const total = count || 0;
  const totalPages = Math.max(1,Math.ceil(total/pageSize));
  const money = (value:number|null) => value == null ? "Por definir" : new Intl.NumberFormat("pt-MZ",{style:"currency",currency:"MZN",maximumFractionDigits:2}).format(value);
  const paramsFor = (nextPage:number) => {
    const next = new URLSearchParams();
    if(q) next.set("q",q);
    if(commercialFilter) next.set("commercial",commercialFilter);
    if(operationalFilter) next.set("operational",operationalFilter);
    if(financialFilter) next.set("financial",financialFilter);
    next.set("page",String(nextPage));
    return "/backoffice/pedidos?"+next.toString();
  };

  return <main className="backoffice-dashboard"><div className="backoffice-wrap">
    <div className="backoffice-detail-top"><Link href="/backoffice"><ArrowLeft size={16}/> Painel principal</Link><BackofficeLogoutButton/></div>
    <div className="backoffice-topline"><div><span className="eyebrow">GESTÃO DE PROCESSOS</span><h1>Todos os pedidos</h1><p>Pesquise, filtre e acompanhe os processos submetidos ao BalcaoExpress.</p></div></div>
    <section className="backoffice-panel">
      <form className="backoffice-filters" method="get">
        <label className="backoffice-search"><span>Pesquisar</span><div><Search size={17}/><input name="q" defaultValue={q} placeholder="Referência, serviço, cliente, email ou telefone"/></div></label>
        <label>Estado comercial<select name="commercial" defaultValue={commercialFilter}><option value="">Todos</option>{commercial.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select></label>
        <label>Estado operacional<select name="operational" defaultValue={operationalFilter}><option value="">Todos</option>{operational.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select></label>
        <label>Estado financeiro<select name="financial" defaultValue={financialFilter}><option value="">Todos</option>{financial.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select></label>
        <div className="backoffice-filter-actions"><button className="button dark" type="submit"><Search size={15}/> Aplicar filtros</button><Link href="/backoffice/pedidos"><FilterX size={15}/> Limpar</Link></div>
      </form>
    </section>
    <section className="backoffice-panel">
      <div className="backoffice-panel-head"><div><span className="eyebrow">RESULTADOS</span><h2>{total.toLocaleString("pt-MZ")} processos encontrados</h2></div><span>Página {pageNumber} de {totalPages}</span></div>
      {requests.length ? <div className="backoffice-table-wrap"><table className="backoffice-table"><thead><tr><th>Referência / Data</th><th>Cliente</th><th>Serviço</th><th>Comercial</th><th>Operacional</th><th>Financeiro</th><th>Valor</th><th></th></tr></thead><tbody>
        {requests.map(item=>{const customer=customers.get(item.customer_id);return <tr key={item.id}>
          <td><strong>{item.reference}</strong><small>{new Date(item.submitted_at).toLocaleString("pt-MZ",{timeZone:"Africa/Maputo"})}</small></td>
          <td>{customer?.name||"—"}<small>{customer?.phone||customer?.email||"Sem contacto"}</small></td>
          <td>{item.service_name}</td><td><span className="status-pill">{labels[item.commercial_status]||item.commercial_status}</span></td>
          <td><span className={"status-pill status-"+item.operational_status}>{labels[item.operational_status]||item.operational_status}</span></td>
          <td><span className={"status-pill status-"+item.financial_status}>{labels[item.financial_status]||item.financial_status}</span></td>
          <td>{money(item.amount_total)}</td><td><Link className="backoffice-open" href={"/backoffice/pedidos/"+item.id}>Abrir <ArrowUpRight size={14}/></Link></td>
        </tr>})}
      </tbody></table></div> : <div className="backoffice-empty"><Search size={27}/><h3>Não foram encontrados pedidos</h3><p>Altere os termos de pesquisa ou remova alguns filtros.</p></div>}
      <div className="backoffice-pagination"><span>A mostrar {total===0?0:from+1}–{Math.min(from+pageSize,total)} de {total}</span><div>{pageNumber>1&&<Link href={paramsFor(pageNumber-1)}><ChevronLeft size={16}/> Anterior</Link>}{pageNumber<totalPages&&<Link href={paramsFor(pageNumber+1)}>Seguinte <ChevronRight size={16}/></Link>}</div></div>
    </section>
  </div></main>;
}
