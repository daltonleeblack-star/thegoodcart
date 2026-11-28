import type { ReactNode } from "react";

type Base = { name: string; label: string; hint?: ReactNode; required?: boolean };

export function Text({ name, label, hint, required, value, type = "text", placeholder, step }: Base & { value?: string | number | null; type?: string; placeholder?: string; step?: string }) {
  return (
    <div className="field">
      <label className="label" htmlFor={`f-${name}`}>{label}{required && " *"}</label>
      <input id={`f-${name}`} className="input" name={name} type={type} step={step} defaultValue={value ?? ""} required={required} placeholder={placeholder} />
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function Area({ name, label, hint, required, value, rows = 4 }: Base & { value?: string | null; rows?: number }) {
  return (
    <div className="field">
      <label className="label" htmlFor={`f-${name}`}>{label}{required && " *"}</label>
      <textarea id={`f-${name}`} className="textarea" name={name} rows={rows} defaultValue={value ?? ""} required={required} />
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function Pick({ name, label, hint, required, value, options, empty }: Base & { value?: string | null; options: [string, string][]; empty?: string }) {
  return (
    <div className="field">
      <label className="label" htmlFor={`f-${name}`}>{label}{required && " *"}</label>
      <select id={`f-${name}`} className="select" name={name} defaultValue={value ?? ""} required={required}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function Check({ name, label, checked }: { name: string; label: ReactNode; checked?: boolean | null }) {
  return <label className="check"><input type="checkbox" name={name} defaultChecked={!!checked} /> <span>{label}</span></label>;
}

export function Saved({ show, children = "Saved." }: { show?: unknown; children?: ReactNode }) {
  return show ? <div className="notice ok" role="status">{children}</div> : null;
}

export function Flash({ sp }: { sp: Record<string, string | undefined> }) {
  if (sp.error) return <div className="notice err" role="alert">{sp.error}</div>;
  if (sp.saved) return <div className="notice ok" role="status">Saved.</div>;
  return null;
}
