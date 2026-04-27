"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DocumentForm from "@/components/DocumentForm";
import { useDocuments } from "@/lib/storage";
import type { InvoiceDocument } from "@/lib/types";

export default function EditDocumentPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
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
        Chargement...
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="card p-8 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          Document introuvable
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Le document demandé n'existe pas ou a été supprimé.
        </p>
        <button
          onClick={() => router.push("/documents")}
          className="btn-primary mt-4"
        >
          Retour aux documents
        </button>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={`Modifier ${doc.numero}`}
        subtitle="Mettez à jour les informations du document."
      />
      <DocumentForm existing={doc} />
    </>
  );
}
