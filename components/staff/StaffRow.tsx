"use client";

import { useActionState, useState } from "react";
import {
  renameStaffMember,
  toggleStaffActive,
  deleteStaffMember,
  type StaffActionState,
} from "@/lib/actions/staff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Staff } from "@/lib/types/database";

const initialState: StaffActionState = { error: null };

export function StaffRow({ staff }: { staff: Staff }) {
  const [isRenaming, setIsRenaming] = useState(false);
  const renameWithId = renameStaffMember.bind(null, staff.id);
  const [renameState, renameAction, renamePending] = useActionState(renameWithId, initialState);

  if (isRenaming) {
    return (
      <form
        action={async (formData) => {
          await renameAction(formData);
          setIsRenaming(false);
        }}
        className="flex items-center gap-2 px-4 py-3"
      >
        <Input name="name" defaultValue={staff.name} className="h-8 w-48" autoFocus />
        <Button type="submit" size="sm" disabled={renamePending}>
          Kaydet
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setIsRenaming(false)}>
          Vazgeç
        </Button>
        {renameState.error && <p className="text-xs text-destructive">{renameState.error}</p>}
      </form>
    );
  }

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="flex items-center gap-2">
        <p className="font-medium">{staff.name}</p>
        {!staff.is_active && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Pasif</span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button size="sm" variant="ghost" onClick={() => setIsRenaming(true)}>
          Yeniden Adlandır
        </Button>
        <form action={toggleStaffActive.bind(null, staff.id, !staff.is_active)}>
          <Button type="submit" size="sm" variant="ghost">
            {staff.is_active ? "Pasife Al" : "Aktif Et"}
          </Button>
        </form>
        <form
          action={deleteStaffMember.bind(null, staff.id)}
          onSubmit={(e) => {
            if (!confirm(`"${staff.name}" silinsin mi?`)) e.preventDefault();
          }}
        >
          <Button type="submit" size="sm" variant="ghost" className="text-destructive hover:text-destructive">
            Sil
          </Button>
        </form>
      </div>
    </div>
  );
}
