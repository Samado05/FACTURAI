"use client";

import { useLang } from "@/lib/storage";
import type { Lang } from "@/lib/types";

export default function LangToggle({ compact = false }: { compact?: boolean }) {
  const [lang, setLang] = useLang();

  const opt = (val: Lang, label: string) => (
    <button
      key={val}
      type="button"
      onClick={() => setLang(val)}
      className={`px-2 py-1 text-xs font-semibold transition-colors ${
        lang === val
          ? "bg-brand-600 text-white"
          : "bg-white text-slate-600 hover:bg-slate-100"
      }`}
      aria-pressed={lang === val}
    >
      {label}
    </button>
  );

  return (
    <div
      className={`inline-flex overflow-hidden rounded-md border border-slate-300 ${
        compact ? "" : "shadow-sm"
      }`}
      role="group"
      aria-label="Language"
    >
      {opt("fr", "FR")}
      {opt("en", "EN")}
    </div>
  );
}
