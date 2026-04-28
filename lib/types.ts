export type DocumentType = "facture" | "devis" | "bl" | "bc";

export const DOCUMENT_TYPES: {
  value: DocumentType;
  label: string;
  labelEn: string;
  short: string;
  prefix: string;
}[] = [
  { value: "facture", label: "Facture", labelEn: "Invoice", short: "Facture", prefix: "FAC" },
  { value: "devis", label: "Devis", labelEn: "Quote", short: "Devis", prefix: "DEV" },
  { value: "bl", label: "Bon de Livraison", labelEn: "Delivery Note", short: "BL", prefix: "BL" },
  { value: "bc", label: "Bon de Commande", labelEn: "Purchase Order", short: "BC", prefix: "BC" },
];

export type DocumentStatus = "brouillon" | "envoye" | "paye" | "en_retard";

export const DOCUMENT_STATUSES: {
  value: DocumentStatus;
  label: string;
  labelEn: string;
  color: string;
}[] = [
  { value: "brouillon", label: "Brouillon", labelEn: "Draft", color: "bg-slate-100 text-slate-700" },
  { value: "envoye", label: "Envoyée", labelEn: "Sent", color: "bg-blue-100 text-blue-700" },
  { value: "paye", label: "Payée", labelEn: "Paid", color: "bg-emerald-100 text-emerald-700" },
  { value: "en_retard", label: "En retard", labelEn: "Overdue", color: "bg-red-100 text-red-700" },
];

export type PaymentTerm = "reception" | "30j" | "60j" | "90j" | "cod";

export const PAYMENT_TERMS: { value: PaymentTerm; label: string; labelEn: string }[] = [
  { value: "reception", label: "À réception", labelEn: "On receipt" },
  { value: "30j", label: "30 jours", labelEn: "30 days" },
  { value: "60j", label: "60 jours", labelEn: "60 days" },
  { value: "90j", label: "90 jours", labelEn: "90 days" },
  { value: "cod", label: "COD", labelEn: "COD" },
];

export type ReglementType = "virement" | "cheque" | "especes";

export const REGLEMENT_TYPES: { value: ReglementType; label: string; labelEn: string }[] = [
  { value: "virement", label: "Virement", labelEn: "Bank transfer" },
  { value: "cheque", label: "Chèque", labelEn: "Cheque" },
  { value: "especes", label: "Espèces", labelEn: "Cash" },
];

export type Currency = "MAD" | "EUR" | "USD";

export const CURRENCIES: {
  value: Currency;
  label: string;
  symbol: string;
  wordSingular: string;
  wordPlural: string;
  wordSingularEn: string;
  wordPluralEn: string;
  centSingular: string;
  centPlural: string;
  centSingularEn: string;
  centPluralEn: string;
}[] = [
  {
    value: "MAD",
    label: "MAD — Dirham marocain",
    symbol: "MAD",
    wordSingular: "dirham",
    wordPlural: "dirhams",
    wordSingularEn: "dirham",
    wordPluralEn: "dirhams",
    centSingular: "centime",
    centPlural: "centimes",
    centSingularEn: "centime",
    centPluralEn: "centimes",
  },
  {
    value: "EUR",
    label: "EUR — Euro",
    symbol: "€",
    wordSingular: "euro",
    wordPlural: "euros",
    wordSingularEn: "euro",
    wordPluralEn: "euros",
    centSingular: "centime",
    centPlural: "centimes",
    centSingularEn: "cent",
    centPluralEn: "cents",
  },
  {
    value: "USD",
    label: "USD — Dollar US",
    symbol: "$",
    wordSingular: "dollar",
    wordPlural: "dollars",
    wordSingularEn: "dollar",
    wordPluralEn: "dollars",
    centSingular: "cent",
    centPlural: "cents",
    centSingularEn: "cent",
    centPluralEn: "cents",
  },
];

export interface EmitterSettings {
  nom: string;
  if: string;
  ice: string;
  rc: string;
  patente: string;
  cnss: string;
  formeJuridique: string;
  capital: string;
  adresse: string;
  ville: string;
  telephone: string;
  email: string;
  banque: string;
  compte: string;
  iban: string;
  logo?: string;
}

export interface Client {
  id: string;
  nom: string;
  ice: string;
  if: string;
  adresse: string;
  telephone: string;
  email: string;
  conditionsPaiement: PaymentTerm;
  echeance?: string;
  reglement?: ReglementType;
  createdAt: string;
}

export interface InvoiceItem {
  id: string;
  reference: string;
  description: string;
  quantite: number;
  prixUnitaire: number;
  tva: number;
}

export interface ClientSnapshot {
  nom: string;
  ice: string;
  if: string;
  adresse: string;
  telephone: string;
  email: string;
  conditionsPaiement: PaymentTerm;
  echeance: string;
  reglement: ReglementType | "";
}

export interface InvoiceDocument {
  id: string;
  type: DocumentType;
  numero: string;
  status: DocumentStatus;
  currency: Currency;
  ville: string;
  dateEmission: string;
  dateEcheance: string;
  reference: string;
  client: ClientSnapshot;
  items: InvoiceItem[];
  notes: string;
  legal: {
    if: string;
    ice: string;
    rc: string;
    patente: string;
    cnss: string;
    formeJuridique: string;
    capital: string;
    banque: string;
    compte: string;
    iban: string;
  };
  totals: {
    sousTotalHT: number;
    totalTVA: number;
    totalTTC: number;
  };
  createdAt: string;
  updatedAt: string;
}

export type Lang = "fr" | "en";
