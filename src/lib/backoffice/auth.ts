import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export type StaffRole = "super_admin" | "staff";
export type StaffProfile = { user_id:string; email:string; full_name:string; role:StaffRole; is_active:boolean };
export async function getBackofficeStaff():Promise<StaffProfile|null>{
 const supabase=await createSupabaseServerClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user||!user.email)return null;
 const {data,error}=await supabase.from("backoffice_staff").select("user_id,email,full_name,role,is_active").eq("user_id",user.id).maybeSingle();
 if(error||!data||!data.is_active||data.email.toLowerCase()!==user.email.toLowerCase())return null;
 return data as StaffProfile;
}
export async function hasBackofficeAccess(){return Boolean(await getBackofficeStaff())}
export async function hasSuperAdminAccess(){return (await getBackofficeStaff())?.role==="super_admin"}
