import { useId, type InputHTMLAttributes } from "react";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

/** Champ de formulaire (spec 5.4) : étiquette au-dessus, erreur liée par aria-describedby. */
export function Field({ label, error, hint, id, className = "", ...props }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={inputId} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        className={`h-12 rounded-[6px] border bg-bg-alt px-4 text-[15px] outline-none transition-colors focus-visible:border-text focus-visible:ring-1 focus-visible:ring-text ${
          error ? "border-error" : "border-border"
        }`}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-[13px] text-text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-[13px] text-error">
          {error}
        </p>
      )}
    </div>
  );
}
