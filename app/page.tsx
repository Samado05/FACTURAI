"use client";

import Link from "next/link";
import { useMemo } from "react";
import PageHeader from "@/components/PageHeader";
import { useDocuments, useSettings } from "@/lib/storage";
import { DOCUMENT_STATUSES } from "@/lib/types";
import { documentTypeShort, formatDate, formatMoney } from "@/lib/utils";

export default function DashboardPage() {
  const [documents] = useDocuments();
  const [settings] = useSettings();

  const stats = useMemo(() => {
    const factures = documents.filter((d) => d.type === "facture");
    const devis = documents.filter((d) => d.type === "devis");
    const totalFactureTTC = factures.reduce(
      (s, d) => s + d.totals.totalTTC,
      0
    );
    const totalPaye = factures
      .filter((d) => d.status === "paye")
      .reduce((s, d) => s + d.totals.totalTTC, 0);
    const totalEnAttente = factures
      .filter((d) => d.status === "envoye")
      .reduce((s, d) => s + d.totals.totalTTC, 0);
    return {
      docCount: documents.length,
      factureCount: factures.length,
      devisCount: devis.length,
      totalFactureTTC,
      totalPaye,
      totalEnAttente,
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

  return (
    <>
      <PageHeader
        title={`Bonjour${settings.nom ? `, ${settings.nom}` : ""} 👋`}
        subtitle="Vue d'ensemble de votre activité."
        actions={
          <Link href="/new" className="btn-primary">
            + Nouveau document
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Documents" value={String(stats.docCount)} accent="brand" />
        <StatCard label="Factures" value={String(stats.factureCount)} accent="green" />
        <StatCard label="Devis" value={String(stats.devisCount)} accent="amber" />
        <StatCard
          label="CA factures (TTC)"
          value={`${formatMoney(stats.totalFactureTTC)} MAD`}
          accent="brand"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="Factures payées"
          value={`${formatMoney(stats.totalPaye)} MAD`}
          accent="green"
        />
        <StatCard
          label="En attente de paiement"
          value={`${formatMoney(stats.totalEnAttente)} MAD`}
          accent="amber"
        />
      </div>

      <section className="mt-8 card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Documents récents
          </h2>
          <Link
            href="/documents"
            className="text-sm font-medium text-brand-600 hover:underline"
          >
            Tout voir
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Numéro</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3 text-right">Total TTC</th>
                <th className="px-4 py-3">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {recent.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    Aucun document encore.{" "}
                    <Link
                      href="/new"
                      className="text-brand-600 hover:underline"
                    >
                      Créer le premier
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
                      {formatDate(d.dateEmission)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {d.client.nom || "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-900">
                      {formatMoney(d.totals.totalTTC)} MAD
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`badge ${statusDef?.color ?? ""}`}
                      >
                        {statusDef?.label ?? d.status}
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
          <strong>Configurez votre société.</strong> Pour générer des PDF
          professionnels, complétez les{" "}
          <Link
            href="/settings"
            className="font-semibold underline underline-offset-2"
          >
            paramètres de l'émetteur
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
};

function StatCard({
  label,
  value,
  accent = "brand",
}: {
  label: string;
  value: string;
  accent?: "brand" | "green" | "amber";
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
