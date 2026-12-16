import {type NextRequest} from "next/server";
import {updateSupabaseSession} from "@/lib/supabase/proxy";
export async function middleware(request:NextRequest){return updateSupabaseSession(request)}
export const config={matcher:["/backoffice/:path*","/api/backoffice/:path*"]};
