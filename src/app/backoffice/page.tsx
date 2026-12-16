import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, ClipboardList, Clock3, Wallet, FileCheck2, ListTodo } from "lucide-react";
import { hasBackofficeAccess } from "@/lib/backoffice/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { BackofficeLogoutButton } from "@/components/BackofficeLogoutButton";
import { BackofficeStaffManager } from "@/components/BackofficeStaffManager";
import { getBackofficeStaff } from "@/lib/backoffice/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Back-office | BalcaoExpress" };

export default async function BackofficeDashboard() {
  if (!(await hasBackofficeAccess())) redirect("/backoffice/entrar");
  const staff = await getBackofficeStaff();
  const db = createAdminSupabaseClient();
  const maputoDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Maputo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const maputoStart = new Date(`${maputoDate}T00:00:00+02:00`);
  const tomorrow = new Date(maputoStart.getTime() + 24 * 60 * 60 * 1000);
  const [requestsResult, paymentsResult, totalResult, awaitingResult, todayResult] = await Promise.all([
    db.from("service_requests").select("id,reference,service_name,commercial_status,financial_status,operational_status,amount_total,amount_paid,submitted_at,customer_id").order("submitted_at", { ascending: false }).limit(100),
    db.from("payment_submissions").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
    db.from("service_requests").select("id", { count: "exact", head: true }),
    db.from("service_requests").select("id", { count: "exact", head: true }).in("commercial_status", ["new", "under_review"]),
    db.from("service_requests").select("id", { count: "exact", head: true }).gte("submitted_at", maputoStart.toISOString()).lt("submitted_at", tomorrow.toISOString()),
  ]);
  if (requestsResult.error) throw new Error("Não foi possível carregar os pedidos.");
  const requests = requestsResult.data || [];
  const customerIds = [...new Set(requests.map(item => item.customer_id))];
  const customersResult = customerIds.length ? await db.from("customers").select("id,name,phone,email,company").in("id", customerIds) : { data: [], error: null };
  if (customersResult.error) throw new Error("Não foi possível carregar os contactos.");
  const customers = new Map((customersResult.data || []).map(item => [item.id, item]));
  if (totalResult.error || awaitingResult.error || todayResult.error || paymentsResult.error) throw new Error("Não foi possível carregar os indicadores operacionais.");
  const todayCount = todayResult.count || 0;
  const awaiting = awaitingResult.count || 0;
  const money = (value: number | null) => value == null ? "Por definir" : new Intl.NumberFormat("pt-MZ",{style:"currency",currency:"MZN",maximumFractionDigits:2}).format(value);
  return <main className="backoffice-dashboard"><div className="backoffice-wrap">
    <div className="backoffice-topline"><div><span className="eyebrow">ACJL · GESTÃO INTERNA</span><h1>Back-office</h1><p>Pedidos, clientes e validação de pagamentos num só espaço.</p></div><BackofficeLogoutButton/></div>
    <div className="backoffice-stats">
      <article><span><ClipboardList size={18}/> Pedidos registados</span><strong>{totalResult.count || 0}</strong><small>Total de processos registados</small></article>
      <article><span><Clock3 size={18}/> Em análise</span><strong>{awaiting}</strong><small>Novos ou em revisão</small></article>
      <article><span><Wallet size={18}/> Comprovativos pendentes</span><strong>{paymentsResult.count || 0}</strong><small>Aguardam conferência manual</small></article>
      <article><span><FileCheck2 size={18}/> Recebidos hoje</span><strong>{todayCount}</strong><small>Dia local em Maputo</small></article>
    </div>
    <Link className="backoffice-task-center-link" href="/backoffice/tarefas"><span className="backoffice-task-center-icon"><ListTodo size={21}/></span><span><strong>Centro de tarefas</strong><small>Distribuição de trabalho, prazos e acompanhamento da equipa.</small></span><span className="backoffice-task-center-action">Abrir centro <ArrowUpRight size={15}/></span></Link>
    <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">OPERAÇÃO COMERCIAL</span><h2>Pedidos recentes</h2></div><div className="backoffice-panel-tools"><span>{requests.length} registos</span><Link href="/backoffice/pedidos">Ver todos os pedidos <ArrowUpRight size={14}/></Link></div></div>
      {requests.length ? <div className="backoffice-table-wrap"><table className="backoffice-table"><thead><tr><th>Referência</th><th>Cliente</th><th>Serviço</th><th>Estado</th><th>Valor</th><th></th></tr></thead><tbody>
        {requests.map(item=>{const customer=customers.get(item.customer_id);return <tr key={item.id}><td><strong>{item.reference}</strong><small>{new Date(item.submitted_at).toLocaleDateString("pt-MZ")}</small></td><td>{customer?.name || "—"}<small>{customer?.phone || customer?.email || "Sem contacto"}</small></td><td>{item.service_name}</td><td><span className={"status-pill status-"+item.operational_status}>{item.operational_status.replaceAll("_"," ")}</span></td><td>{money(item.amount_total)}</td><td><Link className="backoffice-open" href={"/backoffice/pedidos/"+item.id}>Abrir <ArrowUpRight size={14}/></Link></td></tr>})}
      </tbody></table></div> : <div className="backoffice-empty"><ClipboardList size={28}/><h3>Ainda não existem pedidos</h3><p>Os pedidos submetidos no site aparecerão aqui automaticamente.</p></div>}
    </section>
    {staff?.role === "super_admin" && <BackofficeStaffManager/>}
    <p className="backoffice-footnote">Os comprovativos bancários são sempre validados manualmente. A recepção de um ficheiro não confirma o pagamento.</p>
  </div></main>;
}
