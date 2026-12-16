import { NextRequest, NextResponse } from "next/server";
import { getBackofficeStaff } from "@/lib/backoffice/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const commercial = ["new","under_review","proposal_sent","accepted","declined"] as const;
const operational = ["received","awaiting_documents","ready","in_progress","in_review","completed","cancelled"] as const;

type Payload = {
  commercial_status?: string;
  operational_status?: string;
  amount_total?: number | null;
  payment_id?: string;
  payment_status?: "verified" | "rejected";
  review_note?: string;
};

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getBackofficeStaff();
  if (!actor) return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });

  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Pedido não autorizado." }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await request.json() as Payload;
    const hasPaymentId = typeof body.payment_id === "string" && body.payment_id.length > 0;
    const hasPaymentStatus = body.payment_status !== undefined;

    // Payment review is a single database transaction. Do not combine it
    // with unrelated request edits in the same HTTP operation.
    if (hasPaymentId || hasPaymentStatus) {
      if (!hasPaymentId || !hasPaymentStatus) {
        return NextResponse.json({ error: "A decisão e o comprovativo são obrigatórios." }, { status: 400 });
      }
      if (body.commercial_status !== undefined || body.operational_status !== undefined || body.amount_total !== undefined) {
        return NextResponse.json({ error: "Actualize os dados do processo separadamente da validação do comprovativo." }, { status: 400 });
      }
      if (body.payment_status !== "verified" && body.payment_status !== "rejected") {
        return NextResponse.json({ error: "Decisão de pagamento inválida." }, { status: 400 });
      }
      if (body.review_note !== undefined && (typeof body.review_note !== "string" || body.review_note.length > 1000)) {
        return NextResponse.json({ error: "A nota não pode exceder 1.000 caracteres." }, { status: 400 });
      }

      const db = createAdminSupabaseClient();
      const { data, error } = await db.rpc("review_payment_submission", {
        p_request_id: id,
        p_payment_id: body.payment_id,
        p_status: body.payment_status,
        p_review_note: body.review_note || "",
        p_actor_user_id: actor.user_id
      });
      if (error) {
        const message = error.message || "";
        if (message.includes("already been reviewed")) {
          return NextResponse.json({ error: "Este comprovativo já foi analisado." }, { status: 409 });
        }
        if (message.includes("not found")) {
          return NextResponse.json({ error: "Pedido ou comprovativo não encontrado." }, { status: 404 });
        }
        if (message.includes("Invalid payment review status")) {
          return NextResponse.json({ error: "Decisão de pagamento inválida." }, { status: 400 });
        }
        throw error;
      }
      const result = Array.isArray(data) ? data[0] : data;
      return NextResponse.json({ success: true, payment: result });
    }

    const db = createAdminSupabaseClient();
    const { data: current, error: loadError } = await db
      .from("service_requests")
      .select("id,amount_paid")
      .eq("id", id)
      .maybeSingle();
    if (loadError || !current) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }

    const changes: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.commercial_status !== undefined) {
      if (!commercial.includes(body.commercial_status as typeof commercial[number])) {
        return NextResponse.json({ error: "Estado comercial inválido." }, { status: 400 });
      }
      changes.commercial_status = body.commercial_status;
    }
    if (body.operational_status !== undefined) {
      if (!operational.includes(body.operational_status as typeof operational[number])) {
        return NextResponse.json({ error: "Estado operacional inválido." }, { status: 400 });
      }
      changes.operational_status = body.operational_status;
    }
    if (body.amount_total !== undefined) {
      if ((body.amount_total === null && Number(current.amount_paid) > 0) ||
        (body.amount_total !== null &&
        (typeof body.amount_total !== "number" || !Number.isFinite(body.amount_total) ||
         body.amount_total < 0 || body.amount_total < Number(current.amount_paid)))) {
        return NextResponse.json({ error: "O valor total deve ser válido e não inferior ao valor já recebido." }, { status: 400 });
      }
      changes.amount_total = body.amount_total;
    }
    if (Object.keys(changes).length === 1) {
      return NextResponse.json({ error: "Nenhuma alteração indicada." }, { status: 400 });
    }

    const { error: updateError } = await db.from("service_requests").update(changes).eq("id", id);
    if (updateError) throw updateError;

    const { error: historyError } = await db.from("request_history").insert({
      request_id: id,
      event_type: "request_details_updated",
      description: "Dados do processo actualizados pela equipa ACJL.",
      metadata: { ...changes, actor_user_id: actor.user_id },
      actor_type: "staff"
    });
    if (historyError) throw historyError;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Back-office request update failed", error);
    return NextResponse.json({ error: "Não foi possível actualizar o processo." }, { status: 500 });
  }
}
