import Link from "next/link";
import {redirect} from "next/navigation";
import {ArrowLeft,ArrowUpRight,ClipboardList,Clock3,AlertTriangle,CheckCircle2,UserRound,CalendarClock,FilterX} from "lucide-react";
import {hasBackofficeAccess} from "@/lib/backoffice/auth";
import {createAdminSupabaseClient} from "@/lib/supabase/admin";
import {BackofficeLogoutButton} from "@/components/BackofficeLogoutButton";

export const dynamic="force-dynamic";
export const metadata={title:"Centro de tarefas | Back-office BalcaoExpress"};
const states=["open","in_progress","blocked","completed","cancelled"] as const;
const priorities=["low","normal","high","urgent"] as const;
const stateLabels:Record<string,string>={open:"Por iniciar",in_progress:"Em execução",blocked:"Bloqueada",completed:"Concluída",cancelled:"Cancelada"};
const priorityLabels:Record<string,string>={low:"Baixa",normal:"Normal",high:"Alta",urgent:"Urgente"};
type Params=Promise<{status?:string;priority?:string;assigned?:string;view?:string;page?:string}>;
export default async function BackofficeTasksPage({searchParams}:{searchParams:Params}){
 if(!(await hasBackofficeAccess()))redirect("/backoffice/entrar");
 const params=await searchParams, db=createAdminSupabaseClient();
 const status=states.includes(params.status as typeof states[number])?params.status!:"";
 const priority=priorities.includes(params.priority as typeof priorities[number])?params.priority!:"";
 const assigned=params.assigned||"", view=params.view==="mine"?"mine":params.view==="overdue"?"overdue":"all";
 const page=Math.max(1,Math.min(1000,Number.parseInt(params.page||"1",10)||1)), pageSize=30;
 const staffResult=await db.from("backoffice_staff").select("user_id,full_name,email").eq("is_active",true).order("full_name");
 if(staffResult.error)throw new Error("Não foi possível carregar a equipa.");
 const staff=staffResult.data||[];
 let query=db.from("backoffice_tasks").select("id,request_id,title,description,status,priority,assigned_to,due_at,created_at,completed_at",{count:"exact"});
 if(status)query=query.eq("status",status);
 if(priority)query=query.eq("priority",priority);
 if(assigned==="unassigned")query=query.is("assigned_to",null);
 else if(assigned)query=query.eq("assigned_to",assigned);
 if(view==="mine"){const current=await (await import("@/lib/backoffice/auth")).getBackofficeStaff();if(current)query=query.eq("assigned_to",current.user_id);}
 const now=new Date();
 if(view==="overdue")query=query.lt("due_at",now.toISOString()).not("status","in",'("completed","cancelled")');
 const from=(page-1)*pageSize;
 const {data,error,count}=await query.order("due_at",{ascending:true,nullsFirst:false}).order("created_at",{ascending:false}).range(from,from+pageSize-1);
 if(error)throw new Error("Não foi possível carregar as tarefas.");
 const tasks=data||[], requestIds=[...new Set(tasks.map(t=>t.request_id))], assigneeIds=[...new Set(tasks.map(t=>t.assigned_to).filter(Boolean))] as string[];
 const [requestsResult,customersResult,allTasksResult]=await Promise.all([
  requestIds.length?db.from("service_requests").select("id,reference,service_name,customer_id").in("id",requestIds):Promise.resolve({data:[],error:null}),
  Promise.resolve({data:[],error:null}),
  db.from("backoffice_tasks").select("id,status,priority,assigned_to,due_at")
 ]);
 if(requestsResult.error||allTasksResult.error)throw new Error("Não foi possível carregar o contexto das tarefas.");
 const requestRows=requestsResult.data||[], customerIds=[...new Set(requestRows.map(r=>r.customer_id))];
 const customerResult=customerIds.length?await db.from("customers").select("id,name,company").in("id",customerIds):{data:[],error:null};
 if(customerResult.error)throw new Error("Não foi possível carregar os clientes.");
 const requestMap=new Map(requestRows.map(r=>[r.id,r])), customerMap=new Map((customerResult.data||[]).map(c=>[c.id,c]));
 const staffMap=new Map(staff.map(s=>[s.user_id,s]));
 const all=allTasksResult.data||[];
 const overdue=all.filter(t=>t.due_at&&new Date(t.due_at)<now&&!["completed","cancelled"].includes(t.status));
 const active=all.filter(t=>["open","in_progress","blocked"].includes(t.status));
 const completed=all.filter(t=>t.status==="completed");
 const unassigned=active.filter(t=>!t.assigned_to);
 const byStaff=staff.map(person=>({person,total:active.filter(t=>t.assigned_to===person.user_id).length,done:completed.filter(t=>t.assigned_to===person.user_id).length,overdue:overdue.filter(t=>t.assigned_to===person.user_id).length})).filter(x=>x.total+x.done>0);
 const total=count||0,totalPages=Math.max(1,Math.ceil(total/pageSize));
 const url=(changes:Record<string,string>)=>{const p=new URLSearchParams();if(status)p.set("status",status);if(priority)p.set("priority",priority);if(assigned)p.set("assigned",assigned);if(view!=="all")p.set("view",view);for(const [k,v] of Object.entries(changes)){if(v)p.set(k,v);else p.delete(k)}return "/backoffice/tarefas?"+p.toString()};
 return <main className="backoffice-dashboard"><div className="backoffice-wrap">
  <div className="backoffice-detail-top"><Link href="/backoffice"><ArrowLeft size={16}/> Painel principal</Link><BackofficeLogoutButton/></div>
  <div className="backoffice-topline"><div><span className="eyebrow">EXECUÇÃO E RESPONSABILIDADES</span><h1>Centro de tarefas</h1><p>Distribua o trabalho, acompanhe prazos e identifique bloqueios entre todos os processos.</p></div></div>
  <div className="backoffice-task-overview">
   <Link href={url({status:""})}><span><ClipboardList size={17}/> Tarefas activas</span><strong>{active.length}</strong><small>Por iniciar, em execução ou bloqueadas</small></Link>
   <Link href={url({view:"overdue",status:"",priority:"",assigned:""})}><span><AlertTriangle size={17}/> Em atraso</span><strong>{overdue.length}</strong><small>Prazo ultrapassado sem conclusão</small></Link>
   <Link href={url({status:"completed",view:"",assigned:""})}><span><CheckCircle2 size={17}/> Concluídas</span><strong>{completed.length}</strong><small>Total de tarefas concluídas</small></Link>
   <Link href={url({status:"open",assigned:"unassigned",view:""})}><span><UserRound size={17}/> Por atribuir</span><strong>{unassigned.length}</strong><small>Tarefas activas sem responsável</small></Link>
  </div>
  <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">CAPACIDADE DA EQUIPA</span><h2>Distribuição por colaborador</h2></div></div>
   {byStaff.length?<div className="backoffice-task-team">{byStaff.map(({person,total:assignedCount,done,overdue:late})=><article key={person.user_id}><div className="backoffice-task-team-person"><span className="backoffice-staff-avatar"><UserRound size={16}/></span><div><strong>{person.full_name}</strong><small>{person.email}</small></div></div><div className="backoffice-task-team-stats"><span><b>{assignedCount}</b> activas</span><span><b>{done}</b> concluídas</span><span className={late?"task-overdue":""}><b>{late}</b> em atraso</span></div></article>)}</div>:<p className="backoffice-muted">Ainda não existem tarefas atribuídas à equipa.</p>}
  </section>
  <section className="backoffice-panel"><div className="backoffice-panel-head"><div><span className="eyebrow">FILA DE TRABALHO</span><h2>Todas as tarefas</h2></div><span>{total.toLocaleString("pt-MZ")} registos</span></div>
   <form className="backoffice-task-filters" method="get"><label>Estado<select name="status" defaultValue={status}><option value="">Todos os estados</option>{states.map(s=><option key={s} value={s}>{stateLabels[s]}</option>)}</select></label><label>Prioridade<select name="priority" defaultValue={priority}><option value="">Todas as prioridades</option>{priorities.map(p=><option key={p} value={p}>{priorityLabels[p]}</option>)}</select></label><label>Responsável<select name="assigned" defaultValue={assigned}><option value="">Toda a equipa</option><option value="unassigned">Por atribuir</option>{staff.map(s=><option key={s.user_id} value={s.user_id}>{s.full_name}</option>)}</select></label><button className="button dark" type="submit">Filtrar</button><Link href="/backoffice/tarefas"><FilterX size={14}/> Limpar</Link></form>
   {tasks.length?<div className="backoffice-task-list">{tasks.map(task=>{const process=requestMap.get(task.request_id),customer=process?customerMap.get(process.customer_id):null,person=task.assigned_to?staffMap.get(task.assigned_to):null,late=task.due_at&&new Date(task.due_at)<now&&!["completed","cancelled"].includes(task.status);return <article className="backoffice-task-row" key={task.id}>
    <div className="backoffice-task-row-top"><div><strong>{task.title}</strong><p>{task.description||"Sem detalhes adicionais."}</p><small className="backoffice-task-process"><Link href={"/backoffice/pedidos/"+task.request_id}>{process?.reference||"Abrir processo"} · {process?.service_name||"Processo"} <ArrowUpRight size={12}/></Link>{customer?.name?" · "+customer.name:""}</small></div><span className={"backoffice-task-priority priority-"+task.priority}>{priorityLabels[task.priority]}</span></div>
    <div className="backoffice-task-meta"><span><UserRound size={13}/>{person?.full_name||"Por atribuir"}</span><span className={late?"task-overdue":""}><CalendarClock size={13}/>{task.due_at?new Date(task.due_at).toLocaleString("pt-MZ",{timeZone:"Africa/Maputo"}):"Sem prazo"}{late?" · Em atraso":""}</span><span className={"backoffice-task-status task-status-"+task.status}>{stateLabels[task.status]}</span></div>
   </article>})}</div>:<div className="backoffice-empty"><ClipboardList size={26}/><h3>Não existem tarefas neste filtro</h3><p>Crie tarefas a partir do detalhe de cada pedido para organizar a execução.</p></div>}
   <div className="backoffice-pagination"><span>A mostrar {total?from+1:0}–{Math.min(from+pageSize,total)} de {total}</span><div>{page>1&&<Link href={url({page:String(page-1)})}>Anterior</Link>}{page<totalPages&&<Link href={url({page:String(page+1)})}>Seguinte</Link>}</div></div>
  </section>
  <p className="backoffice-footnote">As alterações de estado, responsáveis e conclusão são registadas no histórico de cada processo.</p>
 </div></main>;
}
