import type { InvoiceEntry } from '../types';

export function FilePreview({ entry }: { entry: InvoiceEntry }) {
  const isPdf =
    entry.file.type === 'application/pdf' || /\.pdf$/i.test(entry.file.name);
  return (
    <div className="preview">
      <div className="preview-bar">
        <span className="preview-name">{entry.file.name}</span>
        <a href={entry.previewUrl} target="_blank" rel="noreferrer">
          Open in new tab
        </a>
      </div>
      {isPdf ? (
        <iframe
          src={entry.previewUrl}
          title={`Preview of ${entry.file.name}`}
        />
      ) : (
        <img src={entry.previewUrl} alt={`Scan of ${entry.file.name}`} />
      )}
    </div>
  );
}
