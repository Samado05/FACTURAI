"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { EmitterSettings, InvoiceDocument } from "./types";
import { PAYMENT_TERMS } from "./types";
import {
  computeItem,
  documentTypeLabel,
  formatDate,
  formatMoney,
} from "./utils";

const BRAND = [22, 101, 230] as const;
const TEXT = [15, 23, 42] as const;
const MUTED = [100, 116, 139] as const;
const BORDER = [226, 232, 240] as const;

export async function exportDocumentPDF(
  doc: InvoiceDocument,
  emitter: EmitterSettings
) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 15;

  // ===== HEADER =====
  let cursorY = margin;

  // Logo
  if (emitter.logo) {
    try {
      const fmt = emitter.logo.startsWith("data:image/png")
        ? "PNG"
        : emitter.logo.startsWith("data:image/jpeg") ||
          emitter.logo.startsWith("data:image/jpg")
        ? "JPEG"
        : "PNG";
      pdf.addImage(emitter.logo, fmt, margin, cursorY, 28, 18, undefined, "FAST");
    } catch {
      // ignore image errors
    }
  }

  // Company name + address (left)
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(14);
  pdf.setTextColor(...TEXT);
  const nameX = emitter.logo ? margin + 32 : margin;
  pdf.text(emitter.nom || "Société", nameX, cursorY + 6);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  const addressLines = (emitter.adresse || "").split("\n").filter(Boolean);
  let lineY = cursorY + 11;
  addressLines.forEach((l) => {
    pdf.text(l, nameX, lineY);
    lineY += 4;
  });
  if (emitter.telephone) {
    pdf.text(`Tél : ${emitter.telephone}`, nameX, lineY);
    lineY += 4;
  }
  if (emitter.email) {
    pdf.text(`Email : ${emitter.email}`, nameX, lineY);
    lineY += 4;
  }

  // Document title block (right)
  const rightX = pageWidth - margin;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.setTextColor(...BRAND);
  pdf.text(documentTypeLabel(doc.type).toUpperCase(), rightX, cursorY + 6, {
    align: "right",
  });
  pdf.setFontSize(11);
  pdf.setTextColor(...TEXT);
  pdf.text(`N° ${doc.numero}`, rightX, cursorY + 13, { align: "right" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  pdf.text(
    `Date d'émission : ${formatDate(doc.dateEmission)}`,
    rightX,
    cursorY + 19,
    { align: "right" }
  );
  if (doc.dateEcheance) {
    pdf.text(
      `Date d'échéance : ${formatDate(doc.dateEcheance)}`,
      rightX,
      cursorY + 24,
      { align: "right" }
    );
  }
  if (doc.reference) {
    pdf.text(`Référence : ${doc.reference}`, rightX, cursorY + 29, {
      align: "right",
    });
  }

  cursorY = Math.max(lineY, cursorY + 32) + 4;

  // Separator
  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.2);
  pdf.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 6;

  // ===== CLIENT BLOCK =====
  const clientBoxY = cursorY;
  const boxW = pageWidth - margin * 2;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(...BORDER);
  pdf.roundedRect(margin, clientBoxY, boxW, 36, 1.5, 1.5, "FD");

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  pdf.text("CLIENT", margin + 4, clientBoxY + 5);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...TEXT);
  pdf.text(doc.client.nom || "—", margin + 4, clientBoxY + 11);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...TEXT);
  let cy = clientBoxY + 16;
  if (doc.client.adresse) {
    const addr = pdf.splitTextToSize(doc.client.adresse, boxW / 2 - 10);
    pdf.text(addr, margin + 4, cy);
    cy += 4 * (Array.isArray(addr) ? addr.length : 1);
  }
  if (doc.client.telephone) {
    pdf.text(`Tél : ${doc.client.telephone}`, margin + 4, cy);
    cy += 4;
  }
  if (doc.client.email) {
    pdf.text(`Email : ${doc.client.email}`, margin + 4, cy);
    cy += 4;
  }

  // Right column of client box
  const colX = margin + boxW / 2 + 2;
  let rcy = clientBoxY + 11;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  if (doc.client.ice) {
    pdf.text(`ICE : ${doc.client.ice}`, colX, rcy);
    rcy += 4.5;
  }
  const condLabel =
    PAYMENT_TERMS.find((p) => p.value === doc.client.conditionsPaiement)?.label ||
    "—";
  pdf.text(`Conditions de paiement : ${condLabel}`, colX, rcy);
  rcy += 4.5;
  if (doc.client.echeance) {
    pdf.text(`Échéance : ${formatDate(doc.client.echeance)}`, colX, rcy);
    rcy += 4.5;
  }
  if (doc.client.reglement) {
    pdf.text(`Règlement : ${doc.client.reglement}`, colX, rcy);
    rcy += 4.5;
  }

  cursorY = clientBoxY + 40;

  // ===== ITEMS TABLE =====
  // Description column width in mm — used to pre-wrap long descriptions so they
  // don't overflow into adjacent columns.
  const DESC_COL_W = 70;
  const tableData = doc.items.map((it, idx) => {
    const c = computeItem(it);
    const wrappedDesc = pdf.splitTextToSize(
      it.description || "—",
      DESC_COL_W - 4
    );
    return [
      String(idx + 1),
      Array.isArray(wrappedDesc) ? wrappedDesc.join("\n") : wrappedDesc,
      formatMoney(it.quantite),
      formatMoney(it.prixUnitaire),
      `${it.tva}%`,
      formatMoney(c.totalHT),
    ];
  });

  autoTable(pdf, {
    startY: cursorY,
    head: [
      ["#", "Description", "Qté", "P.U. HT", "TVA", "Total HT"],
    ],
    body: tableData,
    margin: { left: margin, right: margin, bottom: 30 },
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 2.5,
      lineColor: [...BORDER] as unknown as [number, number, number],
      lineWidth: 0.1,
      textColor: [...TEXT] as unknown as [number, number, number],
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [...BRAND] as unknown as [number, number, number],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: DESC_COL_W },
      2: { cellWidth: 15, halign: "right" },
      3: { cellWidth: 28, halign: "right" },
      4: { cellWidth: 15, halign: "center" },
      5: { cellWidth: 30, halign: "right" },
    },
    didDrawPage: () => drawFooter(pdf, doc, emitter),
  });

  // @ts-expect-error autoTable adds lastAutoTable to jspdf
  let afterY: number = pdf.lastAutoTable?.finalY ?? cursorY;
  afterY += 4;

  // ===== TOTALS =====
  const totalsX = pageWidth - margin - 70;
  const totalsW = 70;
  const ensureSpace = (needed: number) => {
    if (afterY + needed > pageHeight - 30) {
      pdf.addPage();
      drawFooter(pdf, doc, emitter);
      afterY = margin;
    }
  };
  ensureSpace(30);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(...TEXT);
  pdf.text("Sous-total HT", totalsX, afterY + 5);
  pdf.text(formatMoney(doc.totals.sousTotalHT), totalsX + totalsW, afterY + 5, {
    align: "right",
  });
  pdf.text("Total TVA", totalsX, afterY + 11);
  pdf.text(formatMoney(doc.totals.totalTVA), totalsX + totalsW, afterY + 11, {
    align: "right",
  });

  pdf.setFillColor(...BRAND);
  pdf.rect(totalsX - 2, afterY + 14, totalsW + 2, 9, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(255, 255, 255);
  pdf.text("Total TTC (MAD)", totalsX, afterY + 20);
  pdf.text(formatMoney(doc.totals.totalTTC), totalsX + totalsW, afterY + 20, {
    align: "right",
  });

  afterY += 28;

  // ===== NOTES =====
  if (doc.notes && doc.notes.trim()) {
    ensureSpace(20);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(...MUTED);
    pdf.text("NOTES", margin, afterY);
    afterY += 4;
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...TEXT);
    const noteLines = pdf.splitTextToSize(doc.notes, pageWidth - margin * 2);
    pdf.text(noteLines, margin, afterY);
    afterY += 4 * noteLines.length + 2;
  }

  // Draw footer on the final page (and any pages without one if pages were added manually)
  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i);
    // Re-draw footer to ensure it's present and includes page number
    drawFooter(pdf, doc, emitter, i, total);
  }

  pdf.save(`${doc.numero}.pdf`);
}

function drawFooter(
  pdf: jsPDF,
  doc: InvoiceDocument,
  emitter: EmitterSettings,
  page?: number,
  totalPages?: number
) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 15;
  const y = pageHeight - 18;

  // Separator line
  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(margin, y, pageWidth - margin, y);

  const legal = doc.legal;
  const parts = [
    `IF: ${legal.if || emitter.if || "—"}`,
    `RC: ${legal.rc || emitter.rc || "—"}`,
    `Patente: ${legal.patente || emitter.patente || "—"}`,
    `CNSS: ${legal.cnss || emitter.cnss || "—"}`,
    `Banque: ${legal.banque || emitter.banque || "—"}`,
    `Compte N°: ${legal.compte || emitter.compte || "—"}`,
  ];
  const text = parts.join(" | ");

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  pdf.setTextColor(...MUTED);
  const lines = pdf.splitTextToSize(text, pageWidth - margin * 2);
  pdf.text(lines, pageWidth / 2, y + 4, { align: "center" });

  if (page && totalPages) {
    pdf.setFontSize(7);
    pdf.text(`Page ${page} / ${totalPages}`, pageWidth - margin, pageHeight - 6, {
      align: "right",
    });
  }
}
