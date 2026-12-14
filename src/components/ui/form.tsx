"use client";

import { useFormStatus } from "react-dom";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { buttonClasses } from "./button";
import { cn } from "@/lib/utils";

export function Field({
  label,
  name,
  errors,
  hint,
  className,
  type = "text",
  ...props
}: ComponentProps<"input"> & { label: string; name: string; errors?: string[]; hint?: string }) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  const errorId = `${id}-error`;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={isPassword && show ? "text" : type}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={errors?.length ? errorId : undefined}
          className={cn(
            "h-12 w-full rounded-xl border border-line-strong bg-black/40 px-4 text-base text-ink placeholder:text-muted/70 transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30",
            isPassword && "pr-12",
            errors?.length && "border-danger/70",
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Ocultar senha" : "Mostrar senha"}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted hover:text-ink"
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        )}
      </div>
      {hint && !errors?.length && <p className="text-xs text-muted">{hint}</p>}
      {errors?.length ? (
        <p id={errorId} className="text-xs text-danger">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({ children, className, pendingLabel = "Aguarde..." }: { children: ReactNode; className?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary", "md", cn("h-12 w-full", className))}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" /> {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function Alert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  const tones = {
    error: "border-danger/40 bg-danger/10 text-red-200",
    success: "border-success/40 bg-success/10 text-emerald-200",
    info: "border-line-strong bg-white/5 text-ink-soft",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}

export function TextArea({ label, name, errors, hint, className, ...props }: ComponentProps<"textarea"> & { label: string; name: string; errors?: string[]; hint?: string }) {
  const id = useId();
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        aria-invalid={errors?.length ? true : undefined}
        className={cn(
          "w-full rounded-xl border border-line-strong bg-black/40 px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30",
          errors?.length && "border-danger/70",
        )}
        {...props}
      />
      {hint && !errors?.length && <p className="text-xs text-muted">{hint}</p>}
      {errors?.length ? <p className="text-xs text-danger">{errors[0]}</p> : null}
    </div>
  );
}

export function Checkbox({ label, name, defaultChecked, hint }: { label: string; name: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm hover:border-line-strong">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4 accent-[#ff6038]" />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function SelectField({ label, name, errors, children, ...props }: ComponentProps<"select"> & { label: string; name: string; errors?: string[] }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      <select
        id={id}
        name={name}
        className={cn(
          "h-12 w-full rounded-xl border border-line-strong bg-black/40 px-3 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30",
          errors?.length && "border-danger/70",
        )}
        {...props}
      >
        {children}
      </select>
      {errors?.length ? <p className="text-xs text-danger">{errors[0]}</p> : null}
    </div>
  );
}
