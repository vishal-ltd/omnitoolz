# OmniToolz

**Every Tool. One Place.** — a collection of free tools for PDFs, images,
text, developer, security and media tasks. Every tool runs entirely in the
browser: files are processed on the user's device, with no upload, no server
processing, no accounts and no tracking.

**▸ Try it live: [omnitoolz.vercel.app](https://omnitoolz.vercel.app)**

Built with Next.js 15, React 19, TypeScript and Tailwind CSS v4, in a
16-bit pixel-art UI. 114 tools · 1097 unit tests · 136 statically generated
pages · shared first-load JS ~105 kB.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

Other scripts:

```bash
npm run build      # production build (136 static pages)
npm run start      # serve the production build
npm test           # vitest unit tests (1097)
npm run test:watch # vitest in watch mode
npm run lint       # eslint (clean)
npm run test:smoke # every sitemap route + security headers (boots its own server)
npm run test:render# Puppeteer mounts every tool widget (needs a browser)
npm run sync:worker# copy the pdf.js worker matching the installed pdfjs-dist
```

## Deploying

The app is a standard Next.js deployment — **it works on Vercel with zero
configuration**: push to GitHub, import the repo, deploy. Canonical URLs,
Open Graph tags and the sitemap pick up the deployment URL automatically
(`VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`). Once you point a custom
domain at the deployment, set `NEXT_PUBLIC_SITE_URL` (see `.env.example`) to
override. There are no other environment variables, no database, no secrets.

## What's inside

| Category | Tools |
|---|---|
| PDF (39) | Merge, Split, Rotate, Extract/Reorder/Delete/Organize Pages, PDF ⇄ JPG, JPG to PDF, Add Page Numbers (Bates/date stamps), Protect (AES-256), Unlock, Watermark, Header & Footer, Extract Text, Document Info (tabs: pages/fonts/attachments/text stats), Clean (metadata/comments), Flatten Forms, Repair, Crop, Remove Blank Pages, Compare, Extract Images, Read (viewer + presentation + hand-off), Invoice Generator, Sign, Camera Scan, Edit, Verify Signature, PowerPoint to PDF, Word to PDF, Excel to PDF, PDF to Word, Compress (qpdf), Resume Builder, Layout Toolkit (N-up, booklet, interleave, duplicate, reverse, margins, resize), Text & Markdown to PDF, Redact, Attachments (add/remove), Business Documents |
| Images (15) | Compress (quality or target-size mode), Resize, Crop, JPG ⇄ PNG, WebP Converter, Watermark, HEIC to JPG, Favicon Generator, Image Filters (15 effects), Image Transform (rotate/flip/shape/border), Image Inspector (dimensions/palette/EXIF), Image Layout (stitch/grid/split), Social Image Maker (platform presets), Image Compare |
| Text (10) | Word Counter, Case Converter, Diff Checker, Image to Text (OCR), Text Cleanup, Social Post Checker (incl. thread splitter), Line Tools, Text Workbench (extract/slug/regex escape), Markdown Converter, PII Redactor |
| Developer (35) | JSON Formatter, QR Generator, JWT Decoder, Base64, UUID, Hash, Timestamp, Color Toolkit, Regex Tester, QR Scanner, CSV & JSON Converter, URL Encoder/Decoder, CSS Gradient Generator, Unit Converter, ZIP Archiver, JSON Toolkit (path/diff/mock data), Encoding Converter, CSS Generators, Network Toolkit (CIDR/URL parser), Color Studio, Markup Formatter, File Inspector (hex view), SVG Toolkit, CSS Style Generators, QR Codes, Barcode Generator, Developer Reference, HTTP Client, Git Toolkit, Key Generator (RSA/ECDSA), Duplicate Finder, Batch Rename, YAML Converter, Code Playground, Code to Image |
| Security (6) | Password Generator, TOTP Generator, Password Auditor, File Hash Verifier, Encryption Vault (AES-256-GCM), Passphrase Generator |
| Media (4) | Screen Recorder, Audio Trimmer, Video Frame Capture, Audio Lab (reverse/speed/fade/join) |
| Utility (5) | Calculator Workbench (percentages, stats, BMI, tip, VAT, loans…), Random Generator (numbers/strings/colors/dice), Date & Time Toolkit (age, differences, working days), Math Toolkit (primes, GCD/LCM, quadratics…), Time Tools (stopwatch/countdown/pomodoro) |

Every tool page carries a privacy note, how-to steps and FAQs — all derived
from the central registry.

## Architecture

```text
src/
├── app/                     Next.js App Router
│   ├── page.tsx             Homepage (hero, ticker, smart drop zone,
│   │                        saved/recent tools, level-select)
│   ├── [category]/          Category listing (SSG from the registry)
│   │   └── [tool]/          Tool page → ToolShell + lazy tool widget
│   ├── about|privacy|terms|contact|security|accessibility/   Content pages
│   └── sitemap.ts robots.ts manifest.ts SEO (+ JSON-LD)
├── components/
│   ├── layout/              Header, search dialog, theme/accent pickers, footer
│   ├── tools/               Shared tool UX: drop zone, file list, queue,
│   │                        job state machine, results/zip, tool shell
│   └── ui/                  Button + form primitives
├── features/                One component per tool + engine cores
│   ├── tool-loaders.ts      id → lazy component (code-split per tool)
│   ├── pdf/                 pdf-lib / pdf.js / qpdf / conversion cores
│   ├── images/              canvas core + HEIC tool
│   ├── text|developer|security|utility/  Tool widgets by category
│   └── media/               capture tools
└── lib/
    ├── tools/registry.ts    THE registry — nav, search, cards, sitemap,
    │                        related tools, JSON-LD and SEO content derive
    │                        from it; a test enforces live↔loader pairing
    ├── theme.ts             light/dark/system + accent palettes
    └── …                    tested pure helpers (page ranges, wav, color,
                             base32/totp, diff, password, hash, jwt, ico)

public/                      pdf.js worker, libheif + qpdf WASM engines,
                             self-hosted pixel fonts, PWA icons, og image
```

### Key design decisions

- **Registry-driven.** A tool exists publicly only when its registry entry is
  `status: "live"` AND a component is registered in `tool-loaders.ts`. A test
  enforces the pairing in both directions.
- **Engines load lazily.** pdf-lib, pdf.js, qpdf, libheif, Tesseract,
  qrcode, fflate and the docx stack are dynamically
  imported inside action handlers — shared first-load JS stays ~104 kB.
- **One job state machine.** `useJob` (idle → running → done/error) powers
  every tool: real progress only, friendly errors, elapsed timing, ZIP for
  batches.
- **Tested pure cores.** Page-range parsing, pixel analysis (blank detection,
  ink bounds), invoice math, WAV encoding, base32/TOTP (cross-checked against
  node:crypto), line diff, color/WCAG, password auditing and the ICO
  container — plus the Edit-PDF overlay geometry (coordinate transforms
with y-flip, Ramer-Douglas-Peucker ink simplification, serialization) and
the target-size binary search — plus a minimal DER/CMS reader for PDF
digital-signature verification — all live in dependency-free modules with
unit tests.
- **Honest privacy claims.** Every current tool is browser-mode; tool pages
  and the privacy policy say exactly that. If server-side tools are ever
  added, their pages must state where processing happens.
- **Installable.** Web app manifest for add-to-home-screen. No service
  worker and no offline cache — every visit loads the latest version from
  the network.

### ESLint note

`npm run lint` is clean (0 errors, 0 warnings). Effects that synchronize
browser APIs — reading localStorage preferences on mount, resetting derived
state when a picked file changes, loading lazy engines — follow the standard
hook dependency rules.

## Testing

`npm test` — 1097 unit tests covering page-range parsing, split modes,
password generation/auditing, case conversion, JSON tools, search ranking,
byte formatting, invoice math, page pixel analysis, ICO packing, WAV
encoding, base32/TOTP (cross-checked against node:crypto), line diff, color
conversion/WCAG, CSV parsing/serialization, unit conversions, text cleanup,
social post analysis, JSON manipulation, text encodings, IP/CIDR math,
calculator formulas, pixel filters, image palette extraction and registry
integrity (unique routes, live↔loader pairing, content requirements).

Manual verification against the production build covers every tool's happy
path plus error paths (wrong passwords, camera/screen permission denials,
undecodable files). Lighthouse scores measured on the production build during
the UI pass: 97/100/100/100 (homepage), 92/100/100/100 (tool page) — re-run
locally against `npm run build && npm run start` to reproduce.

## Adding a tool (checklist)

1. Add a registry entry in `src/lib/tools/registry.ts` (`status: "live"` only
   when it works — content fields are required by the integrity test).
2. Create `src/features/<category>/<tool-id>.tsx` using the shared
   components (`ToolWidget`, `FileDropZone`, `useFileQueue`, `useJob`,
   `Results`).
3. Register the loader in `src/features/tool-loaders.ts`.
4. `npm test && npm run lint && npm run build`; verify the flow in the
   browser.

## License

[MIT](LICENSE). The third-party engines bundled or fetched by the tools keep
their own licenses: Next.js (MIT), React (MIT), Tailwind (MIT), pdf-lib
(MIT), @cantoo/pdf-lib (MIT), pdf.js (Apache-2.0), qpdf-wasm (Apache-2.0),
libheif (LGPL-3.0), tesseract.js (Apache-2.0), qrcode (MIT), jsQR
(Apache-2.0), fflate (MIT), docx (MIT), mammoth (BSD-2), lucide-react (ISC),
and the Press Start 2P / VT323 fonts (SIL OFL-1.1). License texts for the
vendored engines and fonts ship alongside them: `public/LICENSE-pdfjs.txt`,
`public/qpdf/LICENSE`, `public/libheif/LICENSE`, `public/fonts/LICENSE-*`.
The qpdf and libheif directories' READMEs record the exact upstream version
and hash; the pdf.js worker is kept in lockstep with the installed
`pdfjs-dist` by `npm run sync:worker` and byte-checked by a unit test.
Review before commercial deployment.
