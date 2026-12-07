# Submission

- Name: Sohan
- Submission date (YYYY-MM-DD): 2026-12-07
- Hours actually spent: 7 hours
- Repository / how to run it: Run `npm install`, copy `.env.example` to `.env`, set the two keys, then `npm start`. The rest is in `README.md`.

## 1. Understanding the request

The client asked whether AI can read invoices. I think the real problem is somewhere else: a wrong or repeated invoice must not get into the accounting system, and staff should only look at the ones that need a person. So the model only reads, code does the checking, and a person decides when something looks doubtful. This is a prototype built for the sample invoices, not a full production system.

## 2. What you would have asked the client

| What you wanted to ask                                 | The assumption you made                                                                                                               | Why                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| How do invoices arrive?                                | Staff upload them on a web page, one or many.                                                                                         | Nothing was said, so I took the simplest route.                  |
| Which version is right when someone has written on it? | If handwriting sits next to a date, an amount, the supplier or the invoice number, a person looks at it. A received stamp is ignored. | Changing a payment date is a business decision, not a machine's. |
| What if the printed total is a yen off?                | I never register it myself. A person corrects it or rejects it.                                                                       | The accounting system would refuse it anyway.                    |
| What if the supplier is not in the master list?        | A person picks one from the list or rejects the invoice.                                                                              | The API cannot create suppliers.                                 |
| What counts as a duplicate?                            | Same supplier and same invoice number is blocked. Same supplier, date and total under a different number only gives a warning.        | It is the exact problem the client described.                    |
| May invoices be sent to an outside model?              | Yes for these samples. Real data needs a decision first.                                                                              | Privacy and where the data is kept.                              |

## 3. Scoping decisions

**What you built**

An upload page (one file or many), reading by a vision model and checking in code. If every check passes the invoice is registered on its own. Otherwise it goes to a review screen where a person can edit, approve or reject it. There are tests for the checks and for the whole flow.

**What you left out, and why**

Login, storage or a database, reading files in parallel, email intake, per-field confidence scores and a separate OCR service. Each one needs a decision the client has not given, or the samples do not need it. I also left out the hardening a production system would need.

## 4. Design and technology choices

A file is uploaded, the model reads it into a fixed structure, then code checks the arithmetic, dates, supplier and duplicates. If everything passes it is registered, otherwise it goes to review. A model can misread a number and still sound sure, so I kept the decision in code.

I chose Gemini 3.5 Flash-Lite because it is cheap, reads PDFs and images in one call, and its free tier is enough for the samples. The backend is NestJS and the frontend is React. I decided against an autonomous agent because the steps are already known, and against a local model because it needs extra setup.

## 5. How you used AI, and how you checked it

**What you delegated to AI**

I used an AI coding assistant. It wrote most of the code, tests and documents, and I decided what to build and how it should behave. Inside the app, the model only turns a document into structured data.

**How you verified the output**

I do not trust the model's arithmetic. Code checks it again, and so does the accounting system. I checked the rules with tests and ran the whole flow against the real mock API. I also ran all 12 samples through the app with the real model: 8 were registered, 3 went to review and 1 was stopped as a duplicate.

**A case where the AI got it wrong**

On invoice 08 the tax is printed on two lines, and the model gave the wrong total tax. The tax check caught it, so now the model copies each printed line and code adds them up. The same invoice has a handwritten change to the payment date, which the model first called unrelated. Now I ask it directly whether the handwriting changes the invoice.

## 6. Integrating with the accounting system

I apply the API's rules before posting: ISO dates, whole yen, tax rounded down per tax code, and a supplier that exists. If no unit is printed I use `式`. The API only reports the first problem, while my app shows all of them at once.

| Invoice       | Result       | How you handled it                                                                                    |
| ------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| 01-06, 11, 12 | Registered   | Mixed tax rates, 26 lines, a stamp, a supplier alias, Reiwa dates and a negative discount all worked. |
| 07            | Duplicate    | Same as 01, so it was stopped.                                                                        |
| 08            | Needs review | Handwriting changes the payment date.                                                                 |
| 09, 10        | Needs review | 09 has a total that is a yen off. The supplier on 10 is not in the master list.                       |

## 7. Cost, limits, and risk in production

All amounts are in US dollars.

- **Cost per invoice** (and what makes it up): about $0.002 on the paid tier, free on the free tier. It is roughly 1,700 input and 550 output tokens on average, at $0.30 and $2.50 per million tokens.
- **Monthly cost at 1,000 invoices per month**: about $2.
- **Processing time per invoice**: a median of about 1.6 seconds. Reading all 12 one after another took about 24 seconds.
- **Where this breaks first**: no storage, then big batches read one at a time, then the model's rate limit (the free tier stopped me at 15 requests a minute), then poor scans and handwriting. There is no login.
- **How you would find out if something was registered incorrectly**: this version stores nothing, so the accounting system is the only record. In production I would keep the file, what the model read and what the reviewer changed, and sample-check automatic registrations every week.

Invoices go to an outside model provider, so real data needs a privacy decision first.

## 8. What you would do with another 8 hours

1. Measure reading accuracy on a larger labelled set, because everything else depends on it.
2. Add a database and a login with separate upload and approve roles.
3. Add email or shared-folder intake once the client says how invoices really arrive.
