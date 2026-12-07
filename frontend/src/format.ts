import type { InvoiceStatus } from './types';

const yen = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'JPY',
  maximumFractionDigits: 0,
});

export const formatYen = (value: number | null) =>
  value === null ? '-' : yen.format(value);

export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  registered: 'Registered',
  needs_review: 'Needs review',
  duplicate: 'Duplicate',
  failed: 'Failed',
  rejected: 'Rejected',
};
