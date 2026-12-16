import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { getService } from "@/lib/catalog";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

type ClientDetails = {
  name?: string;
  company?: string;
  phone?: string;
  email?: string;
  nuit?: string;
  location?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9\s().-]{8,20}$/;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const service = getService(String(body.serviceSlug || ""));
    const client = (body.client || {}) as ClientDetails;

    if (!service || body.accepted !== true) {
      return NextResponse.json({ error: "Pedido inválido ou termos não aceites." }, { status: 400 });
    }

    const name = String(client.name || "").trim();
    const phone = String(client.phone || "").trim();
    const email = String(client.email || "").trim().toLowerCase();
    const location = String(client.location || "").trim();
    const answers = body.answers;

    if (!name || !location || (!phone && !email) ||
      (phone && !phonePattern.test(phone)) ||
      (email && !emailPattern.test(email)) ||
      !Array.isArray(answers) || answers.length !== service.questions.length ||
      answers.some((value: unknown) => !String(value || "").trim())) {
      return NextResponse.json({
        error: "Indique o nome, localização, um telefone ou email válido e responda a todas as perguntas.",
      }, { status: 400 });
    }

    const supabase = createAdminSupabaseClient();
    const customer = {
      name,
      company: String(client.company || "").trim() || null,
      phone: phone || null,
      email: email || null,
      nuit: String(client.nuit || "").trim() || null,
      location,
    };
    const requestPayload = {
      service_slug: service.slug,
      service_name: service.name,
      service_category: service.category,
      commercial_type: "assessment",
    };
    const answerPayload = service.questions.map((question: string, index: number) => ({
      question,
      answer: String(answers[index]).trim(),
      position: index + 1,
    }));

    const { data, error } = await supabase.rpc("create_service_request", {
      p_customer: customer,
      p_request: requestPayload,
      p_answers: answerPayload,
    });

    if (error || !data?.reference) {
      console.error("BalcaoExpress Supabase request persistence error", error);
      return NextResponse.json({
        error: "Não foi possível registar o pedido. Tente novamente ou contacte a ACJL.",
      }, { status: 503 });
    }

    const reference = String(data.reference);
    const details = {
      reference,
      service: service.name,
      category: service.category,
      client: customer,
      answers: answerPayload,
      submittedAt: new Date().toISOString(),
      status: "Recebido — sujeito a análise ACJL",
    };

    // Notifications are secondary: an SMTP outage must never undo a persisted request.
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const transport = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: process.env.SMTP_SECURE === "true",
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
        const from = process.env.MAIL_FROM || process.env.SMTP_USER;
        await transport.sendMail({
          from,
          to: process.env.MAIL_TO || "acjl.corporate@gmail.com",
          replyTo: email || undefined,
          subject: "[" + reference + "] Novo pedido BalcaoExpress — " + service.name,
          text: JSON.stringify(details, null, 2),
        });
        if (email) {
          await transport.sendMail({
            from,
            to: email,
            subject: "Pedido recebido " + reference + " | BalcaoExpress",
            text: "Olá " + name + ",\n\nRecebemos o seu pedido de " + service.name +
              ".\nReferência: " + reference +
              "\n\nA equipa ACJL irá analisar os dados e contactar para confirmar o âmbito, honorários e próximos passos. Esta mensagem confirma apenas a recepção do pedido, não a contratação nem pagamento.\n\nACJL — Contabilidade & Serviços",
          });
        }
      } catch (notificationError) {
        console.error("BalcaoExpress notification delivery failed", notificationError);
      }
    } else {
      console.warn("BalcaoExpress SMTP is not configured; request persisted without email notification.");
    }

    return NextResponse.json({ reference }, { status: 201 });
  } catch (error) {
    console.error("BalcaoExpress request error", error);
    return NextResponse.json({
      error: "Não foi possível processar o pedido. Tente novamente ou contacte a ACJL.",
    }, { status: 500 });
  }
}
