export type DocumentType = "facture" | "devis" | "bl" | "bc";

export const DOCUMENT_TYPES: { value: DocumentType; label: string; short: string; prefix: string }[] = [
  { value: "facture", label: "Facture", short: "Facture", prefix: "FAC" },
  { value: "devis", label: "Devis", short: "Devis", prefix: "DEV" },
  { value: "bl", label: "Bon de Livraison", short: "BL", prefix: "BL" },
  { value: "bc", label: "Bon de Commande", short: "BC", prefix: "BC" },
];

export type DocumentStatus = "brouillon" | "envoye" | "paye" | "annule";

export const DOCUMENT_STATUSES: { value: DocumentStatus; label: string; color: string }[] = [
  { value: "brouillon", label: "Brouillon", color: "bg-slate-100 text-slate-700" },
  { value: "envoye", label: "Envoyé", color: "bg-blue-100 text-blue-700" },
  { value: "paye", label: "Payé", color: "bg-green-100 text-green-700" },
  { value: "annule", label: "Annulé", color: "bg-red-100 text-red-700" },
];

export type PaymentTerm =
  | "reception"
  | "30j"
  | "60j"
  | "90j"
  | "cod";

export const PAYMENT_TERMS: { value: PaymentTerm; label: string }[] = [
  { value: "reception", label: "À réception" },
  { value: "30j", label: "30 jours" },
  { value: "60j", label: "60 jours" },
  { value: "90j", label: "90 jours" },
  { value: "cod", label: "COD" },
];

export const TVA_RATES = [0, 7, 10, 14, 20] as const;

export interface EmitterSettings {
  nom: string;
  if: string;
  rc: string;
  patente: string;
  cnss: string;
  adresse: string;
  telephone: string;
  email: string;
  banque: string;
  compte: string;
  logo?: string;
}

export interface Client {
  id: string;
  nom: string;
  ice: string;
  adresse: string;
  telephone: string;
  email: string;
  conditionsPaiement: PaymentTerm;
  echeance?: string;
  reglement?: string;
  createdAt: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantite: number;
  prixUnitaire: number;
  tva: number;
}

export interface ClientSnapshot {
  nom: string;
  ice: string;
  adresse: string;
  telephone: string;
  email: string;
  conditionsPaiement: PaymentTerm;
  echeance: string;
  reglement: string;
}

export interface InvoiceDocument {
  id: string;
  type: DocumentType;
  numero: string;
  status: DocumentStatus;
  dateEmission: string;
  dateEcheance: string;
  reference: string;
  client: ClientSnapshot;
  items: InvoiceItem[];
  notes: string;
  legal: {
    if: string;
    rc: string;
    patente: string;
    cnss: string;
    banque: string;
    compte: string;
  };
  totals: {
    sousTotalHT: number;
    totalTVA: number;
    totalTTC: number;
  };
  createdAt: string;
  updatedAt: string;
}
