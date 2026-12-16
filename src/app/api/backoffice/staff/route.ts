import {NextRequest,NextResponse} from "next/server";
import {createAdminSupabaseClient} from "@/lib/supabase/admin";
import {getBackofficeStaff,hasSuperAdminAccess} from "@/lib/backoffice/auth";
export const runtime="nodejs";

export async function GET(){
 if(!(await hasSuperAdminAccess()))return NextResponse.json({error:"Acesso exclusivo ao super administrador."},{status:403});
 try{const db=createAdminSupabaseClient();const {data,error}=await db.from("backoffice_staff").select("user_id,email,full_name,role,is_active,created_at").order("created_at",{ascending:false});if(error)throw error;return NextResponse.json({staff:data||[]})}
 catch(error){console.error("Staff list failed",error);return NextResponse.json({error:"Não foi possível carregar a equipa."},{status:500})}
}

export async function POST(request:NextRequest){
 if(!(await hasSuperAdminAccess()))return NextResponse.json({error:"Acesso exclusivo ao super administrador."},{status:403});
 const origin=request.headers.get("origin");if(origin&&origin!==request.nextUrl.origin)return NextResponse.json({error:"Pedido não autorizado."},{status:403});
 try{
  const body=await request.json() as {email?:string;full_name?:string;password?:string;role?:string};
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"",fullName=typeof body.full_name==="string"?body.full_name.trim():"",password=typeof body.password==="string"?body.password:"",role=body.role==="super_admin"?"super_admin":"staff";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||fullName.length<2||password.length<12||password.length>128)return NextResponse.json({error:"Indique nome, email válido e senha com pelo menos 12 caracteres."},{status:400});
  const db=createAdminSupabaseClient();const {data:created,error:createError}=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:fullName}});
  if(createError||!created.user)return NextResponse.json({error:createError?.message||"Não foi possível criar a conta."},{status:400});
  const {error:profileError}=await db.from("backoffice_staff").insert({user_id:created.user.id,email,full_name:fullName,role,is_active:true});
  if(profileError){await db.auth.admin.deleteUser(created.user.id);throw profileError}
  return NextResponse.json({success:true,user:{id:created.user.id,email,full_name:fullName,role}},{status:201});
 }catch(error){console.error("Staff creation failed",error);return NextResponse.json({error:"Não foi possível criar o utilizador. Verifique se o email já está registado."},{status:500})}
}

export async function PATCH(request:NextRequest){
 const actor=await getBackofficeStaff();
 if(!actor||actor.role!=="super_admin")return NextResponse.json({error:"Acesso exclusivo ao super administrador."},{status:403});
 const origin=request.headers.get("origin");if(origin&&origin!==request.nextUrl.origin)return NextResponse.json({error:"Pedido não autorizado."},{status:403});
 try{
  const body=await request.json() as {user_id?:string;is_active?:boolean;role?:string;password?:string};
  if(!body.user_id)return NextResponse.json({error:"Utilizador não identificado."},{status:400});
  if(body.password!==undefined&&(body.password.length<12||body.password.length>128))return NextResponse.json({error:"A nova senha deve ter pelo menos 12 caracteres."},{status:400});
  const db=createAdminSupabaseClient();
  const {data:target,error:targetError}=await db.from("backoffice_staff").select("user_id,role,is_active").eq("user_id",body.user_id).maybeSingle();
  if(targetError||!target)return NextResponse.json({error:"Utilizador não encontrado."},{status:404});
  const removesAdmin=target.role==="super_admin"&&target.is_active&&(body.is_active===false||body.role==="staff");
  if(removesAdmin){
   const {count,error:countError}=await db.from("backoffice_staff").select("user_id",{count:"exact",head:true}).eq("role","super_admin").eq("is_active",true);
   if(countError)throw countError;
   if((count||0)<=1)return NextResponse.json({error:"Não é possível desactivar ou despromover o último super administrador activo."},{status:409});
  }
  if(body.user_id===actor.user_id&&(body.is_active===false||body.role==="staff"))return NextResponse.json({error:"Não pode desactivar a sua própria conta nem remover os próprios privilégios."},{status:400});
  const updates:Record<string,unknown>={updated_at:new Date().toISOString()};
  if(typeof body.is_active==="boolean")updates.is_active=body.is_active;
  if(body.role==="staff"||body.role==="super_admin")updates.role=body.role;
  if(Object.keys(updates).length>1){const {error}=await db.from("backoffice_staff").update(updates).eq("user_id",body.user_id);if(error)throw error}
  if(body.password!==undefined){const {error}=await db.auth.admin.updateUserById(body.user_id,{password:body.password});if(error)throw error}
  return NextResponse.json({success:true});
 }catch(error){console.error("Staff update failed",error);return NextResponse.json({error:"Não foi possível actualizar o utilizador."},{status:500})}
}
