"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface StaffActionState {
  error: string | null;
}

export async function createStaffMember(
  businessId: string,
  _prevState: StaffActionState,
  formData: FormData
): Promise<StaffActionState> {
  const name = (formData.get("name") as string)?.trim();
  if (!name) return { error: "Çalışan adı gerekli." };

  const supabase = await createClient();
  const { error } = await supabase.from("staff").insert({ business_id: businessId, name });

  if (error) return { error: error.message };

  revalidatePath("/dashboard/staff");
  return { error: null };
}

export async function renameStaffMember(
  staffId: string,
  _prevState: StaffActionState,
  formData: FormData
): Promise<StaffActionState> {
  const name = (formData.get("name") as string)?.trim();
  if (!name) return { error: "Çalışan adı gerekli." };

  const supabase = await createClient();
  const { error } = await supabase.from("staff").update({ name }).eq("id", staffId);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/staff");
  return { error: null };
}

export async function toggleStaffActive(staffId: string, isActive: boolean) {
  const supabase = await createClient();
  await supabase.from("staff").update({ is_active: isActive }).eq("id", staffId);
  revalidatePath("/dashboard/staff");
}

export async function deleteStaffMember(staffId: string) {
  const supabase = await createClient();
  await supabase.from("staff").delete().eq("id", staffId);
  revalidatePath("/dashboard/staff");
}
