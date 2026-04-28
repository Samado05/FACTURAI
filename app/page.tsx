"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import PageHeader from "@/components/PageHeader";
import { useDocuments, useLang, useSettings } from "@/lib/storage";
import { DOCUMENT_STATUSES } from "@/lib/types";
import {
  applyOverdue,
  currencySymbol,
  documentTypeShort,
  formatDate,
  formatMoney,
} from "@/lib/utils";
import { t } from "@/lib/i18n";

export default function DashboardPage() {
  const [lang] = useLang();
  const [documents, setDocuments, hydrated] = useDocuments();
  const [settings] = useSettings();

  // Auto-mark overdue invoices
  useEffect(() => {
    if (!hydrated) return;
    const updated = applyOverdue(documents);
    if (updated !== documents) setDocuments(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const stats = useMemo(() => {
    const factures = documents.filter((d) => d.type === "facture");
    const devis = documents.filter((d) => d.type === "devis");
    // Use MAD as the dashboard reference currency (or fall back to no symbol mix)
    const sumByCurrency = (
      list: typeof documents,
      cur: string
    ): number =>
      list
        .filter((d) => d.currency === cur)
        .reduce((s, d) => s + d.totals.totalTTC, 0);

    const totalFactureMAD = sumByCurrency(factures, "MAD");
    const totalPayeMAD = sumByCurrency(
      factures.filter((d) => d.status === "paye"),
      "MAD"
    );
    const totalEnAttenteMAD = sumByCurrency(
      factures.filter((d) => d.status === "envoye"),
      "MAD"
    );
    const totalEnRetardMAD = sumByCurrency(
      factures.filter((d) => d.status === "en_retard"),
      "MAD"
    );
    const overdueCount = factures.filter((d) => d.status === "en_retard").length;
    const pendingCount = factures.filter((d) => d.status === "envoye").length;
    return {
      docCount: documents.length,
      factureCount: factures.length,
      devisCount: devis.length,
      totalFactureMAD,
      totalPayeMAD,
      totalEnAttenteMAD,
      totalEnRetardMAD,
      overdueCount,
      pendingCount,
    };
  }, [documents]);

  const recent = useMemo(
    () =>
      [...documents]
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )
        .slice(0, 5),
    [documents]
  );

  const greeting = `${t(lang, "hello")}${settings.nom ? `, ${settings.nom}` : ""} 👋`;

  const statusLabel = (val: string) => {
    const def = DOCUMENT_STATUSES.find((s) => s.value === val);
    return def ? (lang === "en" ? def.labelEn : def.label) : val;
  };

  return (
    <>
      <PageHeader
        title={greeting}
        subtitle={t(lang, "dashboard_subtitle")}
        actions={
          <Link href="/new" className="btn-primary">
            {t(lang, "btn_new_document")}
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard
          label={t(lang, "dashboard_documents")}
          value={String(stats.docCount)}
          accent="brand"
        />
        <StatCard
          label={t(lang, "dashboard_factures")}
          value={String(stats.factureCount)}
          accent="green"
        />
        <StatCard
          label={t(lang, "dashboard_devis")}
          value={String(stats.devisCount)}
          accent="amber"
        />
        <StatCard
          label={t(lang, "dashboard_overdue")}
          value={String(stats.overdueCount)}
          accent="red"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t(lang, "dashboard_ca_ttc")}
          value={`${formatMoney(stats.totalFactureMAD)} MAD`}
          accent="brand"
        />
        <StatCard
          label={t(lang, "dashboard_paid")}
          value={`${formatMoney(stats.totalPayeMAD)} MAD`}
          accent="green"
        />
        <StatCard
          label={`${t(lang, "dashboard_pending")} (${stats.pendingCount})`}
          value={`${formatMoney(stats.totalEnAttenteMAD)} MAD`}
          accent="amber"
        />
        <StatCard
          label={`${t(lang, "dashboard_overdue")} (${stats.overdueCount})`}
          value={`${formatMoney(stats.totalEnRetardMAD)} MAD`}
          accent="red"
        />
      </div>

      <section className="mt-8 card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            {t(lang, "dashboard_recent")}
          </h2>
          <Link
            href="/documents"
            className="text-sm font-medium text-brand-600 hover:underline"
          >
            {t(lang, "dashboard_view_all")}
          </Link>
        </div>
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
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {recent.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    {t(lang, "dashboard_empty")}{" "}
                    <Link
                      href="/new"
                      className="text-brand-600 hover:underline"
                    >
                      {t(lang, "dashboard_create_first")}
                    </Link>
                  </td>
                </tr>
              )}
              {recent.map((d) => {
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
                      <span className={`badge ${statusDef?.color ?? ""}`}>
                        {statusLabel(d.status)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {!settings.nom && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <strong>{t(lang, "dashboard_configure")}</strong>{" "}
          {t(lang, "dashboard_configure_hint")}{" "}
          <Link
            href="/settings"
            className="font-semibold underline underline-offset-2"
          >
            {t(lang, "nav_settings")}
          </Link>
          .
        </div>
      )}
    </>
  );
}

const ACCENTS: Record<string, string> = {
  brand: "from-brand-500 to-brand-700",
  green: "from-emerald-500 to-emerald-700",
  amber: "from-amber-500 to-amber-700",
  red: "from-red-500 to-red-700",
};

function StatCard({
  label,
  value,
  accent = "brand",
}: {
  label: string;
  value: string;
  accent?: "brand" | "green" | "amber" | "red";
}) {
  return (
    <div className="card p-4">
      <div
        className={`mb-2 inline-block rounded-md bg-gradient-to-br ${ACCENTS[accent]} px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white`}
      >
        {label}
      </div>
      <div className="text-xl font-bold text-slate-900 sm:text-2xl">{value}</div>
    </div>
  );
}
