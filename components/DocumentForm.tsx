"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DOCUMENT_TYPES,
  DOCUMENT_STATUSES,
  PAYMENT_TERMS,
  TVA_RATES,
} from "@/lib/types";
import type {
  Client,
  ClientSnapshot,
  DocumentStatus,
  DocumentType,
  EmitterSettings,
  InvoiceDocument,
  InvoiceItem,
  PaymentTerm,
} from "@/lib/types";
import {
  useClients,
  useDocuments,
  useSettings,
} from "@/lib/storage";
import {
  computeItem,
  computeTotals,
  formatMoney,
  nextDocumentNumber,
  todayISO,
  uid,
} from "@/lib/utils";
import { exportDocumentPDF } from "@/lib/pdf";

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
    description: "",
    quantite: 1,
    prixUnitaire: 0,
    tva: 20,
  };
}

function legalFromSettings(s: EmitterSettings) {
  return {
    if: s.if,
    rc: s.rc,
    patente: s.patente,
    cnss: s.cnss,
    banque: s.banque,
    compte: s.compte,
  };
}

export default function DocumentForm({
  existing,
}: {
  existing?: InvoiceDocument;
}) {
  const router = useRouter();
  const [settings, , settingsHydrated] = useSettings();
  const [clients] = useClients();
  const [documents, setDocuments, docsHydrated] = useDocuments();

  const [type, setType] = useState<DocumentType>(existing?.type ?? "facture");
  const [numero, setNumero] = useState(existing?.numero ?? "");
  const [status, setStatus] = useState<DocumentStatus>(
    existing?.status ?? "brouillon"
  );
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
      rc: "",
      patente: "",
      cnss: "",
      banque: "",
      compte: "",
    }
  );

  // Auto-generate numero on type change for new docs
  useEffect(() => {
    if (existing) return;
    if (!docsHydrated) return;
    setNumero(nextDocumentNumber(type, documents));
  }, [type, documents, docsHydrated, existing]);

  // Pre-fill legal from settings on first hydration when empty
  useEffect(() => {
    if (existing) return;
    if (!settingsHydrated) return;
    setLegal((prev) => {
      const isEmpty = Object.values(prev).every((v) => !v);
      return isEmpty ? legalFromSettings(settings) : prev;
    });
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
    if (!numero.trim()) return "Le numéro de document est obligatoire.";
    if (!client.nom.trim()) return "Le nom du client est obligatoire.";
    if (items.length === 0) return "Ajoutez au moins une ligne.";
    for (const it of items) {
      if (!it.description.trim())
        return "Toutes les lignes doivent avoir une description.";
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
    alert("Document enregistré.");
  };

  const handleExport = async () => {
    const built = persist();
    if (!built) return;
    await exportDocumentPDF(built, settings);
  };

  return (
    <div className="space-y-6 pb-24 sm:pb-0">
      {/* Type tabs */}
      <div className="card overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4">
          {DOCUMENT_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                type === t.value
                  ? "border-brand-600 text-brand-700 bg-brand-50"
                  : "border-transparent text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Document meta */}
      <section className="card p-5">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          Informations du document
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label">Numéro</label>
            <input
              className="input"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Statut</label>
            <select
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as DocumentStatus)}
            >
              {DOCUMENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Date d'émission</label>
            <input
              type="date"
              className="input"
              value={dateEmission}
              onChange={(e) => setDateEmission(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Date d'échéance</label>
            <input
              type="date"
              className="input"
              value={dateEcheance}
              onChange={(e) => setDateEcheance(e.target.value)}
            />
          </div>
          <div className="lg:col-span-4">
            <label className="label">Référence / Objet</label>
            <input
              className="input"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Ex : Prestation de conseil — Avril 2026"
            />
          </div>
        </div>
      </section>

      {/* Émetteur */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Émetteur</h2>
          <a
            href="/settings"
            className="text-xs font-medium text-brand-600 hover:underline"
          >
            Modifier dans les paramètres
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
                {settings.telephone && <div>Tél : {settings.telephone}</div>}
                {settings.email && <div>Email : {settings.email}</div>}
                {settings.if && <div>IF : {settings.if}</div>}
                {settings.rc && <div>RC : {settings.rc}</div>}
              </div>
            </>
          ) : (
            <div className="text-slate-500">
              Aucun émetteur configuré.{" "}
              <a
                href="/settings"
                className="font-medium text-brand-600 hover:underline"
              >
                Configurer maintenant
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Client */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Client</h2>
          {clients.length > 0 && (
            <select
              className="input max-w-xs"
              value={selectedClientId}
              onChange={(e) => pickClient(e.target.value)}
            >
              <option value="">— Charger depuis le carnet —</option>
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
              Nom / Société <span className="text-red-500">*</span>
            </label>
            <input
              className="input"
              value={client.nom}
              onChange={(e) => updateClient("nom", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">ICE</label>
            <input
              className="input"
              value={client.ice}
              onChange={(e) => updateClient("ice", e.target.value)}
            />
          </div>
          <div>
            <label className="label">Téléphone</label>
            <input
              className="input"
              value={client.telephone}
              onChange={(e) => updateClient("telephone", e.target.value)}
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              value={client.email}
              onChange={(e) => updateClient("email", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="label">Adresse</label>
            <textarea
              className="input min-h-[64px]"
              value={client.adresse}
              onChange={(e) => updateClient("adresse", e.target.value)}
            />
          </div>
          <div>
            <label className="label">Conditions de paiement</label>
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
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Échéance</label>
            <input
              type="date"
              className="input"
              value={client.echeance}
              onChange={(e) => updateClient("echeance", e.target.value)}
            />
          </div>
          <div>
            <label className="label">Règlement</label>
            <input
              className="input"
              placeholder="Virement / Chèque / Espèces"
              value={client.reglement}
              onChange={(e) => updateClient("reglement", e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Items */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Désignations
          </h2>
          <button type="button" className="btn-secondary" onClick={addItem}>
            + Ajouter une ligne
          </button>
        </div>

        {/* Desktop / tablet table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-2">Description</th>
                <th className="py-2 px-2 w-20 text-right">Qté</th>
                <th className="py-2 px-2 w-32 text-right">P.U. HT</th>
                <th className="py-2 px-2 w-24">TVA %</th>
                <th className="py-2 px-2 w-32 text-right">Total HT</th>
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
                        value={it.description}
                        onChange={(e) =>
                          updateItem(it.id, "description", e.target.value)
                        }
                        placeholder="Désignation..."
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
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
                        step="any"
                        inputMode="decimal"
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
                      <select
                        className="input"
                        value={it.tva}
                        onChange={(e) =>
                          updateItem(
                            it.id,
                            "tva",
                            parseFloat(e.target.value) || 0
                          )
                        }
                      >
                        {TVA_RATES.map((r) => (
                          <option key={r} value={r}>
                            {r}%
                          </option>
                        ))}
                      </select>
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
                        aria-label="Supprimer la ligne"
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

        {/* Mobile card layout */}
        <div className="sm:hidden space-y-3">
          {items.map((it, idx) => {
            const c = computeItem(it);
            return (
              <div
                key={it.id}
                className="relative rounded-xl border border-slate-200 bg-slate-50/50 p-3"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Ligne {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(it.id)}
                    disabled={items.length === 1}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                    aria-label="Supprimer la ligne"
                  >
                    <span className="text-xl leading-none">×</span>
                  </button>
                </div>

                <div className="mb-2">
                  <label className="label">Description</label>
                  <input
                    className="input"
                    value={it.description}
                    onChange={(e) =>
                      updateItem(it.id, "description", e.target.value)
                    }
                    placeholder="Désignation..."
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="label">Qté</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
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
                  </div>
                  <div>
                    <label className="label">P.U. HT</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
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
                  </div>
                  <div>
                    <label className="label">TVA</label>
                    <select
                      className="input"
                      value={it.tva}
                      onChange={(e) =>
                        updateItem(
                          it.id,
                          "tva",
                          parseFloat(e.target.value) || 0
                        )
                      }
                    >
                      {TVA_RATES.map((r) => (
                        <option key={r} value={r}>
                          {r}%
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm">
                  <span className="text-slate-500">Total HT</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatMoney(c.totalHT)} MAD
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Totals */}
        <div className="mt-5 flex justify-end">
          <div className="w-full max-w-sm space-y-1 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Sous-total HT</span>
              <span className="tabular-nums">
                {formatMoney(totals.sousTotalHT)} MAD
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total TVA</span>
              <span className="tabular-nums">
                {formatMoney(totals.totalTVA)} MAD
              </span>
            </div>
            <div className="mt-1 flex justify-between rounded-lg bg-brand-600 px-3 py-2 text-base font-bold text-white">
              <span>Total TTC</span>
              <span className="tabular-nums">
                {formatMoney(totals.totalTTC)} MAD
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Notes */}
      <section className="card p-5">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Notes</h2>
        <textarea
          className="input min-h-[100px]"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Informations complémentaires..."
        />
      </section>

      {/* Legal & banking */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Informations légales & bancaires
          </h2>
          <button
            type="button"
            className="text-xs font-medium text-brand-600 hover:underline"
            onClick={() => setLegal(legalFromSettings(settings))}
          >
            Reprendre depuis les paramètres
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ["if", "IF"],
              ["rc", "RC"],
              ["patente", "Patente"],
              ["cnss", "CNSS"],
              ["banque", "Banque"],
              ["compte", "Compte N° (RIB)"],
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

      {/* Desktop / tablet actions */}
      <div className="hidden sm:flex sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white/95 p-4 backdrop-blur">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => router.back()}
        >
          Annuler
        </button>
        <button type="button" className="btn-secondary" onClick={handleSaveStay}>
          Enregistrer
        </button>
        <button type="button" className="btn-primary" onClick={handleSave}>
          Enregistrer & retourner
        </button>
        <button type="button" className="btn-primary" onClick={handleExport}>
          Exporter PDF
        </button>
      </div>

      {/* Mobile actions: stack of buttons + fixed PDF export bar */}
      <div className="sm:hidden flex flex-col gap-2">
        <button
          type="button"
          className="btn-secondary w-full"
          onClick={() => router.back()}
        >
          Annuler
        </button>
        <button
          type="button"
          className="btn-secondary w-full"
          onClick={handleSaveStay}
        >
          Enregistrer
        </button>
        <button
          type="button"
          className="btn-primary w-full"
          onClick={handleSave}
        >
          Enregistrer & retourner
        </button>
      </div>

      {/* Fixed PDF export bar on mobile (sits above bottom nav) */}
      <div
        className="sm:hidden fixed left-0 right-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-2 backdrop-blur"
        style={{
          bottom: "calc(64px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <button
          type="button"
          className="btn-primary w-full"
          onClick={handleExport}
        >
          Exporter PDF
        </button>
      </div>
    </div>
  );
}
