import { formatYen } from '../format';
import type { InvoiceEntry, Progress } from '../types';
import { Spinner } from './Spinner';
import { StatusBadge } from './StatusBadge';

interface Props {
  entries: InvoiceEntry[];
  reading: Progress | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function InvoiceTable({
  entries,
  reading,
  selectedId,
  onSelect,
}: Props) {
  return (
    <div className="card">
      <h2 className="list-title">
        Invoices <span className="count">{entries.length}</span>
      </h2>

      {entries.length === 0 && !reading ? (
        <p className="muted">Nothing here yet.</p>
      ) : (
        <ul className="invoice-list">
          {reading && (
            <li>
              <div className="reading-row" aria-live="polite">
                <Spinner />
                <div className="reading-text">
                  <span className="row-name">{reading.name}</span>
                  <span className="muted">
                    Reading {reading.current} of {reading.total}
                  </span>
                </div>
              </div>
            </li>
          )}
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className={`row row-${entry.status}${entry.id === selectedId ? ' row-selected' : ''}`}
                onClick={() => onSelect(entry.id)}
              >
                <span className="row-top">
                  <span className="row-name">{entry.file.name}</span>
                  <StatusBadge status={entry.status} />
                </span>
                <span className="row-meta">
                  <span>{entry.supplier?.name ?? 'Supplier not read'}</span>
                  <span>
                    {entry.draft?.invoiceNumber ?? '-'} -{' '}
                    {formatYen(entry.draft?.totalAmount ?? null)}
                  </span>
                </span>
                {entry.issues.length > 0 && (
                  <span className="row-meta">
                    <span className="row-issues">
                      {entry.issues.length} to check
                    </span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
