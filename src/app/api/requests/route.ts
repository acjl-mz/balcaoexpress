import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { randomUUID } from "node:crypto";
import { getService } from "@/lib/catalog";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

type ClientDetails = { name?: string; company?: string; phone?: string; email?: string; nuit?: string; location?: string };
type PaymentDetails = { bank?: string; amount?: string; paidAt?: string; transactionReference?: string };
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9\s().-]{8,20}$/;
const allowedFiles: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
const MAX_PROOF_SIZE = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  let uploadedPath: string | null = null;
  let supabase: ReturnType<typeof createAdminSupabaseClient> | null = null;
  try {
    const form = await request.formData();
    const service = getService(String(form.get("serviceSlug") || ""));
    const client = JSON.parse(String(form.get("client") || "{}")) as ClientDetails;
    const answers = JSON.parse(String(form.get("answers") || "[]"));
    const payment = JSON.parse(String(form.get("payment") || "{}")) as PaymentDetails;
    const proof = form.get("paymentProof");
    const accepted = form.get("accepted") === "true";

    if (!service || !accepted) return NextResponse.json({ error: "Pedido inválido ou termos não aceites." }, { status: 400 });
    const name = String(client.name || "").trim();
    const phone = String(client.phone || "").trim();
    const email = String(client.email || "").trim().toLowerCase();
    const location = String(client.location || "").trim();
    if (!name || !location || (!phone && !email) || (phone && !phonePattern.test(phone)) ||
      (email && !emailPattern.test(email)) || !Array.isArray(answers) ||
      answers.length !== service.questions.length || answers.some((v: unknown) => !String(v || "").trim())) {
      return NextResponse.json({ error: "Indique nome, localização, telefone ou email válido e responda a todas as perguntas." }, { status: 400 });
    }

    const hasPaymentData = Boolean(payment.bank || payment.amount || payment.paidAt || payment.transactionReference);
    const hasProof = proof instanceof File && proof.size > 0;
    if (hasPaymentData !== hasProof || (hasPaymentData && (!payment.bank?.trim() || !payment.amount || !payment.paidAt))) {
      return NextResponse.json({ error: "Para registar um pagamento, anexe o comprovativo e indique banco, valor e data." }, { status: 400 });
    }
    if (hasProof && (!(proof instanceof File) || proof.size > MAX_PROOF_SIZE || !allowedFiles[proof.type])) {
      return NextResponse.json({ error: "O comprovativo deve ser PDF, JPG ou PNG e não pode exceder 10 MB." }, { status: 400 });
    }
    if (hasPaymentData && (!Number.isFinite(Number(payment.amount)) || Number(payment.amount) <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(payment.paidAt || ""))) {
      return NextResponse.json({ error: "Indique um valor e uma data de pagamento válidos." }, { status: 400 });
    }

    supabase = createAdminSupabaseClient();
    const customer = { name, company: String(client.company || "").trim() || null, phone: phone || null, email: email || null, nuit: String(client.nuit || "").trim() || null, location };
    const requestPayload = { service_slug: service.slug, service_name: service.name, service_category: service.category, commercial_type: "assessment" };
    const answerPayload = service.questions.map((question: string, index: number) => ({ question, answer: String(answers[index]).trim(), position: index + 1 }));
    const { data, error } = await supabase.rpc("create_service_request", { p_customer: customer, p_request: requestPayload, p_answers: answerPayload });
    if (error || !data?.reference || !data?.id) {
      console.error("BalcaoExpress Supabase request persistence error", error);
      return NextResponse.json({ error: "Não foi possível registar o pedido. Tente novamente ou contacte a ACJL." }, { status: 503 });
    }

    const reference = String(data.reference);
    if (hasProof && proof instanceof File) {
      const ext = allowedFiles[proof.type];
      uploadedPath = `payments/${data.id}/${randomUUID()}.${ext}`;
      const bytes = Buffer.from(await proof.arrayBuffer());
      const { error: uploadError } = await supabase.storage.from("request-private-files").upload(uploadedPath, bytes, { contentType: proof.type, upsert: false });
      if (uploadError) {
        console.error("BalcaoExpress payment proof upload error", uploadError);
        return NextResponse.json({ reference, warning: "Pedido registado, mas não foi possível guardar o comprovativo. Contacte a ACJL e indique a referência." }, { status: 201 });
      }
      const { error: paymentError } = await supabase.from("payment_submissions").insert({
        request_id: data.id, method: "bank_transfer", bank_name: payment.bank?.trim(),
        amount: Number(payment.amount), paid_at: payment.paidAt,
        transaction_reference: payment.transactionReference?.trim() || null,
        proof_path: uploadedPath, status: "pending_review",
      });
      if (paymentError) {
        await supabase.storage.from("request-private-files").remove([uploadedPath]);
        uploadedPath = null;
        console.error("BalcaoExpress payment metadata error", paymentError);
        return NextResponse.json({ reference, warning: "Pedido registado, mas o comprovativo não ficou associado. Contacte a ACJL." }, { status: 201 });
      }
      await supabase.from("request_history").insert({ request_id: data.id, event_type: "bank_payment_proof_received", description: "Comprovativo bancário recebido e pendente de conferência.", metadata: { amount: Number(payment.amount), bank: payment.bank?.trim() }, actor_type: "customer" });
    }

    const details = { reference, service: service.name, category: service.category, client: customer, answers: answerPayload, bankPaymentProofSubmitted: hasProof, submittedAt: new Date().toISOString(), status: "Recebido — sujeito a análise ACJL" };
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === "true", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
        const from = process.env.MAIL_FROM || process.env.SMTP_USER;
        await transport.sendMail({ from, to: process.env.MAIL_TO || "acjl.corporate@gmail.com", replyTo: email || undefined, subject: "[" + reference + "] Novo pedido BalcaoExpress — " + service.name, text: JSON.stringify(details, null, 2) });
        if (email) await transport.sendMail({ from, to: email, subject: "Pedido recebido " + reference + " | BalcaoExpress", text: "Olá " + name + ",\n\nRecebemos o seu pedido de " + service.name + ".\nReferência: " + reference + "\n\nA equipa ACJL irá analisar os dados e contactar para confirmar o âmbito, honorários e próximos passos. Esta mensagem confirma apenas a recepção do pedido, não a contratação nem pagamento.\n\nACJL — Contabilidade & Serviços" });
      } catch (notificationError) { console.error("BalcaoExpress notification delivery failed", notificationError); }
    } else console.warn("BalcaoExpress SMTP is not configured; request persisted without email notification.");

    return NextResponse.json({ reference }, { status: 201 });
  } catch (error) {
    console.error("BalcaoExpress request error", error);
    return NextResponse.json({ error: "Não foi possível processar o pedido. Tente novamente ou contacte a ACJL." }, { status: 500 });
  }
}
