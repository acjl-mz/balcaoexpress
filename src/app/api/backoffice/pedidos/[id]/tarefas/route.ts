import { NextRequest, NextResponse } from "next/server";
import { getBackofficeStaff } from "@/lib/backoffice/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses = ["open","in_progress","blocked","completed","cancelled"] as const;
const priorities = ["low","normal","high","urgent"] as const;
type TaskInput = { id?: unknown; title?: unknown; description?: unknown; status?: unknown; priority?: unknown; assigned_to?: unknown; due_at?: unknown };
function validText(value: unknown, min: number, max: number) { return typeof value === "string" && value.trim().length >= min && value.length <= max; }

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getBackofficeStaff();
  if (!actor) return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  try {
    const { id } = await params;
    if (!uuidPattern.test(id)) return NextResponse.json({ error: "Processo inválido." }, { status: 400 });
    const db = createAdminSupabaseClient();
    const [tasksResult, staffResult] = await Promise.all([
      db.from("backoffice_tasks").select("*").eq("request_id", id).order("created_at", { ascending: false }),
      db.from("backoffice_staff").select("user_id,full_name,email").eq("is_active", true).order("full_name")
    ]);
    if (tasksResult.error || staffResult.error) throw tasksResult.error || staffResult.error;
    return NextResponse.json({ tasks: tasksResult.data || [], staff: staffResult.data || [] });
  } catch (error) {
    console.error("Backoffice task list failed", error);
    return NextResponse.json({ error: "Não foi possível carregar as tarefas." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getBackofficeStaff();
  if (!actor) return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Pedido não autorizado." }, { status: 403 });
  try {
    const { id } = await params;
    if (!uuidPattern.test(id)) return NextResponse.json({ error: "Processo inválido." }, { status: 400 });
    const body = await request.json() as TaskInput;
    if (!validText(body.title, 3, 180)) return NextResponse.json({ error: "O título deve ter entre 3 e 180 caracteres." }, { status: 400 });
    if (body.description !== undefined && (typeof body.description !== "string" || body.description.length > 4000)) return NextResponse.json({ error: "A descrição não pode exceder 4.000 caracteres." }, { status: 400 });
    if (body.priority !== undefined && !priorities.includes(body.priority as typeof priorities[number])) return NextResponse.json({ error: "Prioridade inválida." }, { status: 400 });
    if (body.due_at !== undefined && body.due_at !== null && (typeof body.due_at !== "string" || Number.isNaN(Date.parse(body.due_at)))) return NextResponse.json({ error: "Prazo inválido." }, { status: 400 });
    if (body.assigned_to !== undefined && body.assigned_to !== null && (typeof body.assigned_to !== "string" || !uuidPattern.test(body.assigned_to))) return NextResponse.json({ error: "Colaborador inválido." }, { status: 400 });
    const db = createAdminSupabaseClient();
    const [{ data: process, error: processError }, assigneeResult] = await Promise.all([
      db.from("service_requests").select("id").eq("id", id).maybeSingle(),
      body.assigned_to ? db.from("backoffice_staff").select("user_id").eq("user_id", body.assigned_to).eq("is_active", true).maybeSingle() : Promise.resolve({ data: null, error: null })
    ]);
    if (processError || !process) return NextResponse.json({ error: "Processo não encontrado." }, { status: 404 });
    if (body.assigned_to && !assigneeResult.data) return NextResponse.json({ error: "O colaborador seleccionado não está activo." }, { status: 400 });
    const { data, error } = await db.from("backoffice_tasks").insert({
      request_id: id, title: (body.title as string).trim(),
      description: typeof body.description === "string" ? body.description.trim() : "",
      priority: body.priority || "normal", assigned_to: body.assigned_to || null,
      due_at: body.due_at || null, created_by: actor.user_id, updated_by: actor.user_id
    }).select("*").single();
    if (error) throw error;
    return NextResponse.json({ task: data }, { status: 201 });
  } catch (error) {
    console.error("Backoffice task creation failed", error);
    return NextResponse.json({ error: "Não foi possível criar a tarefa." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getBackofficeStaff();
  if (!actor) return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Pedido não autorizado." }, { status: 403 });
  try {
    const { id: requestId } = await params;
    const body = await request.json() as TaskInput;
    if (!uuidPattern.test(requestId) || typeof body.id !== "string" || !uuidPattern.test(body.id)) return NextResponse.json({ error: "Processo ou tarefa inválidos." }, { status: 400 });
    const db = createAdminSupabaseClient();
    const { data: current, error: loadError } = await db.from("backoffice_tasks").select("*").eq("id", body.id).eq("request_id", requestId).maybeSingle();
    if (loadError || !current) return NextResponse.json({ error: "Tarefa não encontrada." }, { status: 404 });
    const changes: Record<string, unknown> = { updated_by: actor.user_id, updated_at: new Date().toISOString() };
    if (body.title !== undefined) { if (!validText(body.title, 3, 180)) return NextResponse.json({ error: "O título deve ter entre 3 e 180 caracteres." }, { status: 400 }); changes.title = body.title.trim(); }
    if (body.description !== undefined) { if (typeof body.description !== "string" || body.description.length > 4000) return NextResponse.json({ error: "A descrição não pode exceder 4.000 caracteres." }, { status: 400 }); changes.description = body.description.trim(); }
    if (body.status !== undefined) { if (!statuses.includes(body.status as typeof statuses[number])) return NextResponse.json({ error: "Estado inválido." }, { status: 400 }); changes.status = body.status; changes.completed_at = body.status === "completed" ? new Date().toISOString() : null; }
    if (body.priority !== undefined) { if (!priorities.includes(body.priority as typeof priorities[number])) return NextResponse.json({ error: "Prioridade inválida." }, { status: 400 }); changes.priority = body.priority; }
    if (body.assigned_to !== undefined) {
      if (body.assigned_to !== null && (typeof body.assigned_to !== "string" || !uuidPattern.test(body.assigned_to))) return NextResponse.json({ error: "Colaborador inválido." }, { status: 400 });
      if (body.assigned_to) { const { data, error } = await db.from("backoffice_staff").select("user_id").eq("user_id", body.assigned_to).eq("is_active", true).maybeSingle(); if (error || !data) return NextResponse.json({ error: "O colaborador seleccionado não está activo." }, { status: 400 }); }
      changes.assigned_to = body.assigned_to;
    }
    if (body.due_at !== undefined) { if (body.due_at !== null && (typeof body.due_at !== "string" || Number.isNaN(Date.parse(body.due_at)))) return NextResponse.json({ error: "Prazo inválido." }, { status: 400 }); changes.due_at = body.due_at; }
    if (Object.keys(changes).length === 2) return NextResponse.json({ error: "Nenhuma alteração indicada." }, { status: 400 });
    const { data, error } = await db.from("backoffice_tasks").update(changes).eq("id", body.id as string).eq("request_id", requestId).select("*").single();
    if (error) throw error;
    return NextResponse.json({ task: data });
  } catch (error) {
    console.error("Backoffice task update failed", error);
    return NextResponse.json({ error: "Não foi possível actualizar a tarefa." }, { status: 500 });
  }
}
