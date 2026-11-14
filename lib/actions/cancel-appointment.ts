"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface CancelActionState {
  error: string | null;
  success?: boolean;
}

export async function cancelAppointment(
  appointmentId: string,
  _prevState: CancelActionState,
  _formData: FormData
): Promise<CancelActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_appointment", { appointment_id: appointmentId });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/randevu/${appointmentId}`);
  revalidatePath("/dashboard/appointments");
  return { error: null, success: true };
}
