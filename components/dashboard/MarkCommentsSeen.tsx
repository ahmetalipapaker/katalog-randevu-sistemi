"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markCommentsSeen } from "@/lib/actions/comments";

// Rendered on Analiz only while there are unseen comments, so the refresh
// it triggers can't loop. The explicit refresh clears the sidebar badge on
// this same page; an action called outside a form doesn't reliably do that.
export function MarkCommentsSeen() {
  const router = useRouter();
  useEffect(() => {
    markCommentsSeen()
      .then(() => router.refresh())
      .catch(() => {});
  }, [router]);
  return null;
}
