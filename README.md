# Invoice intake

A small web app that reads supplier invoices (PDF or scanned images), checks what it read, and registers the clean ones in the accounting system. Anything doubtful goes to a person.

Staff upload one or many invoices, and the files are read one at a time. A vision model reads each file into structured data, plain code verifies the numbers, the supplier and the dates, and the invoice is then either registered automatically or held for review with the reasons listed. The app stores nothing: the board and the original files live in the browser page.

## Requirements

- Node.js 22.12 or newer
- Python 3.9 or newer (only for the mock accounting API in `mock-api/`)
- A Gemini API key from Google AI Studio

## Quick start

```bash
npm install
cp .env.example .env
```

Edit `.env`:

- `ACCOUNTING_API_KEY`: the key for the accounting API. The mock API prints it when it starts and it is also in the assignment brief.
- `GEMINI_API_KEY`: your own key, used to read the invoices.

Then start everything with one command:

```bash
npm start
```

This builds the frontend and backend, starts the mock accounting API on port 8080 and serves the app on <http://localhost:3100>.

`npm run dev` starts the same pieces with hot reload. The frontend is then on <http://localhost:5173>.

## Configuration

All settings are environment variables, read from `.env` in the repository root.

| Variable             | Default                 | Purpose                                            |
| -------------------- | ----------------------- | -------------------------------------------------- |
| `ACCOUNTING_API_KEY` | required                | Sent as `X-API-Key` to the accounting API          |
| `GEMINI_API_KEY`     | none                    | Needed to read invoices; the app starts without it |
| `LLM_MODEL`          | `gemini-3.5-flash-lite` | Model used for reading                             |
| `LLM_THINKING_LEVEL` | model default           | `minimal`, `low`, `medium` or `high`               |
| `ACCOUNTING_API_URL` | `http://localhost:8080` | Accounting API base URL                            |
| `PORT`               | `3100`                  | Port for the app                                   |

## Using the app

1. Drop one or more files on the upload area. PDF, JPEG and PNG are accepted, 10 MB each. A progress line shows which file is being read.
2. Each file is read, checked and added to the list as soon as it is done. Reloading the page clears the list; registered invoices stay in the accounting system.
3. Open an invoice to see the original next to the extracted data. Fields with problems are highlighted and the reasons are listed above the form.
4. For invoices that need review you can correct any field, choose **Save and recheck** to run the checks again, then **Approve and register**, or **Reject**.

| Status       | Meaning                                                                           |
| ------------ | --------------------------------------------------------------------------------- |
| Registered   | All checks passed and the accounting system accepted it                           |
| Needs review | A check failed or something was flagged; a person decides                         |
| Duplicate    | The same invoice number is already registered for that supplier                   |
| Failed       | The file could not be read (for example the model was unreachable); use Try again |
| Rejected     | A reviewer turned it down; it is only marked on the board                         |

## What is checked

An invoice is registered without a person only when every check below passes.

- The supplier is matched to the supplier master, first by registration number, then by name or alias. A registration number that contradicts the printed name is never guessed.
- The invoice number, issue date and due date are present and are real dates. Japanese era dates such as 令和8年2月5日 are converted. The due date is not before the issue date.
- Every line has a known tax code.
- The line amounts add up to the printed subtotal.
- Tax is recalculated per tax code on that code's subtotal, rounded down, the same way the accounting system does it, and compared with the printed tax.
- The printed total equals subtotal plus tax.
- The invoice is not already in the accounting system (same supplier and invoice number, ignoring width, case and dash variants). A different invoice number with the same supplier, date and total is flagged as a possible duplicate.
- No handwriting sits next to the invoice number, dates, supplier or an amount, and the model did not report any field as hard to read. A plain received stamp does not count.

Some problems can be fixed in the review screen and some cannot be waved through. Warnings such as handwriting are cleared by approving. Errors such as a total that does not match the lines must be corrected first, and the accounting system performs the same checks again when the invoice is posted.

## HTTP API

All routes are under `/api`.

| Method and path           | Purpose                                                               |
| ------------------------- | --------------------------------------------------------------------- |
| `POST /invoices`          | Upload one file (field `file`): read, check, then register or hold it |
| `POST /invoices/check`    | Run the checks again on a corrected draft                             |
| `POST /invoices/register` | Register a reviewed draft, if the checks have no errors               |
| `GET /reference`          | Suppliers and tax codes from the accounting system                    |
| `GET /health`             | Accounting API reachable, model key configured                        |

## Tests

```bash
npm test          # unit tests
npm run lint      # ESLint for the backend, type check for the frontend
npm run test:e2e  # needs the mock API running and ACCOUNTING_API_KEY in the environment
```

The end-to-end suite runs the full flow against the real mock accounting API. The model is replaced by canned answers, so it needs no model key and sends nothing outside the machine. It is skipped when the mock API is not available.

## Project layout

```
mock-api/    Mock accounting API, as supplied
backend/     NestJS API
  src/invoices/    Reading an uploaded file, re-checking and registering drafts
  src/llm/         The only place the model is called, plus the extraction schema and prompt
  src/accounting/  The only place the accounting API is called
  src/logic/       Pure functions: dates, supplier matching, tax, validation, decisions
frontend/    React review panel (Vite)
```

## Limits

- Nothing is stored. The list and the original files live in the browser page, so reloading clears them.
- Files are read one at a time, so a large batch takes a while. On the Gemini free tier the limit is 15 requests a minute, so a batch of more than 15 files can stop with a rate limit message. Wait a minute and use Try again on the files that failed.
- There is no login. Anyone who can reach the app can upload and approve.
- The mock accounting API keeps its data in memory, so restarting it forgets what was registered. The app reads the registered list from the accounting system on every check rather than trusting its own history.
- Uploaded invoices are sent to Google's Gemini API. On the free tier Google may use the content to improve its products, so use synthetic data there. Real invoices need a paid key and a decision on privacy and data residency.
