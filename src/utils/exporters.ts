import { jsPDF } from 'jspdf';
import type { BusinessSettings, Payment, Sale, SaleItem } from '../types/domain';
import { formatPdfNaira } from './currency';
import { formatFullDate } from './date';

function formatPaperDate(timestamp: number): string {
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function buildInvoicePdfDoc(
  sale: Sale,
  items: SaleItem[],
  payments: Payment[],
  settings: BusinessSettings,
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  let y = 54;

  // Warm ivory paper background
  doc.setFillColor(245, 243, 238);
  doc.rect(0, 0, pageW, pageH, 'F');

  const hasCustomLogo = Boolean(
    settings.invoiceLogoDataUrl && settings.invoiceLogoDataUrl.trim().length > 0,
  );
  const showWordmark = settings.invoiceLogoShowWordmark ?? false;
  const bizTitle = (settings.businessName || 'NNADIX TOOLS').trim();

  if (hasCustomLogo && settings.invoiceLogoDataUrl) {
    try {
      const props = doc.getImageProperties(settings.invoiceLogoDataUrl);
      const ratio = props.width && props.height ? props.width / props.height : 1;
      const maxH = 32;
      const maxW = showWordmark ? 56 : 160;
      let drawW = maxH * ratio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = maxW / ratio;
      }
      const drawY = 44 + (32 - drawH) / 2;
      doc.addImage(settings.invoiceLogoDataUrl, 'PNG', 46, drawY, drawW, drawH);

      if (showWordmark) {
        const textX = 46 + drawW + 10;
        if (bizTitle.toUpperCase() === 'NNADIX TOOLS') {
          doc.setTextColor(17, 24, 39);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(16);
          doc.text('NNADIX', textX, 56);
          doc.setTextColor(255, 107, 0);
          doc.setFontSize(10);
          doc.text('TOOLS', textX, 69);
        } else {
          doc.setTextColor(17, 24, 39);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(15);
          doc.text(bizTitle.toUpperCase(), textX, 62);
        }
      }
    } catch {
      doc.setFillColor(255, 107, 0);
      doc.rect(46, 44, 7, 26, 'F');
      doc.rect(64, 44, 7, 26, 'F');
      doc.triangle(46, 44, 53, 44, 71, 70, 'F');
      doc.setTextColor(17, 24, 39);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('NNADIX', 80, 56);
      doc.setTextColor(255, 107, 0);
      doc.setFontSize(10);
      doc.text('TOOLS', 80, 69);
    }
  } else {
    // Top-left NNADIX geometric N mark + wordmark
    doc.setFillColor(255, 107, 0);
    doc.rect(46, 44, 7, 26, 'F');
    doc.rect(64, 44, 7, 26, 'F');
    doc.triangle(46, 44, 53, 44, 71, 70, 'F');

    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('NNADIX', 80, 56);
    doc.setTextColor(255, 107, 0);
    doc.setFontSize(10);
    doc.text('TOOLS', 80, 69);
  }

  doc.setTextColor(75, 85, 99);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(settings.tagline || 'Quality Tools. Reliable Results.', 46, 86);

  // Top-right SALES INVOICE
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SALES INVOICE', pageW - 46, 62, { align: 'right' });

  y = 120;

  // Business Info (Left) & Invoice Meta (Right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text((settings.businessName || 'NNADIX TOOLS').toUpperCase(), 46, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  if (settings.address) doc.text(settings.address, 46, y + 15, { maxWidth: 230 });
  if (settings.phone) doc.text(`Phone: ${settings.phone}`, 46, y + 40);
  if (settings.email) doc.text(`Email: ${settings.email}`, 46, y + 54);

  doc.setTextColor(17, 24, 39);
  doc.text(`Invoice No: ${sale.invoiceNumber}`, pageW - 46, y, { align: 'right' });
  doc.text(`Date: ${formatPaperDate(sale.createdAt)}`, pageW - 46, y + 15, {
    align: 'right',
  });
  doc.text(`Customer: ${sale.customerName}`, pageW - 46, y + 30, {
    align: 'right',
  });
  if (sale.customerPhone) {
    doc.text(sale.customerPhone, pageW - 46, y + 45, { align: 'right' });
  }

  y = 205;

  // Table header with top & bottom dark border
  doc.setDrawColor(31, 41, 55);
  doc.setLineWidth(1.2);
  doc.line(46, y, pageW - 46, y);
  doc.line(46, y + 24, pageW - 46, y + 24);

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Item', 50, y + 16);
  doc.text('Qty', 315, y + 16, { align: 'center' });
  doc.text('Unit Price', 425, y + 16, { align: 'right' });
  doc.text('Total', pageW - 50, y + 16, { align: 'right' });

  y += 42;
  doc.setFont('helvetica', 'normal');
  doc.setLineWidth(0.5);
  doc.setDrawColor(209, 213, 219);

  for (const item of items) {
    if (y > 680) {
      doc.addPage();
      y = 54;
    }
    doc.setTextColor(17, 24, 39);
    doc.text(item.productName, 50, y);
    doc.text(String(item.quantity), 315, y, { align: 'center' });
    doc.text(formatPdfNaira(item.unitSellingPrice), 425, y, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatPdfNaira(item.lineTotal), pageW - 50, y, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.line(46, y + 10, pageW - 46, y + 10);
    y += 28;
  }

  // Totals
  y += 12;
  const balance = Math.max(0, sale.totalAmount - sale.amountPaid);

  doc.setFontSize(10);
  doc.setTextColor(75, 85, 99);
  doc.text('Subtotal', 385, y);
  doc.setTextColor(17, 24, 39);
  doc.text(formatPdfNaira(sale.totalAmount), pageW - 50, y, { align: 'right' });

  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('Total', 385, y);
  doc.text(formatPdfNaira(sale.totalAmount), pageW - 50, y, { align: 'right' });

  if (balance > 0) {
    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(21, 128, 61);
    doc.text('Amount Paid', 385, y);
    doc.text(formatPdfNaira(sale.amountPaid), pageW - 50, y, { align: 'right' });

    y += 16;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(185, 28, 28);
    doc.text('Balance Due', 385, y);
    doc.text(formatPdfNaira(balance), pageW - 50, y, { align: 'right' });
  }

  // Stamp (Green for Full Payment, Orange for Partial/Unpaid) + Authorized Signature
  const stampY = Math.max(y + 70, 560);
  doc.setFont('times', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text('Thank you for your patronage.', 46, stampY + 12);

  const isPaid = sale.paymentStatus === 'PAID';
  const customStamp = isPaid
    ? settings.paidStampDataUrl?.trim()
    : settings.partialStampDataUrl?.trim();

  let drewPdfStamp = false;
  if (customStamp) {
    try {
      const props = doc.getImageProperties(customStamp);
      const ratio = props.width && props.height ? props.width / props.height : 1;
      const maxBox = 68;
      const drawW = ratio >= 1 ? maxBox : maxBox * ratio;
      const drawH = ratio >= 1 ? maxBox / ratio : maxBox;
      doc.addImage(
        customStamp,
        'PNG',
        pageW - 115 - drawW / 2,
        stampY - 12 - drawH / 2,
        drawW,
        drawH,
      );
      drewPdfStamp = true;
    } catch {
      drewPdfStamp = false;
    }
  }

  if (!drewPdfStamp) {
    const [r, g, b] = isPaid ? [21, 128, 61] : [217, 107, 39];
    doc.setDrawColor(r, g, b);
    doc.setLineWidth(1.5);
    doc.circle(pageW - 115, stampY - 12, 34, 'S');
    doc.setLineWidth(0.7);
    doc.circle(pageW - 115, stampY - 12, 29, 'S');
    doc.setTextColor(r, g, b);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(
      (settings.businessName || 'NNADIX TOOLS').slice(0, 18),
      pageW - 115,
      stampY - 25,
      { align: 'center' },
    );
    doc.text(formatPaperDate(sale.createdAt).toUpperCase(), pageW - 115, stampY - 10, {
      align: 'center',
    });
    doc.text(
      isPaid ? 'PAID' : sale.paymentStatus === 'PARTIALLY_PAID' ? 'PART PAID' : 'ISSUED',
      pageW - 115,
      stampY + 5,
      { align: 'center' },
    );
  }

  const sigDataUrl = settings.signatureDataUrl?.trim();
  if (sigDataUrl) {
    try {
      const props = doc.getImageProperties(sigDataUrl);
      const ratio = props.width && props.height ? props.width / props.height : 3;
      const maxH = 26;
      const maxW = 110;
      let drawW = maxH * ratio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = maxW / ratio;
      }
      doc.addImage(
        sigDataUrl,
        'PNG',
        pageW - 115 - drawW / 2,
        stampY + 24 - drawH,
        drawW,
        drawH,
      );
    } catch {
      // Ignore invalid signature image in PDF
    }
  }

  doc.setDrawColor(55, 65, 81);
  doc.setLineWidth(0.9);
  doc.line(pageW - 175, stampY + 26, pageW - 55, stampY + 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(31, 41, 55);
  doc.text('Authorized Signature', pageW - 115, stampY + 39, { align: 'center' });

  if (payments.length > 1) {
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `Installments recorded: ${payments.length} (Latest: ${formatFullDate(
        payments[payments.length - 1].createdAt,
      )})`,
      46,
      stampY + 39,
    );
  }

  const cleanFooter = (settings.invoiceFooter || '')
    .replace(/Goods sold in good condition are not returnable\.?/gi, '')
    .trim();

  if (cleanFooter) {
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text(cleanFooter, pageW / 2, pageH - 42, {
      align: 'center',
      maxWidth: pageW - 92,
    });
  }

  return doc;
}

export function downloadInvoicePdf(
  sale: Sale,
  items: SaleItem[],
  payments: Payment[],
  settings: BusinessSettings,
): void {
  const doc = buildInvoicePdfDoc(sale, items, payments, settings);
  doc.save(`${sale.invoiceNumber}.pdf`);
}

export async function downloadInvoiceImage(
  sale: Sale,
  items: SaleItem[],
  settings: BusinessSettings,
): Promise<void> {
  const width = 760;
  const rowsCount = Math.max(4, items.length);
  const height = 500 + rowsCount * 40;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm ivory paper background
  ctx.fillStyle = '#F5F3EE';
  ctx.fillRect(0, 0, width, height);

  const hasCustomLogo = Boolean(
    settings.invoiceLogoDataUrl && settings.invoiceLogoDataUrl.trim().length > 0,
  );
  const showWordmark = settings.invoiceLogoShowWordmark ?? false;
  const bizTitle = (settings.businessName || 'NNADIX TOOLS').trim();

  let drewCustomLogo = false;
  if (hasCustomLogo && settings.invoiceLogoDataUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Logo decode failed'));
        el.src = settings.invoiceLogoDataUrl!;
      });
      const ratio = img.width && img.height ? img.width / img.height : 1;
      const maxH = 44;
      const maxW = showWordmark ? 76 : 220;
      let drawW = maxH * ratio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = maxW / ratio;
      }
      const drawY = 40 + (44 - drawH) / 2;
      ctx.drawImage(img, 48, drawY, drawW, drawH);

      if (showWordmark) {
        const textX = 48 + drawW + 14;
        if (bizTitle.toUpperCase() === 'NNADIX TOOLS') {
          ctx.fillStyle = '#111827';
          ctx.font = 'bold 22px sans-serif';
          ctx.fillText('NNADIX', textX, 62);
          ctx.fillStyle = '#FF6B00';
          ctx.font = 'bold 13px sans-serif';
          ctx.fillText('TOOLS', textX, 79);
        } else {
          ctx.fillStyle = '#111827';
          ctx.font = 'bold 20px sans-serif';
          ctx.fillText(bizTitle.toUpperCase(), textX, 68);
        }
      }
      drewCustomLogo = true;
    } catch {
      drewCustomLogo = false;
    }
  }

  if (!drewCustomLogo) {
    // NNADIX logo mark
    ctx.fillStyle = '#FF6B00';
    ctx.fillRect(48, 44, 10, 36);
    ctx.fillRect(72, 44, 10, 36);
    ctx.beginPath();
    ctx.moveTo(48, 44);
    ctx.lineTo(58, 44);
    ctx.lineTo(82, 80);
    ctx.lineTo(72, 80);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('NNADIX', 94, 62);
    ctx.fillStyle = '#FF6B00';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('TOOLS', 94, 79);
  }

  ctx.fillStyle = '#374151';
  ctx.font = '13px sans-serif';
  ctx.fillText(settings.tagline || 'Quality Tools. Reliable Results.', 48, 102);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SALES INVOICE', width - 48, 68);
  ctx.textAlign = 'left';

  // Business + Meta
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText((settings.businessName || 'NNADIX TOOLS').toUpperCase(), 48, 146);
  ctx.fillStyle = '#374151';
  ctx.font = '13px sans-serif';
  if (settings.address) ctx.fillText(settings.address, 48, 166);
  if (settings.phone) ctx.fillText(`Phone: ${settings.phone}`, 48, 186);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#111827';
  ctx.fillText(`Invoice No: ${sale.invoiceNumber}`, width - 48, 146);
  ctx.fillText(`Date: ${formatPaperDate(sale.createdAt)}`, width - 48, 166);
  ctx.fillText(`Customer: ${sale.customerName}`, width - 48, 186);
  ctx.textAlign = 'left';

  // Table Header
  let y = 228;
  ctx.strokeStyle = '#1F2937';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, y);
  ctx.lineTo(width - 48, y);
  ctx.moveTo(48, y + 34);
  ctx.lineTo(width - 48, y + 34);
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Item', 54, y + 22);
  ctx.textAlign = 'center';
  ctx.fillText('Qty', 410, y + 22);
  ctx.textAlign = 'right';
  ctx.fillText('Unit Price', 560, y + 22);
  ctx.fillText('Total', width - 54, y + 22);
  ctx.textAlign = 'left';

  y += 60;
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#D1D5DB';

  for (let i = 0; i < rowsCount; i++) {
    const item = items[i];
    if (item) {
      ctx.fillStyle = '#111827';
      ctx.font = '14px sans-serif';
      ctx.fillText(item.productName, 54, y);
      ctx.textAlign = 'center';
      ctx.fillText(String(item.quantity), 410, y);
      ctx.textAlign = 'right';
      ctx.fillText(formatPdfNaira(item.unitSellingPrice), 560, y);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(formatPdfNaira(item.lineTotal), width - 54, y);
      ctx.textAlign = 'left';
    }
    ctx.beginPath();
    ctx.moveTo(48, y + 14);
    ctx.lineTo(width - 48, y + 14);
    ctx.stroke();
    y += 40;
  }

  y += 14;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4B5563';
  ctx.font = '14px sans-serif';
  ctx.fillText('Subtotal', width - 190, y);
  ctx.fillStyle = '#111827';
  ctx.fillText(formatPdfNaira(sale.totalAmount), width - 54, y);

  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Total', width - 190, y + 26);
  ctx.fillText(formatPdfNaira(sale.totalAmount), width - 54, y + 26);

  const balance = Math.max(0, sale.totalAmount - sale.amountPaid);
  if (balance > 0) {
    ctx.fillStyle = '#15803D';
    ctx.font = '13px sans-serif';
    ctx.fillText('Amount Paid', width - 190, y + 50);
    ctx.fillText(formatPdfNaira(sale.amountPaid), width - 54, y + 50);
    ctx.fillStyle = '#B91C1C';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Balance Due', width - 190, y + 72);
    ctx.fillText(formatPdfNaira(balance), width - 54, y + 72);
  }
  ctx.textAlign = 'left';

  // Stamp (Green for Paid, Orange for Partial/Unpaid) + Signature
  const bottomY = height - 86;
  ctx.fillStyle = '#1F2937';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('Thank you for your patronage.', 48, bottomY);

  const isPaid = sale.paymentStatus === 'PAID';
  const customStamp = isPaid
    ? settings.paidStampDataUrl?.trim()
    : settings.partialStampDataUrl?.trim();

  let drewPngStamp = false;
  if (customStamp) {
    try {
      const stampImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Stamp decode failed'));
        el.src = customStamp;
      });
      const ratio = stampImg.width && stampImg.height ? stampImg.width / stampImg.height : 1;
      const maxBox = 84;
      const drawW = ratio >= 1 ? maxBox : maxBox * ratio;
      const drawH = ratio >= 1 ? maxBox / ratio : maxBox;
      ctx.drawImage(
        stampImg,
        width - 130 - drawW / 2,
        bottomY - 30 - drawH / 2,
        drawW,
        drawH,
      );
      drewPngStamp = true;
    } catch {
      drewPngStamp = false;
    }
  }

  if (!drewPngStamp) {
    const stampHex = isPaid ? '#15803D' : '#D96B27';
    ctx.strokeStyle = stampHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width - 130, bottomY - 30, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = stampHex;
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      (settings.businessName || 'NNADIX TOOLS').slice(0, 18),
      width - 130,
      bottomY - 42,
    );
    ctx.fillText(formatPaperDate(sale.createdAt).toUpperCase(), width - 130, bottomY - 26);
    ctx.fillText(
      isPaid ? 'PAID' : sale.paymentStatus === 'PARTIALLY_PAID' ? 'PART PAID' : 'ISSUED',
      width - 130,
      bottomY - 10,
    );
  }

  const sigDataUrl = settings.signatureDataUrl?.trim();
  if (sigDataUrl) {
    try {
      const sigImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Signature decode failed'));
        el.src = sigDataUrl;
      });
      const ratio = sigImg.width && sigImg.height ? sigImg.width / sigImg.height : 3;
      const maxH = 34;
      const maxW = 148;
      let drawW = maxH * ratio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = maxW / ratio;
      }
      ctx.drawImage(
        sigImg,
        width - 130 - drawW / 2,
        bottomY + 11 - drawH,
        drawW,
        drawH,
      );
    } catch {
      // Ignore invalid signature image
    }
  }

  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width - 210, bottomY + 14);
  ctx.lineTo(width - 50, bottomY + 14);
  ctx.stroke();
  ctx.fillStyle = '#1F2937';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Authorized Signature', width - 130, bottomY + 32);

  const link = document.createElement('a');
  link.download = `${sale.invoiceNumber}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function shareInvoiceWhatsApp(
  sale: Sale,
  items: SaleItem[],
  payments: Payment[],
  settings: BusinessSettings,
): Promise<'native-file' | 'whatsapp-text'> {
  const balance = Math.max(0, sale.totalAmount - sale.amountPaid);
  const linesText = items
    .map(
      (i) =>
        `• ${i.productName} x${i.quantity} = ${formatPdfNaira(i.lineTotal)}`,
    )
    .join('\n');

  const message = [
    `*${settings.businessName} — Invoice ${sale.invoiceNumber}*`,
    `Customer: ${sale.customerName}`,
    `Date: ${formatFullDate(sale.createdAt)}`,
    '',
    linesText,
    '',
    `Total: ${formatPdfNaira(sale.totalAmount)}`,
    `Paid: ${formatPdfNaira(sale.amountPaid)}`,
    `Balance Due: ${formatPdfNaira(balance)}`,
    `Status: ${sale.paymentStatus.replace('_', ' ')}`,
  ].join('\n');

  try {
    const doc = buildInvoicePdfDoc(sale, items, payments, settings);
    const pdfBlob = doc.output('blob');
    const file = new File([pdfBlob], `${sale.invoiceNumber}.pdf`, {
      type: 'application/pdf',
    });
    if (
      typeof navigator !== 'undefined' &&
      'canShare' in navigator &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: `${settings.businessName} ${sale.invoiceNumber}`,
        text: message,
        files: [file],
      });
      return 'native-file';
    }
  } catch {
    // Fall through to WhatsApp prepared link
  }

  const digits = sale.customerPhone.replace(/\D/g, '');
  const baseUrl = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(baseUrl, '_blank', 'noopener,noreferrer');
  return 'whatsapp-text';
}

export function exportCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
): void {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n',
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportReportPdf(
  title: string,
  subtitle: string,
  kpis: Array<{ label: string; value: string }>,
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string,
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 44;

  doc.setFillColor(11, 13, 16);
  doc.rect(0, 0, pageW, 74, 'F');
  doc.setFillColor(255, 107, 0);
  doc.rect(0, 74, pageW, 3, 'F');

  doc.setTextColor(255, 107, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`NNADIX TOOLS — ${title}`, 40, 36);
  doc.setTextColor(200, 204, 212);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(subtitle, 40, 56);

  y = 104;
  const colW = (pageW - 80) / Math.max(1, kpis.length);
  kpis.forEach((k, idx) => {
    const x = 40 + idx * colW;
    doc.setFillColor(244, 246, 249);
    doc.roundedRect(x, y, colW - 8, 46, 4, 4, 'F');
    doc.setTextColor(100, 108, 120);
    doc.setFontSize(8);
    doc.text(k.label, x + 10, y + 17);
    doc.setTextColor(20, 24, 30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(k.value, x + 10, y + 35);
    doc.setFont('helvetica', 'normal');
  });

  y += 70;
  const cellW = (pageW - 80) / Math.max(1, headers.length);
  doc.setFillColor(235, 238, 243);
  doc.rect(40, y, pageW - 80, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 35, 42);
  headers.forEach((h, i) => {
    doc.text(h, 46 + i * cellW, y + 14);
  });

  y += 28;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (const row of rows) {
    if (y > 780) {
      doc.addPage();
      y = 48;
    }
    row.forEach((cell, i) => {
      doc.text(String(cell).slice(0, 26), 46 + i * cellW, y);
    });
    doc.setDrawColor(235, 237, 240);
    doc.line(40, y + 7, pageW - 40, y + 7);
    y += 20;
  }

  doc.save(filename);
}
