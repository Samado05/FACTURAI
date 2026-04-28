"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CURRENCIES,
  DOCUMENT_TYPES,
  DOCUMENT_STATUSES,
  PAYMENT_TERMS,
  REGLEMENT_TYPES,
} from "@/lib/types";
import type {
  Client,
  ClientSnapshot,
  Currency,
  DocumentStatus,
  DocumentType,
  EmitterSettings,
  InvoiceDocument,
  InvoiceItem,
  PaymentTerm,
  ReglementType,
} from "@/lib/types";
import {
  useClients,
  useDocuments,
  useLang,
  useSettings,
} from "@/lib/storage";
import {
  computeItem,
  computeTotals,
  currencySymbol,
  formatMoney,
  nextDocumentNumber,
  todayISO,
  uid,
} from "@/lib/utils";
import { amountInWords } from "@/lib/numberToWords";
import { exportDocumentPDF } from "@/lib/pdf";
import { t } from "@/lib/i18n";

const PAYMENT_DAYS: Record<PaymentTerm, number> = {
  reception: 0,
  "30j": 30,
  "60j": 60,
  "90j": 90,
  cod: 0,
};

const EMPTY_CLIENT: ClientSnapshot = {
  nom: "",
  ice: "",
  if: "",
  adresse: "",
  telephone: "",
  email: "",
  conditionsPaiement: "30j",
  echeance: "",
  reglement: "",
};

function makeEmptyItem(): InvoiceItem {
  return {
    id: uid(),
    reference: "",
    description: "",
    quantite: 1,
    prixUnitaire: 0,
    tva: 20,
  };
}

function legalFromSettings(s: EmitterSettings) {
  return {
    if: s.if,
    ice: s.ice,
    rc: s.rc,
    patente: s.patente,
    cnss: s.cnss,
    formeJuridique: s.formeJuridique,
    capital: s.capital,
    banque: s.banque,
    compte: s.compte,
    iban: s.iban,
  };
}

export default function DocumentForm({
  existing,
}: {
  existing?: InvoiceDocument;
}) {
  const router = useRouter();
  const [lang] = useLang();
  const [settings, , settingsHydrated] = useSettings();
  const [clients] = useClients();
  const [documents, setDocuments, docsHydrated] = useDocuments();

  const [type, setType] = useState<DocumentType>(existing?.type ?? "facture");
  const [numero, setNumero] = useState(existing?.numero ?? "");
  const [status, setStatus] = useState<DocumentStatus>(
    existing?.status ?? "brouillon"
  );
  const [currency, setCurrency] = useState<Currency>(
    existing?.currency ?? "MAD"
  );
  const [ville, setVille] = useState(existing?.ville ?? "");
  const [dateEmission, setDateEmission] = useState(
    existing?.dateEmission ?? todayISO()
  );
  const [dateEcheance, setDateEcheance] = useState(
    existing?.dateEcheance ?? ""
  );
  const [reference, setReference] = useState(existing?.reference ?? "");
  const [client, setClient] = useState<ClientSnapshot>(
    existing?.client ?? { ...EMPTY_CLIENT }
  );
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [items, setItems] = useState<InvoiceItem[]>(
    existing?.items?.length ? existing.items : [makeEmptyItem()]
  );
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [legal, setLegal] = useState(
    existing?.legal ?? {
      if: "",
      ice: "",
      rc: "",
      patente: "",
      cnss: "",
      formeJuridique: "",
      capital: "",
      banque: "",
      compte: "",
      iban: "",
    }
  );

  // Auto-generate numero on type change for new docs
  useEffect(() => {
    if (existing) return;
    if (!docsHydrated) return;
    setNumero(nextDocumentNumber(type, documents));
  }, [type, documents, docsHydrated, existing]);

  // Pre-fill ville and legal from settings on first hydration
  useEffect(() => {
    if (existing) return;
    if (!settingsHydrated) return;
    setLegal((prev) => {
      const isEmpty = Object.values(prev).every((v) => !v);
      return isEmpty ? legalFromSettings(settings) : prev;
    });
    setVille((prev) => prev || settings.ville || "");
  }, [settings, settingsHydrated, existing]);

  // Auto-update échéance based on conditions de paiement
  useEffect(() => {
    if (!dateEmission) return;
    const days = PAYMENT_DAYS[client.conditionsPaiement];
    if (days > 0) {
      const d = new Date(dateEmission);
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + days);
        const iso = d.toISOString().slice(0, 10);
        setDateEcheance(iso);
        setClient((p) => ({ ...p, echeance: iso }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.conditionsPaiement, dateEmission]);

  const totals = useMemo(() => computeTotals(items), [items]);
  const symbol = currencySymbol(currency);
  const wordsPreview = useMemo(
    () => amountInWords(totals.totalTTC, currency, lang),
    [totals.totalTTC, currency, lang]
  );

  const updateClient = <K extends keyof ClientSnapshot>(
    k: K,
    v: ClientSnapshot[K]
  ) => setClient((p) => ({ ...p, [k]: v }));

  const updateItem = <K extends keyof InvoiceItem>(
    id: string,
    k: K,
    v: InvoiceItem[K]
  ) =>
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, [k]: v } : it))
    );

  const addItem = () => setItems((p) => [...p, makeEmptyItem()]);
  const removeItem = (id: string) =>
    setItems((p) =>
      p.length === 1 ? p : p.filter((it) => it.id !== id)
    );

  const pickClient = (id: string) => {
    setSelectedClientId(id);
    if (!id) return;
    const c: Client | undefined = clients.find((cc) => cc.id === id);
    if (!c) return;
    setClient({
      nom: c.nom,
      ice: c.ice,
      if: c.if,
      adresse: c.adresse,
      telephone: c.telephone,
      email: c.email,
      conditionsPaiement: c.conditionsPaiement,
      echeance: c.echeance ?? "",
      reglement: c.reglement ?? "",
    });
  };

  const buildDocument = (): InvoiceDocument => {
    const now = new Date().toISOString();
    return {
      id: existing?.id ?? uid(),
      type,
      numero,
      status,
      currency,
      ville,
      dateEmission,
      dateEcheance,
      reference,
      client,
      items,
      notes,
      legal,
      totals,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
  };

  const validate = (): string | null => {
    if (!numero.trim()) return t(lang, "validate_numero");
    if (!client.nom.trim()) return t(lang, "validate_client");
    if (items.length === 0) return t(lang, "validate_items");
    for (const it of items) {
      if (!it.description.trim()) return t(lang, "validate_item_desc");
    }
    return null;
  };

  const persist = (): InvoiceDocument | null => {
    const err = validate();
    if (err) {
      alert(err);
      return null;
    }
    const built = buildDocument();
    setDocuments((prev) => {
      const idx = prev.findIndex((d) => d.id === built.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = built;
        return next;
      }
      return [built, ...prev];
    });
    return built;
  };

  const handleSave = () => {
    const built = persist();
    if (built) {
      router.push("/documents");
    }
  };

  const handleSaveStay = () => {
    persist();
    alert(t(lang, "doc_export_alert_saved"));
  };

  const handleExport = async () => {
    const built = persist();
    if (!built) return;
    await exportDocumentPDF(built, settings, lang);
  };

  const docTypeLabel = (val: DocumentType) => {
    const def = DOCUMENT_TYPES.find((d) => d.value === val);
    return lang === "en" ? def?.labelEn : def?.label;
  };

  const statusLabel = (val: DocumentStatus) => {
    const def = DOCUMENT_STATUSES.find((s) => s.value === val);
    return lang === "en" ? def?.labelEn : def?.label;
  };

  const termLabel = (val: PaymentTerm) => {
    const def = PAYMENT_TERMS.find((d) => d.value === val);
    return lang === "en" ? def?.labelEn : def?.label;
  };

  const reglementLabel = (val: ReglementType) => {
    const def = REGLEMENT_TYPES.find((r) => r.value === val);
    return lang === "en" ? def?.labelEn : def?.label;
  };

  return (
    <div className="space-y-6">
      {/* Type tabs */}
      <div className="card overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4">
          {DOCUMENT_TYPES.map((tt) => (
            <button
              key={tt.value}
              type="button"
              onClick={() => setType(tt.value)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                type === tt.value
                  ? "border-brand-600 text-brand-700 bg-brand-50"
                  : "border-transparent text-slate-600 hover:bg-slate-50"
              }`}
            >
              {docTypeLabel(tt.value)}
            </button>
          ))}
        </div>
      </div>

      {/* Document meta */}
      <section className="card p-5">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          {t(lang, "doc_section_info")}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label">{t(lang, "field_number")}</label>
            <input
              className="input"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_status")}</label>
            <select
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as DocumentStatus)}
            >
              {DOCUMENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {statusLabel(s.value)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t(lang, "field_currency")}</label>
            <select
              className="input"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
            >
              {CURRENCIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.value} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t(lang, "field_city")}</label>
            <input
              className="input"
              value={ville}
              onChange={(e) => setVille(e.target.value)}
              placeholder="Casablanca"
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_issue_date")}</label>
            <input
              type="date"
              className="input"
              value={dateEmission}
              onChange={(e) => setDateEmission(e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_due_date")}</label>
            <input
              type="date"
              className="input"
              value={dateEcheance}
              onChange={(e) => setDateEcheance(e.target.value)}
            />
          </div>
          <div className="lg:col-span-4">
            <label className="label">{t(lang, "field_reference")}</label>
            <input
              className="input"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={
                lang === "en"
                  ? "e.g. Consulting services — April 2026"
                  : "Ex : Prestation de conseil — Avril 2026"
              }
            />
          </div>
        </div>
      </section>

      {/* Émetteur */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {t(lang, "doc_section_emitter")}
          </h2>
          <a
            href="/settings"
            className="text-xs font-medium text-brand-600 hover:underline"
          >
            {t(lang, "doc_emitter_modify")}
          </a>
        </div>
        <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
          {settings.nom ? (
            <>
              <div className="font-semibold text-slate-900">{settings.nom}</div>
              {settings.adresse && (
                <div className="whitespace-pre-line text-slate-600">
                  {settings.adresse}
                </div>
              )}
              <div className="mt-1 grid grid-cols-1 gap-1 text-xs text-slate-500 sm:grid-cols-2">
                {settings.telephone && (
                  <div>
                    {lang === "en" ? "Tel" : "Tél"} : {settings.telephone}
                  </div>
                )}
                {settings.email && <div>Email : {settings.email}</div>}
                {settings.if && <div>IF : {settings.if}</div>}
                {settings.ice && <div>ICE : {settings.ice}</div>}
                {settings.rc && <div>RC : {settings.rc}</div>}
                {settings.patente && (
                  <div>
                    {t(lang, "field_patente")} : {settings.patente}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="text-slate-500">
              {t(lang, "doc_emitter_none")}{" "}
              <a
                href="/settings"
                className="font-medium text-brand-600 hover:underline"
              >
                {t(lang, "doc_emitter_configure_now")}
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Client */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {t(lang, "doc_section_client")}
          </h2>
          {clients.length > 0 && (
            <select
              className="input max-w-xs"
              value={selectedClientId}
              onChange={(e) => pickClient(e.target.value)}
            >
              <option value="">{t(lang, "doc_load_client")}</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label">
              {t(lang, "field_name")} <span className="text-red-500">*</span>
            </label>
            <input
              className="input"
              value={client.nom}
              onChange={(e) => updateClient("nom", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_ice")}</label>
            <input
              className="input"
              value={client.ice}
              onChange={(e) => updateClient("ice", e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_if")}</label>
            <input
              className="input"
              value={client.if}
              onChange={(e) => updateClient("if", e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_phone")}</label>
            <input
              className="input"
              value={client.telephone}
              onChange={(e) => updateClient("telephone", e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_email")}</label>
            <input
              className="input"
              type="email"
              value={client.email}
              onChange={(e) => updateClient("email", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="label">{t(lang, "field_address")}</label>
            <textarea
              className="input min-h-[64px]"
              value={client.adresse}
              onChange={(e) => updateClient("adresse", e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_payment_terms")}</label>
            <select
              className="input"
              value={client.conditionsPaiement}
              onChange={(e) =>
                updateClient(
                  "conditionsPaiement",
                  e.target.value as PaymentTerm
                )
              }
            >
              {PAYMENT_TERMS.map((p) => (
                <option key={p.value} value={p.value}>
                  {termLabel(p.value)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t(lang, "field_due_date")}</label>
            <input
              type="date"
              className="input"
              value={client.echeance}
              onChange={(e) => updateClient("echeance", e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t(lang, "field_payment_method")}</label>
            <select
              className="input"
              value={client.reglement}
              onChange={(e) =>
                updateClient("reglement", e.target.value as ReglementType | "")
              }
            >
              <option value="">—</option>
              {REGLEMENT_TYPES.map((r) => (
                <option key={r.value} value={r.value}>
                  {reglementLabel(r.value)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Items */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {t(lang, "doc_section_items")}
          </h2>
          <button type="button" className="btn-secondary" onClick={addItem}>
            {t(lang, "btn_add_line")}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-2 w-32">{t(lang, "field_item_ref")}</th>
                <th className="py-2 px-2">{t(lang, "field_designation")}</th>
                <th className="py-2 px-2 w-32 text-right">
                  {t(lang, "field_unit_price")}
                </th>
                <th className="py-2 px-2 w-20 text-right">
                  {t(lang, "field_qty")}
                </th>
                <th className="py-2 px-2 w-20">{t(lang, "field_tva")}</th>
                <th className="py-2 px-2 w-32 text-right">
                  {t(lang, "field_amount_ht")}
                </th>
                <th className="py-2 pl-2 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const c = computeItem(it);
                return (
                  <tr key={it.id} className="border-b border-slate-100">
                    <td className="py-2 pr-2">
                      <input
                        className="input"
                        value={it.reference}
                        onChange={(e) =>
                          updateItem(it.id, "reference", e.target.value)
                        }
                        placeholder="REF-001"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        className="input"
                        value={it.description}
                        onChange={(e) =>
                          updateItem(it.id, "description", e.target.value)
                        }
                        placeholder={
                          lang === "en" ? "Designation..." : "Désignation..."
                        }
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="input text-right"
                        value={it.prixUnitaire}
                        onChange={(e) =>
                          updateItem(
                            it.id,
                            "prixUnitaire",
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="input text-right"
                        value={it.quantite}
                        onChange={(e) =>
                          updateItem(
                            it.id,
                            "quantite",
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="any"
                        className="input text-right"
                        value={it.tva}
                        onChange={(e) =>
                          updateItem(
                            it.id,
                            "tva",
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </td>
                    <td className="py-2 px-2 text-right font-medium tabular-nums text-slate-900">
                      {formatMoney(c.totalHT)}
                    </td>
                    <td className="py-2 pl-2">
                      <button
                        type="button"
                        onClick={() => removeItem(it.id)}
                        disabled={items.length === 1}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                        aria-label={t(lang, "btn_delete")}
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:justify-between">
          <div className="rounded-lg bg-slate-50 p-3 text-sm italic text-slate-700 lg:max-w-md">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {t(lang, "field_amount_in_words")}
            </div>
            <div className="mt-1">{wordsPreview}</div>
          </div>
          <div className="w-full max-w-sm space-y-1 text-sm lg:w-80">
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, "field_subtotal_ht")}</span>
              <span className="tabular-nums">
                {formatMoney(totals.sousTotalHT)} {symbol}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, "field_total_tva")}</span>
              <span className="tabular-nums">
                {formatMoney(totals.totalTVA)} {symbol}
              </span>
            </div>
            <div className="mt-1 flex justify-between rounded-lg bg-brand-600 px-3 py-2 text-base font-bold text-white">
              <span>{t(lang, "field_total_ttc")}</span>
              <span className="tabular-nums">
                {formatMoney(totals.totalTTC)} {symbol}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Notes */}
      <section className="card p-5">
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          {t(lang, "doc_section_notes")}
        </h2>
        <textarea
          className="input min-h-[100px]"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={
            lang === "en"
              ? "Additional information..."
              : "Informations complémentaires..."
          }
        />
      </section>

      {/* Legal & banking */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {t(lang, "doc_section_legal")}
          </h2>
          <button
            type="button"
            className="text-xs font-medium text-brand-600 hover:underline"
            onClick={() => setLegal(legalFromSettings(settings))}
          >
            {t(lang, "doc_legal_reset")}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ["if", t(lang, "field_if")],
              ["ice", t(lang, "field_ice")],
              ["rc", t(lang, "field_rc")],
              ["patente", t(lang, "field_patente")],
              ["cnss", t(lang, "field_cnss")],
              ["formeJuridique", t(lang, "field_legal_form")],
              ["capital", t(lang, "field_capital")],
              ["banque", t(lang, "field_bank")],
              ["compte", t(lang, "field_account")],
              ["iban", t(lang, "field_iban")],
            ] as const
          ).map(([k, label]) => (
            <div key={k}>
              <label className="label">{label}</label>
              <input
                className="input"
                value={legal[k]}
                onChange={(e) =>
                  setLegal((p) => ({ ...p, [k]: e.target.value }))
                }
              />
            </div>
          ))}
        </div>
      </section>

      {/* Actions */}
      <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white/95 p-4 backdrop-blur">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => router.back()}
        >
          {t(lang, "btn_cancel")}
        </button>
        <button type="button" className="btn-secondary" onClick={handleSaveStay}>
          {t(lang, "btn_save")}
        </button>
        <button type="button" className="btn-primary" onClick={handleSave}>
          {t(lang, "btn_save_back")}
        </button>
        <button type="button" className="btn-primary" onClick={handleExport}>
          {t(lang, "btn_export_pdf")}
        </button>
      </div>
    </div>
  );
}
