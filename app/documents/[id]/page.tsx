"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DocumentForm from "@/components/DocumentForm";
import { useDocuments, useLang } from "@/lib/storage";
import type { InvoiceDocument } from "@/lib/types";
import { t } from "@/lib/i18n";

export default function EditDocumentPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [lang] = useLang();
  const [documents, , hydrated] = useDocuments();
  const [doc, setDoc] = useState<InvoiceDocument | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    const found = documents.find((d) => d.id === params.id);
    setDoc(found ?? null);
  }, [hydrated, documents, params.id]);

  if (!hydrated) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500">
        {t(lang, "doc_loading")}
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="card p-8 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          {t(lang, "doc_not_found")}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          {t(lang, "doc_not_found_hint")}
        </p>
        <button
          onClick={() => router.push("/documents")}
          className="btn-primary mt-4"
        >
          {t(lang, "doc_back_to_documents")}
        </button>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={`${t(lang, "doc_modify_title")} ${doc.numero}`}
        subtitle={t(lang, "doc_modify_subtitle")}
      />
      <DocumentForm existing={doc} />
    </>
  );
}
