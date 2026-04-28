"use client";

import { useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useClients, useLang } from "@/lib/storage";
import type { Client, PaymentTerm, ReglementType } from "@/lib/types";
import { PAYMENT_TERMS, REGLEMENT_TYPES } from "@/lib/types";
import { uid } from "@/lib/utils";
import { t } from "@/lib/i18n";

const EMPTY: Client = {
  id: "",
  nom: "",
  ice: "",
  if: "",
  adresse: "",
  telephone: "",
  email: "",
  conditionsPaiement: "30j",
  echeance: "",
  reglement: "virement",
  createdAt: "",
};

export default function ClientsPage() {
  const [lang] = useLang();
  const [clients, setClients] = useClients();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Client | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.nom.toLowerCase().includes(q) ||
        c.ice.toLowerCase().includes(q) ||
        (c.if || "").toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const startNew = () =>
    setEditing({ ...EMPTY, id: uid(), createdAt: new Date().toISOString() });

  const startEdit = (c: Client) =>
    setEditing({ ...EMPTY, ...c, if: c.if ?? "" });

  const save = () => {
    if (!editing) return;
    if (!editing.nom.trim()) {
      alert(t(lang, "validate_client"));
      return;
    }
    setClients((prev) => {
      const exists = prev.some((c) => c.id === editing.id);
      if (exists) {
        return prev.map((c) => (c.id === editing.id ? editing : c));
      }
      return [...prev, editing];
    });
    setEditing(null);
  };

  const remove = (id: string) => {
    if (!confirm(t(lang, "confirm_delete_client"))) return;
    setClients((prev) => prev.filter((c) => c.id !== id));
  };

  const termLabel = (val: PaymentTerm) => {
    const def = PAYMENT_TERMS.find((p) => p.value === val);
    return def ? (lang === "en" ? def.labelEn : def.label) : "—";
  };

  return (
    <>
      <PageHeader
        title={t(lang, "nav_clients")}
        subtitle={t(lang, "clients_subtitle")}
        actions={
          <button className="btn-primary" onClick={startNew}>
            {t(lang, "btn_new_client")}
          </button>
        }
      />

      <div className="mb-4">
        <input
          className="input max-w-sm"
          placeholder={t(lang, "clients_search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">{t(lang, "field_name")}</th>
                <th className="px-4 py-3">{t(lang, "field_ice")}</th>
                <th className="px-4 py-3 hidden md:table-cell">
                  {t(lang, "field_if")}
                </th>
                <th className="px-4 py-3 hidden md:table-cell">
                  {t(lang, "field_phone")}
                </th>
                <th className="px-4 py-3 hidden lg:table-cell">
                  {t(lang, "field_email")}
                </th>
                <th className="px-4 py-3">{t(lang, "field_payment_terms")}</th>
                <th className="px-4 py-3 text-right">
                  {t(lang, "table_actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    {t(lang, "clients_empty")}{" "}
                    <button
                      onClick={startNew}
                      className="text-brand-600 hover:underline"
                    >
                      {t(lang, "clients_add")}
                    </button>
                  </td>
                </tr>
              )}
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {c.nom}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.ice || "—"}</td>
                  <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                    {c.if || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                    {c.telephone || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600 hidden lg:table-cell">
                    {c.email || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {termLabel(c.conditionsPaiement)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="btn-ghost"
                      onClick={() => startEdit(c)}
                    >
                      {t(lang, "btn_modify")}
                    </button>
                    <button
                      className="btn-ghost text-red-600"
                      onClick={() => remove(c.id)}
                    >
                      {t(lang, "btn_delete")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <ClientModal
          client={editing}
          lang={lang}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}
    </>
  );
}

function ClientModal({
  client,
  lang,
  onChange,
  onClose,
  onSave,
}: {
  client: Client;
  lang: "fr" | "en";
  onChange: (c: Client) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const update = <K extends keyof Client>(k: K, v: Client[K]) =>
    onChange({ ...client, [k]: v });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            {client.createdAt && client.nom
              ? lang === "en"
                ? "Edit client"
                : "Modifier le client"
              : lang === "en"
                ? "New client"
                : "Nouveau client"}
          </h2>
          <button onClick={onClose} className="btn-ghost">
            ✕
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label={t(lang, "field_name")} required>
            <input
              className="input"
              value={client.nom}
              onChange={(e) => update("nom", e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label={t(lang, "field_ice")}>
            <input
              className="input"
              value={client.ice}
              onChange={(e) => update("ice", e.target.value)}
            />
          </Field>
          <Field label={t(lang, "field_if")}>
            <input
              className="input"
              value={client.if}
              onChange={(e) => update("if", e.target.value)}
            />
          </Field>
          <Field label={t(lang, "field_phone")}>
            <input
              className="input"
              value={client.telephone}
              onChange={(e) => update("telephone", e.target.value)}
            />
          </Field>
          <Field label={t(lang, "field_email")}>
            <input
              className="input"
              type="email"
              value={client.email}
              onChange={(e) => update("email", e.target.value)}
            />
          </Field>
          <Field label={t(lang, "field_address")} full>
            <textarea
              className="input min-h-[70px]"
              value={client.adresse}
              onChange={(e) => update("adresse", e.target.value)}
            />
          </Field>
          <Field label={t(lang, "field_payment_terms")}>
            <select
              className="input"
              value={client.conditionsPaiement}
              onChange={(e) =>
                update("conditionsPaiement", e.target.value as PaymentTerm)
              }
            >
              {PAYMENT_TERMS.map((p) => (
                <option key={p.value} value={p.value}>
                  {lang === "en" ? p.labelEn : p.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t(lang, "field_payment_method")}>
            <select
              className="input"
              value={client.reglement || ""}
              onChange={(e) =>
                update("reglement", e.target.value as ReglementType)
              }
            >
              <option value="">—</option>
              {REGLEMENT_TYPES.map((r) => (
                <option key={r.value} value={r.value}>
                  {lang === "en" ? r.labelEn : r.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button className="btn-secondary" onClick={onClose}>
            {t(lang, "btn_cancel")}
          </button>
          <button className="btn-primary" onClick={onSave}>
            {t(lang, "btn_save")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  full,
  children,
}: {
  label: string;
  required?: boolean;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <label className="label">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}
