"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/app/confirm-button";
import { CAMPAIGN_STATUS as STATUS_LABEL } from "@/config/ai";
import { deleteCampaignAction, setCampaignStatusAction } from "./actions";


export function CampaignStatusSelect({ id, status }: { id: string; status: keyof typeof STATUS_LABEL }) {
  const [value, setValue] = useState(status);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div>
      <label className="flex items-center gap-2 text-sm">
        <span className="text-muted">Status</span>
        <select
          value={value}
          disabled={pending}
          onChange={(ev) => {
            const next = ev.target.value as keyof typeof STATUS_LABEL;
            const prev = value;
            setValue(next);
            setError(undefined);
            start(async () => {
              const res = await setCampaignStatusAction(id, next);
              if (res.error) {
                setValue(prev);
                setError(res.error);
              }
            });
          }}
          className="h-9 rounded-lg border border-line-strong bg-surface-2 px-2 text-sm"
        >
          {Object.entries(STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export function DeleteCampaignButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmButton
      trigger={<Trash2 className="size-4" />}
      triggerLabel={`Apagar campanha ${name}`}
      triggerClassName="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
      title="Apagar campanha?"
      description={
        <>
          <strong className="text-ink">{name}</strong> e o plano gerado serão apagados.
        </>
      }
      confirmLabel="Apagar"
      onConfirm={() => deleteCampaignAction(id)}
    />
  );
}
