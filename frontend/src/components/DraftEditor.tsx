import { useState } from 'react';
import {
  type EditableDraft,
  type EditableLine,
  emptyLine,
  fromEditable,
  toEditable,
} from '../draft-form';
import type { Activity, InvoiceDraft, InvoiceEntry, Reference } from '../types';
import { Spinner } from './Spinner';

interface Props {
  entry: InvoiceEntry;
  draft: InvoiceDraft;
  reference: Reference | undefined;
  editable: boolean;
  activity: Activity | null;
  onSave: (draft: InvoiceDraft) => void;
  onApprove: (draft: InvoiceDraft | null) => void;
}

export function DraftEditor({
  entry,
  draft,
  reference,
  editable,
  activity,
  onSave,
  onApprove,
}: Props) {
  const busy = activity !== null;
  const initial = toEditable(draft);
  const [form, setForm] = useState<EditableDraft>(initial);
  const [formError, setFormError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const flag = (field: string) => {
    const matching = entry.issues.filter((issue) => issue.field === field);
    if (matching.some((issue) => issue.severity === 'error')) {
      return ' field-error';
    }
    return matching.length > 0 ? ' field-warning' : '';
  };

  const setField = <K extends keyof EditableDraft>(
    key: K,
    value: EditableDraft[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  const setLine = (index: number, patch: Partial<EditableLine>) =>
    setForm((current) => ({
      ...current,
      lines: current.lines.map((line, position) =>
        position === index ? { ...line, ...patch } : line,
      ),
    }));

  const removeLine = (index: number) =>
    setForm((current) => ({
      ...current,
      lines: current.lines.filter((_, position) => position !== index),
    }));

  function submit(action: 'save' | 'approve') {
    const parsed = fromEditable(form);
    if ('error' in parsed) {
      setFormError(parsed.error);
      return;
    }
    setFormError(null);
    if (action === 'save') {
      onSave(parsed.value);
    } else {
      onApprove(dirty ? parsed.value : null);
    }
  }

  return (
    <form className="form" onSubmit={(event) => event.preventDefault()}>
      <fieldset disabled={!editable || busy}>
        <div className="grid">
          <label className="field span-2">
            <span>Supplier</span>
            <select
              className={flag('partnerCode')}
              value={form.partnerCode}
              onChange={(event) => setField('partnerCode', event.target.value)}
            >
              <option value="">Select a supplier</option>
              {reference?.partners.map((partner) => (
                <option key={partner.partner_code} value={partner.partner_code}>
                  {partner.partner_code} - {partner.name}
                </option>
              ))}
            </select>
            {entry.supplier && (
              <small>
                Printed on the invoice: {entry.supplier.name ?? 'not readable'}
                {entry.supplier.registrationNo
                  ? ` (${entry.supplier.registrationNo})`
                  : ''}
              </small>
            )}
          </label>
          <label className="field">
            <span>Invoice number</span>
            <input
              className={flag('invoiceNumber')}
              value={form.invoiceNumber}
              onChange={(event) =>
                setField('invoiceNumber', event.target.value)
              }
            />
          </label>
          <label className="field">
            <span>Issue date</span>
            <input
              type="date"
              className={flag('issueDate')}
              value={form.issueDate}
              onChange={(event) => setField('issueDate', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Due date</span>
            <input
              type="date"
              className={flag('dueDate')}
              value={form.dueDate}
              onChange={(event) => setField('dueDate', event.target.value)}
            />
          </label>
        </div>

        <div className="lines-wrap">
          <table className="lines">
            <thead>
              <tr>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit</th>
                <th>Unit price</th>
                <th>Amount</th>
                <th>Tax</th>
                <th aria-label="Remove" />
              </tr>
            </thead>
            <tbody>
              {form.lines.map((line, index) => (
                <tr key={index}>
                  <td>
                    <input
                      className={flag(`lines.${index}.description`)}
                      value={line.description}
                      onChange={(event) =>
                        setLine(index, { description: event.target.value })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className={`num${flag(`lines.${index}.quantity`)}`}
                      inputMode="numeric"
                      value={line.quantity}
                      onChange={(event) =>
                        setLine(index, { quantity: event.target.value })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className={`unit${flag(`lines.${index}.unit`)}`}
                      value={line.unit}
                      onChange={(event) =>
                        setLine(index, { unit: event.target.value })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className={`num${flag(`lines.${index}.unitPrice`)}`}
                      inputMode="numeric"
                      value={line.unitPrice}
                      onChange={(event) =>
                        setLine(index, { unitPrice: event.target.value })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className={`num${flag(`lines.${index}.amount`)}`}
                      inputMode="numeric"
                      value={line.amount}
                      onChange={(event) =>
                        setLine(index, { amount: event.target.value })
                      }
                    />
                  </td>
                  <td>
                    <select
                      className={flag(`lines.${index}.taxCode`)}
                      value={line.taxCode}
                      onChange={(event) =>
                        setLine(index, { taxCode: event.target.value })
                      }
                    >
                      <option value="">-</option>
                      {reference?.taxCodes.map((code) => (
                        <option key={code.tax_code} value={code.tax_code}>
                          {code.tax_code} ({Math.round(code.rate * 100)}%)
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Remove line ${index + 1}`}
                      onClick={() => removeLine(index)}
                    >
                      x
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() =>
              setForm((current) => ({
                ...current,
                lines: [...current.lines, emptyLine()],
              }))
            }
          >
            Add line
          </button>
        </div>

        <div className="grid totals">
          <label className="field">
            <span>Subtotal</span>
            <input
              className={`num${flag('subtotal')}`}
              inputMode="numeric"
              value={form.subtotal}
              onChange={(event) => setField('subtotal', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Tax</span>
            <input
              className={`num${flag('taxAmount')}`}
              inputMode="numeric"
              value={form.taxAmount}
              onChange={(event) => setField('taxAmount', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Total</span>
            <input
              className={`num${flag('totalAmount')}`}
              inputMode="numeric"
              value={form.totalAmount}
              onChange={(event) => setField('totalAmount', event.target.value)}
            />
          </label>
        </div>
      </fieldset>

      {formError && <p className="banner banner-error">{formError}</p>}

      {editable && (
        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={busy || !dirty}
            onClick={() => submit('save')}
          >
            {activity === 'checking' ? (
              <>
                <Spinner /> Checking...
              </>
            ) : (
              'Save and recheck'
            )}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => submit('approve')}
          >
            {activity === 'registering' ? (
              <>
                <Spinner /> Registering...
              </>
            ) : (
              'Approve and register'
            )}
          </button>
          {dirty && <span className="muted">Unsaved changes</span>}
        </div>
      )}
    </form>
  );
}
