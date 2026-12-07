import { useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { api, ApiError } from '../api';
import { readFile } from '../entries';
import type {
  Activity,
  InvoiceDraft,
  InvoiceEntry,
  InvoiceStatus,
} from '../types';
import { DraftEditor } from './DraftEditor';
import { FilePreview } from './FilePreview';
import { IssueList } from './IssueList';
import { Spinner } from './Spinner';
import { StatusBadge } from './StatusBadge';

const REJECTABLE: InvoiceStatus[] = ['needs_review', 'duplicate', 'failed'];

interface Props {
  entry: InvoiceEntry;
  onChange: (entry: InvoiceEntry) => void;
}

export function ReviewPanel({ entry, onChange }: Props) {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);

  const reference = useQuery({
    queryKey: ['reference'],
    queryFn: api.reference,
    staleTime: 5 * 60_000,
  });

  const busy = activity !== null;

  async function run(kind: Activity, action: () => Promise<void>) {
    setActivity(kind);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : 'The request did not finish',
      );
    } finally {
      setActivity(null);
    }
  }

  const update = (changes: Partial<InvoiceEntry>) =>
    onChange({ ...entry, ...changes, version: entry.version + 1 });

  function recheck(draft: InvoiceDraft) {
    const signals = entry.signals;
    if (!signals) {
      return Promise.resolve();
    }
    return run('checking', async () => {
      const result = await api.checkInvoice(draft, signals);
      update({ draft: result.draft, issues: result.issues });
    });
  }

  function register(draft: InvoiceDraft) {
    const signals = entry.signals;
    if (!signals) {
      return Promise.resolve();
    }
    return run('registering', async () => {
      try {
        const result = await api.registerInvoice(draft, signals);
        update({
          status: result.status,
          draft: result.draft,
          issues: result.issues,
          accountingId: result.accountingId,
        });
      } catch (error) {
        if (error instanceof ApiError && error.issues.length > 0) {
          update({ draft, issues: error.issues });
        }
        throw error;
      }
    });
  }

  function tryAgain() {
    return run('reading', async () => {
      onChange(await readFile(entry.file, entry));
    });
  }

  function handleReject(event: FormEvent) {
    event.preventDefault();
    update({ status: 'rejected' });
    setRejecting(false);
  }

  const editable = entry.status === 'needs_review';
  const current = entry.draft;

  return (
    <div className="review">
      <div className="review-head">
        <div>
          <h2>{entry.file.name}</h2>
          <div className="review-sub">
            <StatusBadge status={entry.status} />
            {entry.accountingId && (
              <span className="muted">Accounting ID {entry.accountingId}</span>
            )}
          </div>
        </div>
        <div className="head-actions">
          {entry.status === 'failed' && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void tryAgain()}
            >
              {activity === 'reading' ? (
                <>
                  <Spinner /> Reading...
                </>
              ) : (
                'Try again'
              )}
            </button>
          )}
          {REJECTABLE.includes(entry.status) && !rejecting && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setRejecting(true)}
            >
              Reject
            </button>
          )}
        </div>
      </div>

      {rejecting && (
        <form className="reject" onSubmit={handleReject}>
          <span className="muted">Mark this invoice as rejected?</span>
          <button type="submit" className="btn btn-danger">
            Confirm reject
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => setRejecting(false)}
          >
            Cancel
          </button>
        </form>
      )}

      {problem && <p className="banner banner-error">{problem}</p>}
      {entry.status === 'failed' && entry.error && (
        <p className="banner banner-error">{entry.error}</p>
      )}

      <IssueList issues={entry.issues} />

      <div className="review-body">
        <FilePreview entry={entry} />
        {current ? (
          <DraftEditor
            key={entry.version}
            entry={entry}
            draft={current}
            reference={reference.data}
            editable={editable}
            activity={activity}
            onSave={(draft) => void recheck(draft)}
            onApprove={(draft) => void register(draft ?? current)}
          />
        ) : (
          <p className="muted">There is no extracted data.</p>
        )}
      </div>

      {entry.usage && (
        <p className="muted">
          Read by {entry.usage.model}:{' '}
          {entry.usage.inputTokens.toLocaleString('en-AU')} input and{' '}
          {entry.usage.outputTokens.toLocaleString('en-AU')} output tokens.
        </p>
      )}
    </div>
  );
}
