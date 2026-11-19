import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BankAccount, Transaction, TransactionCategory } from '../types/finance';
import { BANK_PNG_LOGOS, resolveBankId } from '../components/common/BankSymbol';

export interface StatementRow {
  id: string;
  dataMov: string;
  dataValor: string;
  description: string;
  categoryName: string;
  accountName: string;
  signedAmount: number;
  saldoCont: number;
  type: Transaction['type'];
}

export interface StatementData {
  bankId: string;
  holderName: string;
  bankTitle: string;
  accountNumber: string;
  product: string;
  branch: string;
  currency: string;
  consultDateTime: string;
  processedAt: string;
  periodFrom: string;
  periodTo: string;
  saldoContabilistico: number;
  saldoAutorizado: number;
  saldoDisponivel: number;
  saldoDescobAutorizado: number;
  saldoIndisponivel: number;
  saldoCativo: number;
  totalEntradas: number;
  totalSaidas: number;
  rows: StatementRow[];
}

export function formatAmountPT(val: number): string {
  return new Intl.NumberFormat('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateTime(d: Date, withSeconds = false): string {
  const datePart = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const timePart = withSeconds
    ? `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
    : `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return `${datePart} ${timePart}`;
}

function txDelta(t: Transaction): number {
  return t.type === 'income' ? t.amount : -t.amount;
}

export interface BuildStatementOptions {
  allTransactions: Transaction[];
  bankAccounts: BankAccount[];
  categories: TransactionCategory[];
  accountId: string; // 'all' or specific BankAccount.id
  fromDate?: string;
  toDate?: string;
  holderName?: string;
  bankIdOverride?: string;
  bankTitleOverride?: string;
}

export function buildStatement({
  allTransactions,
  bankAccounts,
  categories,
  accountId,
  fromDate,
  toDate,
  holderName,
  bankIdOverride,
  bankTitleOverride,
}: BuildStatementOptions): StatementData {
  const now = new Date();
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(bankAccounts.map((a) => [a.id, a]));

  const selectedAcc = accountId !== 'all' ? accMap.get(accountId) : undefined;
  const relevantAccounts = selectedAcc ? [selectedAcc] : bankAccounts;

  const currentBalance = relevantAccounts.reduce((sum, a) => sum + a.balance, 0);

  // All transactions belonging to the target account(s), newest -> oldest for running balance walkback
  const accountTxsDesc = allTransactions
    .filter((t) => (selectedAcc ? t.accountId === selectedAcc.id : true))
    .sort((a, b) => {
      const cmp = b.date.localeCompare(a.date);
      if (cmp !== 0) return cmp;
      return b.id.localeCompare(a.id);
    });

  // Compute Saldo Cont. right after each transaction
  const saldoByTxId = new Map<string, number>();
  let running = currentBalance;
  for (const t of accountTxsDesc) {
    saldoByTxId.set(t.id, running);
    running -= txDelta(t);
  }

  // Filter by requested date range and sort chronologically oldest -> newest (bank statement order)
  const filteredAsc = accountTxsDesc
    .filter((t) => {
      if (fromDate && t.date < fromDate) return false;
      if (toDate && t.date > toDate) return false;
      return true;
    })
    .reverse();

  const rows: StatementRow[] = filteredAsc.map((t) => {
    const acc = accMap.get(t.accountId);
    return {
      id: t.id,
      dataMov: t.date,
      dataValor: t.date,
      description: t.description,
      categoryName: catMap.get(t.categoryId) || 'Geral',
      accountName: acc ? `${acc.bankName} · ${acc.name}` : 'Conta',
      signedAmount: txDelta(t),
      saldoCont: saldoByTxId.get(t.id) ?? currentBalance,
      type: t.type,
    };
  });

  const totalEntradas = rows
    .filter((r) => r.signedAmount > 0)
    .reduce((sum, r) => sum + r.signedAmount, 0);
  const totalSaidas = rows
    .filter((r) => r.signedAmount < 0)
    .reduce((sum, r) => sum + Math.abs(r.signedAmount), 0);

  const computedFrom =
    fromDate || (rows.length > 0 ? rows[0].dataMov : now.toISOString().slice(0, 10));
  const computedTo =
    toDate || (rows.length > 0 ? rows[rows.length - 1].dataMov : now.toISOString().slice(0, 10));

  const productLabel = selectedAcc
    ? selectedAcc.type === 'credit'
      ? 'CARTÃO DE CRÉDITO'
      : selectedAcc.type === 'cash'
      ? 'CARTEIRA / NUMERÁRIO'
      : 'CONTA À ORDEM'
    : `CONSOLIDADO (${bankAccounts.length} ${bankAccounts.length === 1 ? 'CONTA' : 'CONTAS'})`;

  const resolvedBankId =
    bankIdOverride ||
    (selectedAcc ? resolveBankId(selectedAcc.bankId, selectedAcc.bankName) : 'kofre');
  const resolvedBankTitle =
    bankTitleOverride?.trim() ||
    (selectedAcc ? selectedAcc.bankName : 'Kofre — Todas as Contas');

  return {
    bankId: resolvedBankId,
    holderName: holderName?.trim() || (selectedAcc ? selectedAcc.name : 'Titular Kofre'),
    bankTitle: resolvedBankTitle,
    accountNumber: selectedAcc
      ? selectedAcc.accountNumberMasked || selectedAcc.id
      : bankAccounts.length === 1
      ? bankAccounts[0].accountNumberMasked
      : `${bankAccounts.length} contas`,
    product: productLabel,
    branch: selectedAcc ? selectedAcc.bankName : 'Kofre Digital',
    currency: selectedAcc?.currency || 'EUR',
    consultDateTime: formatDateTime(now, false),
    processedAt: formatDateTime(now, true),
    periodFrom: computedFrom,
    periodTo: computedTo,
    saldoContabilistico: currentBalance,
    saldoAutorizado: currentBalance,
    saldoDisponivel: currentBalance,
    saldoDescobAutorizado: 0,
    saldoIndisponivel: 0,
    saldoCativo: 0,
    totalEntradas,
    totalSaidas,
    rows,
  };
}

function drawPdfBankSymbol(doc: jsPDF, bankId: string, x: number, y: number, s: number): void {
  const id = resolveBankId(bankId);
  const cx = x + s / 2;
  const cy = y + s / 2;
  const r = 1.8;

  switch (id) {
    case 'montepio':
      doc.setFillColor(204, 0, 51);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setFillColor(255, 255, 255);
      doc.triangle(x + s * 0.2, y + s * 0.28, x + s * 0.74, y + s * 0.28, x + s * 0.5, y + s * 0.45, 'F');
      doc.triangle(x + s * 0.26, y + s * 0.42, x + s * 0.52, y + s * 0.5, x + s * 0.4, y + s * 0.78, 'F');
      doc.triangle(x + s * 0.54, y + s * 0.49, x + s * 0.8, y + s * 0.4, x + s * 0.58, y + s * 0.78, 'F');
      break;
    case 'cgd':
      doc.setFillColor(0, 82, 155);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.5);
      doc.circle(cx, cy, s * 0.27, 'S');
      doc.ellipse(cx, cy, s * 0.13, s * 0.27, 'S');
      doc.line(cx - s * 0.27, cy, cx + s * 0.27, cy);
      break;
    case 'millennium':
      doc.setFillColor(150, 0, 75);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.75);
      doc.line(x + s * 0.24, y + s * 0.74, x + s * 0.24, y + s * 0.28);
      doc.line(x + s * 0.24, y + s * 0.28, cx, y + s * 0.54);
      doc.line(cx, y + s * 0.54, x + s * 0.76, y + s * 0.28);
      doc.line(x + s * 0.76, y + s * 0.28, x + s * 0.76, y + s * 0.74);
      doc.setFillColor(245, 184, 0);
      doc.circle(cx, y + s * 0.3, s * 0.055, 'F');
      break;
    case 'santander':
      doc.setFillColor(236, 0, 0);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setFillColor(255, 255, 255);
      doc.ellipse(cx, y + s * 0.62, s * 0.24, s * 0.17, 'F');
      doc.triangle(cx, y + s * 0.2, x + s * 0.34, y + s * 0.55, x + s * 0.66, y + s * 0.55, 'F');
      break;
    case 'activobank':
      doc.setFillColor(0, 163, 224);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.75);
      doc.line(x + s * 0.3, y + s * 0.74, cx, y + s * 0.25);
      doc.line(cx, y + s * 0.25, x + s * 0.7, y + s * 0.74);
      doc.line(x + s * 0.36, y + s * 0.58, x + s * 0.64, y + s * 0.58);
      doc.setFillColor(255, 255, 255);
      doc.circle(x + s * 0.76, y + s * 0.26, s * 0.06, 'F');
      break;
    case 'novobanco':
      doc.setFillColor(0, 133, 66);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setFillColor(255, 255, 255);
      doc.ellipse(x + s * 0.37, cy - s * 0.02, s * 0.14, s * 0.16, 'F');
      doc.setFillColor(166, 226, 46);
      doc.ellipse(x + s * 0.63, cy + s * 0.03, s * 0.14, s * 0.16, 'F');
      break;
    case 'bpi':
      doc.setFillColor(230, 107, 0);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setFillColor(255, 255, 255);
      doc.circle(cx, y + s * 0.3, s * 0.1, 'F');
      doc.circle(cx, y + s * 0.7, s * 0.1, 'F');
      doc.circle(x + s * 0.3, cy, s * 0.1, 'F');
      doc.circle(x + s * 0.7, cy, s * 0.1, 'F');
      doc.setFillColor(255, 209, 102);
      doc.circle(cx, cy, s * 0.07, 'F');
      break;
    case 'revolut':
      doc.setFillColor(25, 28, 31);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('R', cx, cy + 1.3, { align: 'center' });
      doc.setFillColor(0, 117, 235);
      doc.circle(x + s * 0.76, y + s * 0.24, s * 0.06, 'F');
      break;
    case 'moey':
      doc.setFillColor(68, 214, 44);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('m!', cx, cy + 1.1, { align: 'center' });
      break;
    case 'bankinter':
      doc.setFillColor(255, 102, 0);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.8);
      doc.line(x + s * 0.26, y + s * 0.34, cx, y + s * 0.62);
      doc.line(cx, y + s * 0.62, x + s * 0.74, y + s * 0.34);
      doc.line(x + s * 0.3, y + s * 0.74, x + s * 0.7, y + s * 0.74);
      break;
    default:
      // Kofre temple emblem
      doc.setFillColor(12, 107, 77);
      doc.roundedRect(x, y, s, s, r, r, 'F');
      doc.setFillColor(245, 243, 238);
      doc.triangle(cx, y + s * 0.18, x + s * 0.2, y + s * 0.4, x + s * 0.8, y + s * 0.4, 'F');
      doc.rect(x + s * 0.25, y + s * 0.46, s * 0.1, s * 0.28, 'F');
      doc.rect(x + s * 0.45, y + s * 0.46, s * 0.1, s * 0.28, 'F');
      doc.rect(x + s * 0.65, y + s * 0.46, s * 0.1, s * 0.28, 'F');
      doc.rect(x + s * 0.2, y + s * 0.77, s * 0.6, s * 0.07, 'F');
      doc.setFillColor(212, 175, 99);
      doc.circle(cx, y + s * 0.31, s * 0.045, 'F');
      break;
  }
}

async function loadRoundedPngDataUrl(src: string, withBorder?: boolean): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load logo'));
      img.src = src;
    });

    const size = 160;
    const radius = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(size - radius, 0);
    ctx.quadraticCurveTo(size, 0, size, radius);
    ctx.lineTo(size, size - radius);
    ctx.quadraticCurveTo(size, size, size - radius, size);
    ctx.lineTo(radius, size);
    ctx.quadraticCurveTo(0, size, 0, size - radius);
    ctx.lineTo(0, radius);
    ctx.quadraticCurveTo(0, 0, radius, 0);
    ctx.closePath();
    ctx.clip();

    ctx.drawImage(img, 0, 0, size, size);

    if (withBorder) {
      ctx.strokeStyle = 'rgba(20, 21, 19, 0.14)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export async function downloadStatementPDF(statement: StatementData): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  // Header brand lockup with real bank symbol
  const resolvedId = resolveBankId(statement.bankId, statement.bankTitle);
  const pngAsset = BANK_PNG_LOGOS[resolvedId];
  const logoDataUrl = pngAsset
    ? await loadRoundedPngDataUrl(pngAsset.src, pngAsset.whiteBg)
    : null;

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', marginX, 12.2, 9.2, 9.2);
  } else {
    drawPdfBankSymbol(doc, statement.bankId, marginX, 12.4, 8.8);
  }

  doc.setTextColor(20, 21, 19);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(statement.bankTitle, marginX + 11.5, 18.4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(107, 104, 96);
  doc.text('Kofre · Extrato de Conta', pageWidth - marginX, 18.2, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(20, 21, 19);
  doc.text('Consulta de Movimentos', marginX, 28);

  // Section 1: Dados da Conta
  let y = 33;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 104, 96);
  doc.text('Dados da Conta', marginX, y);
  doc.setDrawColor(140, 136, 128);
  doc.setLineWidth(0.35);
  doc.line(marginX, y + 1.5, pageWidth - marginX, y + 1.5);

  y += 6;
  const leftLabelX = marginX;
  const leftValX = marginX + 34;
  const rightLabelX = marginX + 98;
  const rightValX = marginX + 124;

  const drawMetaRow = (
    rowY: number,
    l1: string,
    v1: string,
    l2: string,
    v2: string
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(90, 87, 80);
    doc.text(l1, leftLabelX, rowY);
    doc.setTextColor(20, 21, 19);
    doc.text(v1.slice(0, 36), leftValX, rowY);

    if (l2) {
      doc.setTextColor(90, 87, 80);
      doc.text(l2, rightLabelX, rowY);
      doc.setTextColor(20, 21, 19);
      doc.text(v2.slice(0, 34), rightValX, rowY);
    }
  };

  drawMetaRow(y, 'Nome Titular', statement.holderName, 'Instituição', statement.branch);
  drawMetaRow(y + 4.3, 'Nº Conta', statement.accountNumber, 'Moeda', statement.currency);
  drawMetaRow(
    y + 8.6,
    'Produto',
    statement.product,
    'Movimentos',
    `De ${statement.periodFrom} a ${statement.periodTo}`
  );
  drawMetaRow(y + 12.9, 'Data/Hora Consulta', statement.consultDateTime, '', '');

  // Section 2: Saldos
  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 104, 96);
  doc.text('Saldos', marginX, y);
  doc.line(marginX, y + 1.5, pageWidth - marginX, y + 1.5);

  y += 6;
  const drawBalanceRow = (
    rowY: number,
    l1: string,
    v1: number,
    l2: string,
    v2: number
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(90, 87, 80);
    doc.text(l1, marginX, rowY);
    doc.setTextColor(20, 21, 19);
    doc.text(formatAmountPT(v1), marginX + 86, rowY, { align: 'right' });

    doc.setTextColor(90, 87, 80);
    doc.text(l2, marginX + 98, rowY);
    doc.setTextColor(20, 21, 19);
    doc.text(formatAmountPT(v2), pageWidth - marginX, rowY, { align: 'right' });
  };

  drawBalanceRow(
    y,
    'Saldo Contabilístico',
    statement.saldoContabilistico,
    'Saldo Descob. Autorizado',
    statement.saldoDescobAutorizado
  );
  drawBalanceRow(
    y + 4.3,
    'Saldo Autorizado',
    statement.saldoAutorizado,
    'Saldo Disponível',
    statement.saldoDisponivel
  );

  // Section 3: Valores a Disponibilizar
  y += 11;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 104, 96);
  doc.text('Valores a Disponibilizar', marginX, y);
  doc.line(marginX, y + 1.5, pageWidth - marginX, y + 1.5);

  y += 6;
  drawBalanceRow(
    y,
    'Saldo Indisponível',
    statement.saldoIndisponivel,
    'Saldo Cativo',
    statement.saldoCativo
  );

  // Table of Movements
  const tableStartY = y + 7;
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: marginX, right: marginX, bottom: 18 },
    head: [['Data Mov.', 'Data Valor', 'Descrição', 'Importância', 'Saldo Cont.']],
    body: statement.rows.map((r) => [
      r.dataMov,
      r.dataValor,
      r.description,
      formatAmountPT(r.signedAmount),
      formatAmountPT(r.saldoCont),
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: { top: 1.8, right: 2, bottom: 1.8, left: 2 },
      textColor: [20, 21, 19],
      lineColor: [232, 228, 218],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [240, 237, 229],
      textColor: [62, 60, 55],
      fontStyle: 'bold',
      halign: 'left',
      lineColor: [160, 156, 148],
      lineWidth: { top: 0.3, bottom: 0.3, left: 0, right: 0 },
    },
    alternateRowStyles: {
      fillColor: [250, 249, 246],
    },
    columnStyles: {
      0: { cellWidth: 22, halign: 'center' },
      1: { cellWidth: 22, halign: 'center' },
      2: { cellWidth: contentWidth - 22 - 22 - 26 - 26, halign: 'left' },
      3: { cellWidth: 26, halign: 'right' },
      4: { cellWidth: 26, halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.column.index === 0 || data.column.index === 1) {
          data.cell.styles.halign = 'center';
        }
        if (data.column.index === 3 || data.column.index === 4) {
          data.cell.styles.halign = 'right';
        }
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFontSize(7.5);
      doc.setTextColor(122, 118, 109);
      doc.text(
        `Informação processada pelo Kofre em ${statement.processedAt}`,
        marginX,
        pageHeight - 9
      );
      doc.text(
        `Pág. ${data.pageNumber} de ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 9,
        { align: 'right' }
      );
    },
  });

  const slug = statement.bankTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const today = new Date().toISOString().slice(0, 10);
  doc.save(`extrato_${slug || 'kofre'}_${today}.pdf`);
}

export function downloadStatementCSV(statement: StatementData): void {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;

  const lines: string[] = [
    ['Consulta de Movimentos', statement.bankTitle].map(esc).join(';'),
    ['Nome Titular', statement.holderName, 'Instituição', statement.branch].map(esc).join(';'),
    ['Nº Conta', statement.accountNumber, 'Moeda', statement.currency].map(esc).join(';'),
    ['Produto', statement.product, 'Período', `De ${statement.periodFrom} a ${statement.periodTo}`]
      .map(esc)
      .join(';'),
    ['Data/Hora Consulta', statement.consultDateTime].map(esc).join(';'),
    [
      'Saldo Contabilístico',
      formatAmountPT(statement.saldoContabilistico),
      'Saldo Disponível',
      formatAmountPT(statement.saldoDisponivel),
    ]
      .map(esc)
      .join(';'),
    '',
    ['Data Mov.', 'Data Valor', 'Descrição', 'Categoria', 'Conta', 'Importância', 'Saldo Cont.']
      .map(esc)
      .join(';'),
    ...statement.rows.map((r) =>
      [
        r.dataMov,
        r.dataValor,
        esc(r.description),
        esc(r.categoryName),
        esc(r.accountName),
        formatAmountPT(r.signedAmount),
        formatAmountPT(r.saldoCont),
      ].join(';')
    ),
  ];

  // UTF-8 BOM so Microsoft Excel PT opens accents cleanly
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = statement.bankTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  link.href = url;
  link.download = `extrato_${slug || 'kofre'}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
