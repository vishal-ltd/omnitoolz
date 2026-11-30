# Security policy

OmniToolz runs every file tool in the browser: files are never uploaded, and no
account, cookie or tracker is involved. The application itself is a static
Next.js build; the interesting surface is XSS through a crafted file, CSP or
header regressions, and vulnerabilities in the in-browser engines (pdf.js,
pdf-lib, mammoth, Tesseract, qpdf-wasm).

## Supported versions

Only the current `main` branch is supported. Every deploy is built from it, and
older builds receive no fixes.

## Reporting a vulnerability

Please report privately through the repository advisory form:

<https://github.com/vishal-ltd/omnitoolz/security/advisories/new>

Do **not** open a public issue with exploit details. Include the affected route
or dependency, reproduction steps that need no private files or secrets, and
the impact you can demonstrate. Never attach real documents, passwords or
tokens.

## What to expect

- An acknowledgement within 7 days.
- A triage decision (accepted, duplicate, or out of scope) with reasoning.
- Credit in the advisory once a fix ships, unless you ask otherwise.

This is a free, ad-free project with no bug bounty. Reports are still read and
acted on.

## Out of scope

- Missing headers or configuration on a third-party mirror we do not operate.
- Denial of service that requires the victim to open a deliberately malicious
  file the tool is designed to process (report the crash instead).
- Social engineering, spam, and reports produced solely by an automated scanner
  without a demonstrated impact.
