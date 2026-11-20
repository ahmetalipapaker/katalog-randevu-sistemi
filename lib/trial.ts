import type { Business } from "@/lib/types/database";

// No other imports on purpose — this needs to be safe to import from
// middleware.ts (Edge runtime), which can't pull in next/headers.
export function isTrialExpired(
  business: Pick<Business, "plan" | "trial_ends_at" | "is_test_account">
): boolean {
  return (
    business.plan === "deneme" && !business.is_test_account && new Date(business.trial_ends_at) < new Date()
  );
}
