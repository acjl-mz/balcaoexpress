import { NextRequest, NextResponse } from "next/server";
import { hasBackofficeAccess } from "@/lib/backoffice/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const commercial = ["new","under_review","proposal_sent","accepted","declined"] as const;
const operational = ["received","awaiting_documents","ready","in_progress","in_review","completed","cancelled"] as const;
const financial = ["not_due","pending","partially_paid","paid","failed","refunded"] as const;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await hasBackofficeAccess())) return NextResponse.json({error:"Sessão inválida."},{status:401});
  const origin=request.headers.get("origin");
  if(origin && origin!==request.nextUrl.origin) return NextResponse.json({error:"Pedido não autorizado."},{status:403});
  try {
    const {id}=await params;
    const body=await request.json() as {commercial_status?:string;operational_status?:string;financial_status?:string;amount_total?:number|null;payment_id?:string;payment_status?:"verified"|"rejected";review_note?:string};
    const db=createAdminSupabaseClient();
    const {data:current,error:loadError}=await db.from("service_requests").select("id,reference,amount_total,amount_paid").eq("id",id).maybeSingle();
    if(loadError||!current) return NextResponse.json({error:"Pedido não encontrado."},{status:404});
    const changes:Record<string,unknown>={updated_at:new Date().toISOString()};
    if(body.commercial_status){if(!commercial.includes(body.commercial_status as typeof commercial[number]))return NextResponse.json({error:"Estado comercial inválido."},{status:400});changes.commercial_status=body.commercial_status;}
    if(body.operational_status){if(!operational.includes(body.operational_status as typeof operational[number]))return NextResponse.json({error:"Estado operacional inválido."},{status:400});changes.operational_status=body.operational_status;}
    if(body.financial_status){if(!financial.includes(body.financial_status as typeof financial[number]))return NextResponse.json({error:"Estado financeiro inválido."},{status:400});changes.financial_status=body.financial_status;}
    if(body.amount_total!==undefined){if(body.amount_total!==null&&(!Number.isFinite(body.amount_total)||body.amount_total<0||body.amount_total<Number(current.amount_paid)))return NextResponse.json({error:"Valor total inválido."},{status:400});changes.amount_total=body.amount_total;}
    if(Object.keys(changes).length===1&&!body.payment_id)return NextResponse.json({error:"Nenhuma alteração indicada."},{status:400});
    if(Object.keys(changes).length>1){
      const {error}=await db.from("service_requests").update(changes).eq("id",id);
      if(error)throw error;
      await db.from("request_history").insert({request_id:id,event_type:"request_status_updated",description:"Estado do pedido actualizado pela equipa ACJL.",metadata:changes,actor_type:"staff"});
    }
    if(body.payment_id&&body.payment_status){
      if(!["verified","rejected"].includes(body.payment_status))return NextResponse.json({error:"Estado de pagamento inválido."},{status:400});
      const {data:payment,error}=await db.from("payment_submissions").select("id,amount,status").eq("id",body.payment_id).eq("request_id",id).maybeSingle();
      if(error||!payment)return NextResponse.json({error:"Comprovativo não encontrado."},{status:404});
      if(payment.status!=="pending_review")return NextResponse.json({error:"Este comprovativo já foi analisado."},{status:409});
      const {error:updateError}=await db.from("payment_submissions").update({status:body.payment_status,reviewed_at:new Date().toISOString(),review_note:(body.review_note||"").slice(0,1000)}).eq("id",body.payment_id);
      if(updateError)throw updateError;
      if(body.payment_status==="verified"){
        const {data:verified,error:sumError}=await db.from("payment_submissions").select("amount").eq("request_id",id).eq("status","verified");
        if(sumError)throw sumError;
        const paid=(verified||[]).reduce((sum,item)=>sum+Number(item.amount),0);
        const total=body.amount_total!==undefined?body.amount_total:current.amount_total;
        const financialStatus=total!==null&&paid>=Number(total)?"paid":paid>0?"partially_paid":"pending";
        await db.from("service_requests").update({amount_paid:paid,financial_status:financialStatus,updated_at:new Date().toISOString()}).eq("id",id);
      }
      await db.from("request_history").insert({request_id:id,event_type:"bank_payment_"+body.payment_status,description:body.payment_status==="verified"?"Comprovativo bancário validado pela ACJL.":"Comprovativo bancário rejeitado pela ACJL.",metadata:{payment_id:body.payment_id,review_note:body.review_note||null},actor_type:"staff"});
    }
    return NextResponse.json({success:true});
  }catch(error){console.error("Back-office request update failed",error);return NextResponse.json({error:"Não foi possível actualizar o processo."},{status:500});}
}
