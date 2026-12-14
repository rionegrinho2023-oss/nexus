"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/app/confirm-button";
import { buttonClasses } from "@/components/ui";
import { deleteTestAction, setTestStatusAction } from "../actions";

export function TestControls({ testId, status }: { testId: string; status: "running" | "finished" }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const next = status === "running" ? "finished" : "running";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && <span className="text-sm text-danger">{error}</span>}
      <button
        type="button"
        disabled={pending}
        className={buttonClasses("secondary", "sm")}
        onClick={() =>
          start(async () => {
            const r = await setTestStatusAction(testId, next);
            setError(r.error);
          })
        }
      >
        {pending ? "..." : status === "running" ? "Encerrar teste" : "Reabrir teste"}
      </button>
      <ConfirmButton
        trigger={
          <>
            <Trash2 className="size-4" /> Apagar
          </>
        }
        triggerLabel="Apagar teste"
        triggerClassName="inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm text-muted hover:bg-danger/10 hover:text-danger"
        title="Apagar este teste?"
        description="As variações e os links delas deixam de funcionar. Os cliques continuam somados no Analytics do produto."
        confirmLabel="Apagar"
        danger
        onConfirm={() => deleteTestAction(testId)}
      />
    </div>
  );
}
