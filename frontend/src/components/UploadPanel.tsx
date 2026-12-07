import { type DragEvent, type KeyboardEvent, useRef, useState } from 'react';
import { readFile } from '../entries';
import type { InvoiceEntry, Progress } from '../types';
import { UploadIcon } from './Icons';
import { Spinner } from './Spinner';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

interface Props {
  progress: Progress | null;
  onProgress: (progress: Progress | null) => void;
  onEntry: (entry: InvoiceEntry, first: boolean) => void;
}

export function UploadPanel({ progress, onProgress, onEntry }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);

  async function submit(selection: FileList | null) {
    if (!selection || selection.length === 0 || progress) {
      return;
    }
    const files = Array.from(selection);
    const problems: string[] = [];
    let first = true;

    for (const [index, file] of files.entries()) {
      if (file.type && !ACCEPTED_TYPES.includes(file.type)) {
        problems.push(
          `${file.name}: only PDF, JPEG and PNG files are accepted`,
        );
        continue;
      }
      if (file.size > MAX_BYTES) {
        problems.push(
          `${file.name}: the file is larger than ${MAX_BYTES / 1024 / 1024} MB`,
        );
        continue;
      }

      onProgress({ current: index + 1, total: files.length, name: file.name });
      onEntry(await readFile(file), first);
      first = false;
    }

    onProgress(null);
    setNotes(problems);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void submit(event.dataTransfer.files);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      inputRef.current?.click();
    }
  }

  const busy = progress !== null;

  return (
    <div className="card">
      <div
        className={`dropzone${dragging ? ' dropzone-active' : ''}${busy ? ' dropzone-busy' : ''}`}
        role="button"
        tabIndex={busy ? -1 : 0}
        aria-busy={busy}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={onKeyDown}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {progress ? (
          <>
            <Spinner large />
            <strong>
              Reading {progress.current} of {progress.total}
            </strong>
            <span className="dropzone-file">{progress.name}</span>
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.current - 1}
            >
              <div
                className="progress-fill"
                style={{
                  width: `${((progress.current - 0.5) / progress.total) * 100}%`,
                }}
              />
            </div>
          </>
        ) : (
          <>
            <span className="dropzone-icon">
              <UploadIcon />
            </span>
            <strong>Drop invoices here or click to choose</strong>
            <span>
              PDF, JPEG or PNG, 10 MB each. Files are read one at a time.
            </span>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          onChange={(event) => {
            void submit(event.target.files);
            event.target.value = '';
          }}
        />
      </div>
      {notes.length > 0 && (
        <ul className="notes">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
