import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from './api';
import { DocumentIcon } from './components/Icons';
import { InvoiceTable } from './components/InvoiceTable';
import { ReviewPanel } from './components/ReviewPanel';
import { UploadPanel } from './components/UploadPanel';
import type { InvoiceEntry, Progress } from './types';

export default function App() {
  const [entries, setEntries] = useState<InvoiceEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  const health = useQuery({
    queryKey: ['health'],
    queryFn: api.health,
    refetchInterval: 15_000,
  });

  const selected = entries.find((entry) => entry.id === selectedId);

  function addEntry(entry: InvoiceEntry, first: boolean) {
    setEntries((current) => [entry, ...current]);
    if (first) {
      setSelectedId(entry.id);
    }
  }

  function updateEntry(entry: InvoiceEntry) {
    setEntries((current) =>
      current.map((item) => (item.id === entry.id ? entry : item)),
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark">
            <DocumentIcon />
          </span>
          <h1>Invoice intake</h1>
        </div>
        <div className="health">
          <span
            className={`pill ${health.data?.accountingApi === 'up' ? 'pill-ok' : 'pill-bad'}`}
          >
            Accounting API{' '}
            {health.data?.accountingApi === 'up' ? 'connected' : 'unreachable'}
          </span>
          <span
            className={`pill ${health.data?.llm === 'configured' ? 'pill-ok' : 'pill-bad'}`}
          >
            {health.data?.llm === 'configured'
              ? 'Model ready'
              : 'Model API key missing'}
          </span>
        </div>
      </header>

      <main className="layout">
        <section className="sidebar">
          <UploadPanel
            progress={progress}
            onProgress={setProgress}
            onEntry={addEntry}
          />
          <InvoiceTable
            entries={entries}
            reading={progress}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </section>

        <section className="detail">
          {selected ? (
            <ReviewPanel
              key={selected.id}
              entry={selected}
              onChange={updateEntry}
            />
          ) : (
            <div className="empty">
              <span className="empty-icon">
                <DocumentIcon />
              </span>
              <p>
                Upload invoices or pick one from the list to see what was read
                from it.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
