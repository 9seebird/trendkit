"use client";

import { useEffect, useState, type ReactNode } from "react";
import { trackTool } from "@/lib/tool-activity";

const storagePrefix = "trendkit:everyday:";
export function useLocal<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storagePrefix + key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch { /* Browser storage can be unavailable. */ }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try { window.localStorage.setItem(storagePrefix + key, JSON.stringify(value)); }
    catch { /* The current page remains usable. */ }
  }, [key, ready, value]);
  return [value, setValue] as const;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="tk-field"><span>{label}</span>{children}</label>;
}

export function TextInput({ label, value, onChange, type = "text", placeholder, maxLength }: {
  label: string; value: string; onChange: (value: string) => void; type?: "text" | "time" | "date" | "password" | "url"; placeholder?: string; maxLength?: number;
}) {
  return <Field label={label}><input className="tk-input" type={type} inputMode={type === "url" ? "url" : undefined} value={value}
    placeholder={placeholder} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} /></Field>;
}

export function NumberInput({ label, value, onChange, placeholder, integer, accessibleLabel }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; integer?: boolean; accessibleLabel?: string;
}) {
  return <Field label={label}><input className="tk-input" type="text" aria-label={accessibleLabel} inputMode={integer ? "numeric" : "decimal"} value={value}
    placeholder={placeholder} maxLength={22} onChange={(event) => onChange(event.target.value)} /></Field>;
}

export function TextArea({ label, value, onChange, placeholder, maxLength = 32_000 }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number;
}) {
  return <Field label={label}><textarea className="tk-textarea ev-textarea" value={value} placeholder={placeholder}
    maxLength={maxLength} onChange={(event) => onChange(event.target.value)} /></Field>;
}

export function Choices<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  return <div className="tk-seg" role="group" aria-label={label}>
    {options.map((option) => <button key={option.value} type="button" aria-pressed={value === option.value}
      onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>;
}

export function Select<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  return <Field label={label}><select className="tk-select" value={value} onChange={(event) => onChange(event.target.value as T)}>
    {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
  </select></Field>;
}

export function Result({ label, value }: { label: string; value: ReactNode }) {
  return <div className="tk-stat main"><span>{label}</span><b>{value}</b></div>;
}

export function downloadFile(content: BlobPart, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  trackTool("download");
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CopyButton({ text, label = "복사" }: { text: string; label?: string }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const field = document.createElement("textarea");
        field.value = text;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("Clipboard unavailable");
      }
      setMessage("복사했어요");
      trackTool("copy");
    } catch { setMessage("복사할 수 없어요"); }
  }
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 2000);
    return () => window.clearTimeout(timer);
  }, [message]);
  return <button className="tk-btn ghost" type="button" disabled={!text} onClick={copy} aria-live="polite">{message || label}</button>;
}

export function FileDrop({ label, accept, onFiles }: { label: string; accept?: string; onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);
  return <label className={"tk-drop ev-drop" + (over ? " on" : "")}
    onDragOver={(event) => { event.preventDefault(); setOver(true); }}
    onDragLeave={() => setOver(false)}
    onDrop={(event) => { event.preventDefault(); setOver(false); onFiles(Array.from(event.dataTransfer.files)); }}>
    <span>{label}</span><small>눌러서 선택하거나 파일을 놓으세요</small>
    <input type="file" aria-label={label} accept={accept} onChange={(event) => {
      onFiles(Array.from(event.target.files ?? []));
      event.target.value = "";
    }} />
  </label>;
}
