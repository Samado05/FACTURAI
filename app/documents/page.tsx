"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { useDocuments, useLang, useSettings } from "@/lib/storage";
import {
  DOCUMENT_TYPES,
  DOCUMENT_STATUSES,
} from "@/lib/types";
import type { DocumentStatus, DocumentType } from "@/lib/types";
import {
  applyOverdue,
  currencySymbol,
  documentTypeShort,
  formatDate,
  formatMoney,
} from "@/lib/utils";
import { exportDocumentPDF } from "@/lib/pdf";
import { t } from "@/lib/i18n";

export default function DocumentsPage() {
  const [lang] = useLang();
  const [documents, setDocuments, hydrated] = useDocuments();
  const [settings] = useSettings();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<DocumentType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | "all">(
    "all"
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Auto-mark overdue invoices on mount/refresh
  useEffect(() => {
    if (!hydrated) return;
    const updated = applyOverdue(documents);
    if (updated !== documents) setDocuments(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents
      .filter((d) => (typeFilter === "all" ? true : d.type === typeFilter))
      .filter((d) => (statusFilter === "all" ? true : d.status === statusFilter))
      .filter((d) => {
        if (!dateFrom) return true;
        return d.dateEmission >= dateFrom;
      })
      .filter((d) => {
        if (!dateTo) return true;
        return d.dateEmission <= dateTo;
      })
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
  }, [documents, search, typeFilter, statusFilter, dateFrom, dateTo]);

  const remove = (id: string) => {
    if (!confirm(t(lang, "confirm_delete_doc"))) return;
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const updateStatus = (id: string, status: DocumentStatus) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status } : d))
    );
  };

  const statusLabel = (s: DocumentStatus) => {
    const def = DOCUMENT_STATUSES.find((x) => x.value === s);
    return def ? (lang === "en" ? def.labelEn : def.label) : s;
  };

  const typeLabel = (val: DocumentType) => {
    const def = DOCUMENT_TYPES.find((d) => d.value === val);
    return def ? (lang === "en" ? def.labelEn : def.label) : val;
  };

  return (
    <>
      <PageHeader
        title={t(lang, "nav_documents")}
        subtitle={t(lang, "documents_subtitle")}
        actions={
          <Link href="/new" className="btn-primary">
            {t(lang, "btn_new_document")}
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          className="input max-w-xs"
          placeholder={t(lang, "documents_search")}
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
          <option value="all">{t(lang, "documents_all_types")}</option>
          {DOCUMENT_TYPES.map((tt) => (
            <option key={tt.value} value={tt.value}>
              {typeLabel(tt.value)}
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
          <option value="all">{t(lang, "documents_all_statuses")}</option>
          {DOCUMENT_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {statusLabel(s.value)}
            </option>
          ))}
        </select>
        <input
          type="date"
          className="input max-w-[160px]"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label={lang === "en" ? "From date" : "Date début"}
        />
        <input
          type="date"
          className="input max-w-[160px]"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label={lang === "en" ? "To date" : "Date fin"}
        />
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">{t(lang, "table_number")}</th>
                <th className="px-4 py-3">{t(lang, "table_type")}</th>
                <th className="px-4 py-3">{t(lang, "table_date")}</th>
                <th className="px-4 py-3">{t(lang, "table_client")}</th>
                <th className="px-4 py-3 text-right">
                  {t(lang, "table_amount_ttc")}
                </th>
                <th className="px-4 py-3">{t(lang, "table_status")}</th>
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
                    {documents.length === 0 ? (
                      <>
                        {t(lang, "documents_empty")}{" "}
                        <Link
                          href="/new"
                          className="text-brand-600 hover:underline"
                        >
                          {t(lang, "dashboard_create_first")}
                        </Link>
                      </>
                    ) : (
                      t(lang, "documents_no_match")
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
                      {formatDate(d.dateEmission, lang)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {d.client.nom || "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-900">
                      {formatMoney(d.totals.totalTTC)} {currencySymbol(d.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        className={`rounded-md border-none px-2 py-1 text-xs font-medium ${statusDef?.color ?? ""}`}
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
                            {statusLabel(s.value)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/documents/${d.id}`} className="btn-ghost">
                        {t(lang, "btn_modify")}
                      </Link>
                      <button
                        className="btn-ghost"
                        onClick={() =>
                          exportDocumentPDF(d, settings, lang)
                        }
                      >
                        {t(lang, "btn_pdf")}
                      </button>
                      <button
                        className="btn-ghost text-red-600"
                        onClick={() => remove(d.id)}
                      >
                        {t(lang, "btn_short_delete")}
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
