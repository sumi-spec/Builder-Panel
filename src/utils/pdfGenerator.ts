import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BuilderProfile, Expense, Quotation } from '@/types/domain';
import { formatDate, formatINR } from './formatters';

export function downloadQuotationPdf(quotation: Quotation, builder?: BuilderProfile | null) {
  const doc = new jsPDF();

  doc.setFillColor(255, 117, 24);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('BuildMore Builder Management Portal', 14, 12);
  doc.setFontSize(10);
  doc.text('Quotation & Trade Material Estimate', 14, 19);

  doc.setTextColor(16, 21, 28);
  doc.setFontSize(11);
  doc.text(`Quote Number: ${quotation.quoteNumber}`, 14, 34);
  doc.text(`Status: ${quotation.status.replace(/_/g, ' ').toUpperCase()}`, 14, 40);
  doc.text(`Date: ${formatDate(quotation.createdAt)}`, 14, 46);
  if (quotation.projectName) {
    doc.text(`Project: ${quotation.projectName}`, 14, 52);
  }

  if (builder) {
    doc.setFontSize(10);
    doc.text(`Builder: ${builder.companyName}`, 120, 34);
    doc.text(`GSTIN: ${builder.gstNumber || 'N/A'}`, 120, 40);
    doc.text(`Phone: ${builder.phone}`, 120, 46);
  }

  autoTable(doc, {
    startY: 60,
    head: [['Item', 'Qty', 'Unit', 'Unit Price', 'GST %', 'Tax', 'Line Total']],
    body: quotation.items.map((it) => [
      it.itemName,
      String(it.quantity),
      it.unit,
      formatINR(it.unitPrice),
      `${it.gstRate}%`,
      formatINR(it.taxAmount),
      formatINR(it.lineTotal),
    ]),
    headStyles: { fillColor: [255, 117, 24] },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  doc.setFontSize(10);
  doc.text(`Subtotal: ${formatINR(quotation.subtotal)}`, 130, finalY + 10);
  doc.text(`Tax (GST): ${formatINR(quotation.taxTotal)}`, 130, finalY + 16);
  doc.text(`Transport: ${formatINR(quotation.transportCharge)}`, 130, finalY + 22);
  doc.text(`Discount: -${formatINR(quotation.discountAmount)}`, 130, finalY + 28);
  doc.setFontSize(12);
  doc.text(`Grand Total: ${formatINR(quotation.grandTotal)}`, 130, finalY + 36);

  doc.save(`${quotation.quoteNumber}.pdf`);
}

export function downloadExpenseReportPdf(params: {
  expenses: Expense[];
  builder?: BuilderProfile | null;
  projectLabel?: string;
}) {
  const doc = new jsPDF();
  doc.setFillColor(16, 21, 28);
  doc.rect(0, 0, 210, 22, 'F');
  doc.setTextColor(255, 117, 24);
  doc.setFontSize(15);
  doc.text('BuildMore — Project Expense Report', 14, 14);

  doc.setTextColor(16, 21, 28);
  doc.setFontSize(10);
  doc.text(`Company: ${params.builder?.companyName ?? 'Builder'}`, 14, 30);
  doc.text(`Scope: ${params.projectLabel ?? 'All Projects'}`, 14, 36);
  doc.text(`Generated: ${formatDate(new Date())}`, 14, 42);

  const total = params.expenses.reduce((sum, e) => sum + e.amount, 0);

  autoTable(doc, {
    startY: 48,
    head: [['Date', 'Project', 'Category', 'Vendor', 'Description', 'Amount']],
    body: params.expenses.map((e) => [
      formatDate(e.expenseDate),
      e.projectName ?? '—',
      e.category,
      e.vendorName,
      e.description,
      formatINR(e.amount),
    ]),
    headStyles: { fillColor: [255, 117, 24] },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  doc.setFontSize(12);
  doc.text(`Total Expenditure: ${formatINR(total)}`, 14, finalY + 12);
  doc.save(`buildmore-expense-report-${Date.now()}.pdf`);
}
