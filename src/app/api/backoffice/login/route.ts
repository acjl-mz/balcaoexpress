import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { backofficeCookieName, backofficeSessionSeconds, createBackofficeSessionToken } from "@/lib/backoffice/auth";

export const runtime = "nodejs";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function ipDigest(ip: string) {
  const secret = process.env.BACKOFFICE_SESSION_SECRET;
  if (!secret) throw new Error("Back-office security secret is missing.");
  return createHmac("sha256", secret).update(ip).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Pedido não autorizado." }, { status: 403 });
    const body = await request.json() as { password?: string };
    const password = typeof body.password === "string" ? body.password : "";
    const expected = process.env.BACKOFFICE_PASSWORD;
    if (!expected || expected.length < 14) return NextResponse.json({ error: "O acesso reservado ainda não foi configurado pela ACJL." }, { status: 503 });

    const ip = (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown").split(",")[0].trim();
    const supabaseUrl = process.env.SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    if (!supabaseUrl || !publicKey) throw new Error("Supabase login rate limit is not configured.");
    const supabase = createClient(supabaseUrl, publicKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const ipHash = ipDigest(ip);
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count, error: countError } = await supabase.from("backoffice_login_attempts").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
    if (countError) throw countError;
    if ((count || 0) >= 5) return NextResponse.json({ error: "Demasiadas tentativas. Aguarde 15 minutos e tente novamente." }, { status: 429 });

    if (!safeEqual(password, expected)) {
      const { error } = await supabase.from("backoffice_login_attempts").insert({ ip_hash: ipHash });
      if (error) throw error;
      return NextResponse.json({ error: "Palavra-passe incorrecta." }, { status: 401 });
    }

    await supabase.from("backoffice_login_attempts").delete().eq("ip_hash", ipHash);
    const response = NextResponse.json({ success: true, redirect: "/backoffice" });
    response.cookies.set(backofficeCookieName, createBackofficeSessionToken(), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/", maxAge: backofficeSessionSeconds,
    });
    return response;
  } catch (error) {
    console.error("Back-office authentication error", error);
    return NextResponse.json({ error: "Não foi possível validar o acesso neste momento." }, { status: 503 });
  }
}
