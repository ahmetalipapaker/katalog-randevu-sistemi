"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { COMMENTS_SEEN_COOKIE } from "@/lib/data/comments";

export async function markCommentsSeen(): Promise<void> {
  (await cookies()).set(COMMENTS_SEEN_COOKIE, new Date().toISOString(), {
    path: "/dashboard",
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  revalidatePath("/dashboard", "layout");
}
