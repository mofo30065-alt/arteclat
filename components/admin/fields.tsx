import type { ReactNode } from "react";

/**
 * Champs des formulaires de l'administration (utilisables côté serveur comme côté client).
 * L'identifiant est dérivé du nom : un champ par nom et par formulaire.
 */

const input =
  "rounded-[6px] border border-border bg-white px-3 text-[14px] font-normal focus-visible:border-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text";

const fid = (name: string, form?: string) => `${form ?? "f"}-${name.replace(/\W+/g, "-")}`;

function Hint({ id, children }: { id: string; children?: ReactNode }) {
  return children ? (
    <span id={id} className="text-[12px] font-normal text-text-muted">
      {children}
    </span>
  ) : null;
}

type Base = {
  label: string;
  name: string;
  hint?: ReactNode;
  required?: boolean;
  form?: string;
  className?: string;
};

export function TextInput({
  label,
  name,
  hint,
  required,
  form,
  className = "",
  defaultValue,
  type = "text",
  placeholder,
  inputMode,
  autoComplete,
  maxLength,
}: Base & {
  defaultValue?: string | number | null;
  type?: string;
  placeholder?: string;
  inputMode?: "text" | "decimal" | "numeric" | "email" | "url" | "tel";
  autoComplete?: string;
  maxLength?: number;
}) {
  const id = fid(name, form);
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue ?? undefined}
        required={required}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete ?? "off"}
        maxLength={maxLength}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`h-10 ${input}`}
      />
      <Hint id={`${id}-hint`}>{hint}</Hint>
    </div>
  );
}

export function TextArea({
  label,
  name,
  hint,
  required,
  form,
  className = "",
  defaultValue,
  rows = 4,
  maxLength,
}: Base & { defaultValue?: string | null; rows?: number; maxLength?: number }) {
  const id = fid(name, form);
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue ?? undefined}
        required={required}
        maxLength={maxLength}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`py-2 ${input}`}
      />
      <Hint id={`${id}-hint`}>{hint}</Hint>
    </div>
  );
}

export function SelectInput({
  label,
  name,
  hint,
  required,
  form,
  className = "",
  defaultValue,
  options,
}: Base & {
  defaultValue?: string | null;
  options: { value: string; label: string }[];
}) {
  const id = fid(name, form);
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue ?? ""}
        required={required}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`h-10 ${input}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Hint id={`${id}-hint`}>{hint}</Hint>
    </div>
  );
}

export function Checkbox({
  label,
  name,
  hint,
  form,
  className = "",
  defaultChecked,
}: Base & { defaultChecked?: boolean | null }) {
  const id = fid(name, form);
  return (
    <div className={`flex items-start gap-2 ${className}`}>
      <input
        id={id}
        name={name}
        type="checkbox"
        defaultChecked={!!defaultChecked}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-0.5 h-4 w-4 accent-text"
      />
      <label htmlFor={id} className="flex flex-col text-[14px]">
        {label}
        <Hint id={`${id}-hint`}>{hint}</Hint>
      </label>
    </div>
  );
}

/** Groupe de champs titré. */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <fieldset className="space-y-4 rounded-[6px] border border-border bg-white p-5">
      <legend className="px-1 font-heading text-[13px] uppercase tracking-[0.08em]">{title}</legend>
      {description && <p className="text-[13px] text-text-muted">{description}</p>}
      {children}
    </fieldset>
  );
}

/** En-tête de page de l'administration. */
export function AdminTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="font-heading text-2xl uppercase tracking-[0.06em]">{children}</h1>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

export const linkButton =
  "inline-flex h-10 items-center justify-center rounded-[6px] border border-text bg-white px-4 text-[13px] font-semibold uppercase tracking-[0.06em] hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text";
