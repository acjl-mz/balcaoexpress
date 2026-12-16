import {NextRequest,NextResponse} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 try{
  const origin=request.headers.get("origin");if(origin&&origin!==request.nextUrl.origin)return NextResponse.json({error:"Pedido não autorizado."},{status:403});
  const body=await request.json() as {email?:string;password?:string};
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"",password=typeof body.password==="string"?body.password:"";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8||password.length>256)return NextResponse.json({error:"Introduza um email e uma senha válidos."},{status:400});
  const supabase=await createSupabaseServerClient();
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error||!data.user)return NextResponse.json({error:"Email ou senha incorrectos."},{status:401});
  const {data:staff,error:staffError}=await supabase.from("backoffice_staff").select("user_id,is_active").eq("user_id",data.user.id).maybeSingle();
  if(staffError||!staff||!staff.is_active){await supabase.auth.signOut();return NextResponse.json({error:"Esta conta não está autorizada. Contacte o super administrador."},{status:403})}
  return NextResponse.json({success:true,redirect:"/backoffice"});
 }catch(error){console.error("Back-office sign-in error",error);return NextResponse.json({error:"Não foi possível validar o acesso neste momento."},{status:503})}
}
