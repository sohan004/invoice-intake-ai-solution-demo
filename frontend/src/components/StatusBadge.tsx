import { STATUS_LABEL } from '../format';
import type { InvoiceStatus } from '../types';

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>
  );
}
