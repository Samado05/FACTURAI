"use client";

import { useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useClients } from "@/lib/storage";
import type { Client, PaymentTerm } from "@/lib/types";
import { PAYMENT_TERMS } from "@/lib/types";
import { uid } from "@/lib/utils";

const EMPTY: Client = {
  id: "",
  nom: "",
  ice: "",
  adresse: "",
  telephone: "",
  email: "",
  conditionsPaiement: "30j",
  echeance: "",
  reglement: "",
  createdAt: "",
};

export default function ClientsPage() {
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
        c.email.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const startNew = () =>
    setEditing({ ...EMPTY, id: uid(), createdAt: new Date().toISOString() });

  const startEdit = (c: Client) => setEditing({ ...c });

  const save = () => {
    if (!editing) return;
    if (!editing.nom.trim()) {
      alert("Le nom du client est obligatoire.");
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
    if (!confirm("Supprimer ce client ?")) return;
    setClients((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle="Gérez votre carnet d'adresses clients."
        actions={
          <button className="btn-primary" onClick={startNew}>
            + Nouveau client
          </button>
        }
      />

      <div className="mb-4">
        <input
          className="input max-w-sm"
          placeholder="Rechercher un client..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Nom / Société</th>
                <th className="px-4 py-3">ICE</th>
                <th className="px-4 py-3 hidden md:table-cell">Téléphone</th>
                <th className="px-4 py-3 hidden md:table-cell">Email</th>
                <th className="px-4 py-3">Paiement</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    Aucun client.{" "}
                    <button
                      onClick={startNew}
                      className="text-brand-600 hover:underline"
                    >
                      Ajouter un client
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
                    {c.telephone || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                    {c.email || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {PAYMENT_TERMS.find(
                      (p) => p.value === c.conditionsPaiement
                    )?.label || "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="btn-ghost"
                      onClick={() => startEdit(c)}
                    >
                      Modifier
                    </button>
                    <button
                      className="btn-ghost text-red-600"
                      onClick={() => remove(c.id)}
                    >
                      Supprimer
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
  onChange,
  onClose,
  onSave,
}: {
  client: Client;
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
              ? "Modifier le client"
              : "Nouveau client"}
          </h2>
          <button onClick={onClose} className="btn-ghost">
            ✕
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label="Nom / Société" required>
            <input
              className="input"
              value={client.nom}
              onChange={(e) => update("nom", e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label="ICE">
            <input
              className="input"
              value={client.ice}
              onChange={(e) => update("ice", e.target.value)}
            />
          </Field>
          <Field label="Adresse" full>
            <textarea
              className="input min-h-[70px]"
              value={client.adresse}
              onChange={(e) => update("adresse", e.target.value)}
            />
          </Field>
          <Field label="Téléphone">
            <input
              className="input"
              value={client.telephone}
              onChange={(e) => update("telephone", e.target.value)}
            />
          </Field>
          <Field label="Email">
            <input
              className="input"
              type="email"
              value={client.email}
              onChange={(e) => update("email", e.target.value)}
            />
          </Field>
          <Field label="Conditions de paiement">
            <select
              className="input"
              value={client.conditionsPaiement}
              onChange={(e) =>
                update("conditionsPaiement", e.target.value as PaymentTerm)
              }
            >
              {PAYMENT_TERMS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Échéance">
            <input
              type="date"
              className="input"
              value={client.echeance || ""}
              onChange={(e) => update("echeance", e.target.value)}
            />
          </Field>
          <Field label="Règlement (Virement / Chèque / Espèces)" full>
            <input
              className="input"
              value={client.reglement || ""}
              onChange={(e) => update("reglement", e.target.value)}
              placeholder="Virement bancaire"
            />
          </Field>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button className="btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button className="btn-primary" onClick={onSave}>
            Enregistrer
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
