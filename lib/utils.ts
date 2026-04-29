import type { DocumentType, InvoiceItem, InvoiceDocument } from "./types";
import { DOCUMENT_TYPES } from "./types";

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function formatMoney(value: number, decimals = 2): string {
  if (!isFinite(value)) value = 0;
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(value)
    // Replace the narrow no-break (U+202F) and no-break (U+00A0) spaces that
    // some environments (PDF renderers, certain mobile browsers) display as
    // a slash or garbage character with a regular space.
    .replace(/[  ]/g, " ");
}

export function formatMAD(value: number): string {
  return `${formatMoney(value)} MAD`;
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("fr-FR", {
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

export function documentTypeLabel(type: DocumentType): string {
  return DOCUMENT_TYPES.find((t) => t.value === type)?.label ?? type;
}

export function documentTypeShort(type: DocumentType): string {
  return DOCUMENT_TYPES.find((t) => t.value === type)?.short ?? type;
}
