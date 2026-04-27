"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { useDocuments, useSettings } from "@/lib/storage";
import {
  DOCUMENT_TYPES,
  DOCUMENT_STATUSES,
} from "@/lib/types";
import type { DocumentStatus, DocumentType } from "@/lib/types";
import { documentTypeShort, formatDate, formatMoney } from "@/lib/utils";
import { exportDocumentPDF } from "@/lib/pdf";

export default function DocumentsPage() {
  const [documents, setDocuments] = useDocuments();
  const [settings] = useSettings();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<DocumentType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | "all">(
    "all"
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents
      .filter((d) => (typeFilter === "all" ? true : d.type === typeFilter))
      .filter((d) => (statusFilter === "all" ? true : d.status === statusFilter))
      .filter((d) => {
        if (!q) return true;
        return (
          d.numero.toLowerCase().includes(q) ||
          d.client.nom.toLowerCase().includes(q) ||
          d.reference.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.dateEmission).getTime() -
          new Date(a.dateEmission).getTime()
      );
  }, [documents, search, typeFilter, statusFilter]);

  const remove = (id: string) => {
    if (!confirm("Supprimer ce document ? Cette action est irréversible."))
      return;
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const updateStatus = (id: string, status: DocumentStatus) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status } : d))
    );
  };

  return (
    <>
      <PageHeader
        title="Documents"
        subtitle="Historique de vos factures, devis, BL et BC."
        actions={
          <Link href="/new" className="btn-primary">
            + Nouveau document
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          className="input max-w-xs"
          placeholder="Rechercher..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input max-w-[180px]"
          value={typeFilter}
          onChange={(e) =>
            setTypeFilter(e.target.value as DocumentType | "all")
          }
        >
          <option value="all">Tous les types</option>
          {DOCUMENT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <select
          className="input max-w-[180px]"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as DocumentStatus | "all")
          }
        >
          <option value="all">Tous les statuts</option>
          {DOCUMENT_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Numéro</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3 text-right">Montant TTC</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    {documents.length === 0 ? (
                      <>
                        Aucun document.{" "}
                        <Link
                          href="/new"
                          className="text-brand-600 hover:underline"
                        >
                          Créer le premier
                        </Link>
                      </>
                    ) : (
                      "Aucun document ne correspond aux filtres."
                    )}
                  </td>
                </tr>
              )}
              {filtered.map((d) => {
                const statusDef = DOCUMENT_STATUSES.find(
                  (s) => s.value === d.status
                );
                return (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <Link
                        href={`/documents/${d.id}`}
                        className="hover:text-brand-600"
                      >
                        {d.numero}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {documentTypeShort(d.type)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(d.dateEmission)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {d.client.nom || "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-900">
                      {formatMoney(d.totals.totalTTC)} MAD
                    </td>
                    <td className="px-4 py-3">
                      <select
                        className={`rounded-md border-none px-2 py-1 text-xs font-medium ${statusDef?.color}`}
                        value={d.status}
                        onChange={(e) =>
                          updateStatus(
                            d.id,
                            e.target.value as DocumentStatus
                          )
                        }
                      >
                        {DOCUMENT_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/documents/${d.id}`} className="btn-ghost">
                        Modifier
                      </Link>
                      <button
                        className="btn-ghost"
                        onClick={() => exportDocumentPDF(d, settings)}
                      >
                        PDF
                      </button>
                      <button
                        className="btn-ghost text-red-600"
                        onClick={() => remove(d.id)}
                      >
                        Suppr.
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
