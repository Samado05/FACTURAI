import type {
  Currency,
  DocumentType,
  InvoiceItem,
  InvoiceDocument,
  Lang,
} from "./types";
import { CURRENCIES, DOCUMENT_TYPES } from "./types";

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/**
 * French-style money formatting using ASCII spaces as thousands separator
 * and a comma as the decimal separator. We avoid Intl.NumberFormat for PDF
 * usage because it emits a NARROW NO-BREAK SPACE (U+202F) that Helvetica
 * does not have a glyph for and which renders as "/" in jsPDF.
 */
export function formatMoney(value: number, decimals = 2): string {
  if (!isFinite(value)) value = 0;
  const fixed = value.toFixed(decimals);
  const [intPart, decPart] = fixed.split(".");
  const sign = intPart.startsWith("-") ? "-" : "";
  const digits = sign ? intPart.slice(1) : intPart;
  const withSpaces = digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return decimals > 0 ? `${sign}${withSpaces},${decPart}` : `${sign}${withSpaces}`;
}

/** Render TVA percentage cleanly: 20 -> "20%", 19.6 -> "19,6%". */
export function formatTva(value: number): string {
  if (!isFinite(value)) value = 0;
  if (Number.isInteger(value)) return `${value}%`;
  const s = value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return `${s.replace(".", ",")}%`;
}

export function currencySymbol(currency: Currency): string {
  return CURRENCIES.find((c) => c.value === currency)?.symbol ?? currency;
}

export function formatAmount(value: number, currency: Currency): string {
  return `${formatMoney(value)} ${currencySymbol(currency)}`;
}

export function formatDate(iso: string, lang: Lang = "fr"): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function computeItem(item: InvoiceItem) {
  const totalHT = (Number(item.quantite) || 0) * (Number(item.prixUnitaire) || 0);
  const totalTVA = totalHT * ((Number(item.tva) || 0) / 100);
  return { totalHT, totalTVA, totalTTC: totalHT + totalTVA };
}

export function computeTotals(items: InvoiceItem[]) {
  let sousTotalHT = 0;
  let totalTVA = 0;
  for (const item of items) {
    const c = computeItem(item);
    sousTotalHT += c.totalHT;
    totalTVA += c.totalTVA;
  }
  return {
    sousTotalHT,
    totalTVA,
    totalTTC: sousTotalHT + totalTVA,
  };
}

export function nextDocumentNumber(
  type: DocumentType,
  existing: InvoiceDocument[]
): string {
  const def = DOCUMENT_TYPES.find((t) => t.value === type)!;
  const year = new Date().getFullYear();
  const prefix = `${def.prefix}-${year}-`;
  const sameType = existing
    .filter((d) => d.numero.startsWith(prefix))
    .map((d) => parseInt(d.numero.slice(prefix.length), 10))
    .filter((n) => !isNaN(n));
  const next = (sameType.length ? Math.max(...sameType) : 0) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

export function documentTypeLabel(type: DocumentType, lang: Lang = "fr"): string {
  const t = DOCUMENT_TYPES.find((tt) => tt.value === type);
  if (!t) return type;
  return lang === "en" ? t.labelEn : t.label;
}

export function documentTypeShort(type: DocumentType): string {
  return DOCUMENT_TYPES.find((t) => t.value === type)?.short ?? type;
}

/**
 * Auto-mark documents as "en_retard" when past due date and not paid.
 * Only applies to invoices ("facture") that are sent and not yet paid.
 */
export function applyOverdue(docs: InvoiceDocument[]): InvoiceDocument[] {
  const today = todayISO();
  let changed = false;
  const next = docs.map((d) => {
    if (d.type !== "facture") return d;
    if (!d.dateEcheance) return d;
    if (d.status !== "envoye" && d.status !== "en_retard") return d;
    const isPast = d.dateEcheance < today;
    if (isPast && d.status === "envoye") {
      changed = true;
      return { ...d, status: "en_retard" as const };
    }
    if (!isPast && d.status === "en_retard") {
      changed = true;
      return { ...d, status: "envoye" as const };
    }
    return d;
  });
  return changed ? next : docs;
}
