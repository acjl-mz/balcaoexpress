import { NextResponse } from "next/server";
import { backofficeCookieName } from "@/lib/backoffice/auth";

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(backofficeCookieName, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
