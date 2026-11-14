"use client";

import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";

export function DatePicker({ date }: { date: string }) {
  const router = useRouter();

  return (
    <Input
      type="date"
      defaultValue={date}
      onChange={(e) => router.push(`/dashboard/appointments?date=${e.target.value}`)}
      className="w-40"
    />
  );
}
