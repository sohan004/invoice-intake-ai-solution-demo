export function normaliseText(value: string): string {
  return value.normalize('NFKC').replace(/\s+/g, ' ').trim();
}

export function normaliseInvoiceNumber(value: string): string {
  return normaliseText(value).replace(/[‐-―−ー]/g, '-');
}

export function invoiceKey(partnerCode: string, invoiceNumber: string): string {
  const number = normaliseInvoiceNumber(invoiceNumber)
    .replace(/\s/g, '')
    .toUpperCase();
  return `${partnerCode}|${number}`;
}
