import type { Category, ToolDefinition, ToolWithRoute } from "./types";

/**
 * Central tool registry (docs/archive/plan.md §11). Every public surface — navigation,
 * homepage cards, category pages, search, related tools, the sitemap — is
 * derived from this file. A tool must have a working handler component
 * registered in src/features/tool-loaders.ts before it is marked "live".
 */

export const categories: Category[] = [
  {
    id: "pdf",
    slug: "pdf-tools",
    name: "PDF Tools",
    shortName: "PDF",
    description:
      "Merge, split, rotate, extract and convert PDF files — all in your browser.",
    icon: "file-text",
  },
  {
    id: "image",
    slug: "image-tools",
    name: "Image Tools",
    shortName: "Images",
    description:
      "Compress, resize, crop, convert and watermark images without uploading them.",
    icon: "image",
  },
  {
    id: "text",
    slug: "text-tools",
    name: "Text Tools",
    shortName: "Text",
    description: "Counters, converters and cleanups for everyday text work.",
    icon: "type",
  },
  {
    id: "developer",
    slug: "developer-tools",
    name: "Developer Tools",
    shortName: "Developer",
    description: "Formatters and generators for everyday development tasks.",
    icon: "code-2",
  },
  {
    id: "security",
    slug: "security-tools",
    name: "Security Tools",
    shortName: "Security",
    description: "Generate strong passwords and work with everyday security utilities.",
    icon: "shield-check",
  },
  {
    id: "media",
    slug: "media-tools",
    name: "Media Tools",
    shortName: "Media",
    description: "Record your screen and capture your camera — media creation that only a browser can do.",
    icon: "video",
  },
  {
    id: "utility",
    slug: "utility-tools",
    name: "Utility Tools",
    shortName: "Utility",
    description: "Everyday calculators and converters that run entirely in your browser.",
    icon: "wrench",
  },
];

const BROWSER_PRIVACY =
  "This tool runs entirely in your browser. Your files never leave your device — there is no upload, no server processing and no storage.";

export const tools: ToolDefinition[] = [
  // ---------------------------------------------------------------- PDF
  {
    id: "merge-pdf",
    name: "Merge PDF",
    description:
      "Combine multiple PDF files into a single document. Reorder files before merging, right in your browser.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["combine pdf", "join pdf", "pdf combiner", "pdf joiner", "merge documents"],
    icon: "files",
    acceptedFormats: ["PDF"],
    maxFiles: 20,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop two or more PDF files into the drop zone (or click to browse).",
      "Use the arrows to put the files in the order you want them to appear in the merged document.",
      "Click “Merge PDFs” and download the combined file.",
    ],
    faqs: [
      {
        q: "Is there a limit on how many PDFs I can merge?",
        a: "You can merge up to 20 files at once, with each file up to 100 MB and the whole batch capped at 500 MB. Larger batches are possible but may be slow on mobile devices.",
      },
      {
        q: "Will bookmarks and form fields survive the merge?",
        a: "Page content is preserved exactly. Interactive elements such as form fields and the original document bookmarks are not carried over.",
      },
      {
        q: "Can I merge password-protected PDFs?",
        a: "No. Encrypted PDFs must be unlocked first — this tool does not accept them.",
      },
    ],
    relatedToolIds: ["split-pdf", "rotate-pdf", "extract-pdf-pages", "jpg-to-pdf"],
  },
  {
    id: "split-pdf",
    name: "Split PDF",
    description:
      "Split a PDF into separate files by custom page ranges, fixed chunks, or one file per page.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["divide pdf", "separate pdf", "pdf splitter", "cut pdf", "extract range"],
    icon: "scissors",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload the PDF you want to split.",
      "Choose a split mode: custom ranges (e.g. 1-3, 4-8), fixed chunks of N pages, or one file per page.",
      "Click “Split PDF”. If the result contains several files you will get a ZIP archive.",
    ],
    faqs: [
      {
        q: "How do I write page ranges?",
        a: "Use commas to separate ranges and hyphens for spans — for example “1-3, 5, 8-10”. Pages outside the document are rejected with a clear message.",
      },
      {
        q: "What is a “chunk”?",
        a: "Fixed chunks split the document into equal groups: with 12 pages and a chunk size of 4 you get three files containing pages 1-4, 5-8 and 9-12.",
      },
      {
        q: "How do I get multiple files at once?",
        a: "When a split produces more than one PDF, all results are bundled into a single ZIP you can download with one click.",
      },
    ],
    relatedToolIds: ["merge-pdf", "extract-pdf-pages", "rotate-pdf", "pdf-to-jpg"],
  },
  {
    id: "rotate-pdf",
    name: "Rotate PDF",
    description:
      "Turn pages 90°, 180° or 270° — for every page or just the ones you choose.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["turn pdf", "rotate pages", "landscape portrait", "fix orientation"],
    icon: "rotate-cw",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload the PDF whose pages need rotating.",
      "Pick a rotation angle and, optionally, restrict it to specific pages (e.g. 2, 5-7).",
      "Click “Rotate PDF” and download the corrected file.",
    ],
    faqs: [
      {
        q: "Does rotating reduce quality?",
        a: "No. Rotation only changes page metadata — the page content is untouched and stays pixel-identical.",
      },
      {
        q: "Can I rotate only some pages?",
        a: "Yes. Leave the page range empty to rotate every page, or list the pages to rotate such as “1, 4-6”.",
      },
      {
        q: "The pages were already rotated — what happened?",
        a: "Scanned PDFs sometimes carry a stored rotation. This tool applies rotation on top of the stored value, so 90° twice equals 180°.",
      },
    ],
    relatedToolIds: ["merge-pdf", "split-pdf", "extract-pdf-pages", "pdf-to-jpg"],
  },
  {
    id: "extract-pdf-pages",
    name: "Extract PDF Pages",
    description:
      "Create a new PDF from selected pages of an existing document, in any order you list them.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["pdf extract", "pull pages", "remove pages", "keep pages", "subset pdf"],
    icon: "file-output",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF.",
      "Type the pages you want to keep, for example “1-3, 9, 12-14”.",
      "Click “Extract Pages” and download the new PDF containing only those pages.",
    ],
    faqs: [
      {
        q: "Can I reorder pages while extracting?",
        a: "Yes. Pages appear in the order you type them, so “9, 1-3” produces page 9 first. Duplicates are ignored.",
      },
      {
        q: "Is this the same as deleting pages?",
        a: "Effectively yes — extracting the pages you keep is the safest way to remove the ones you don't.",
      },
      {
        q: "Does extraction recompress my PDF?",
        a: "No. The original page objects are copied as-is, so text stays selectable and images keep their quality.",
      },
    ],
    relatedToolIds: ["split-pdf", "merge-pdf", "rotate-pdf", "pdf-to-jpg"],
  },
  {
    id: "pdf-to-jpg",
    name: "PDF to Images",
    description:
      "Convert PDF pages to JPG, PNG or WebP images at the resolution you choose. Multi-page PDFs come back as a ZIP.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["pdf to image", "pdf to jpeg", "pdf to picture", "convert pdf pages", "pdf screenshot"],
    icon: "image-down",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload the PDF you want to convert.",
      "Pick an image quality — the DPI setting controls the output resolution.",
      "Click “Convert to JPG” and download the images (ZIP for multi-page documents).",
    ],
    faqs: [
      {
        q: "Which resolution should I pick?",
        a: "96 DPI is fine for screens, 150 DPI works for most sharing, and 300 DPI matches print quality. Higher DPI means larger files.",
      },
      {
        q: "Does it convert scanned PDFs?",
        a: "Yes — pages are rendered exactly as a PDF viewer shows them, whether the content is text or scanned images.",
      },
      {
        q: "Can I convert only some pages?",
        a: "Yes. Fill in an optional page range such as “1-5” to convert a subset of the document.",
      },
    ],
    relatedToolIds: ["jpg-to-pdf", "split-pdf", "extract-pdf-pages", "merge-pdf"],
  },
  {
    id: "jpg-to-pdf",
    name: "JPG to PDF",
    description:
      "Turn JPG, PNG or WebP images into a single PDF — one image per page, in your chosen order.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["image to pdf", "photo to pdf", "png to pdf", "webp to pdf", "pictures pdf"],
    icon: "file-image",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 30,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more images (JPG, PNG or WebP).",
      "Reorder them if needed and choose a page size — automatic (matches each image) or a paper format such as A4.",
      "Click “Create PDF” and download the document.",
    ],
    faqs: [
      {
        q: "What does “Automatic page size” mean?",
        a: "Each page is sized to match its image, so nothing is scaled or cropped. Choose A4 or Letter to fit images onto standard paper with a margin.",
      },
      {
        q: "Are images recompressed?",
        a: "JPG and PNG images are embedded without re-encoding whenever possible, so quality and file size stay close to the originals.",
      },
      {
        q: "Can I mix formats in one PDF?",
        a: "Yes — combine JPG, PNG and WebP freely; each becomes one page in the order shown in the list.",
      },
    ],
    relatedToolIds: ["merge-pdf", "pdf-to-jpg", "compress-image", "resize-image"],
  },
  {
    id: "add-page-numbers",
    name: "Add Page Numbers to PDF",
    description:
      "Stamp page numbers, Bates numbers or a date onto a PDF with control over position, format, starting number, padding and font size.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["number pages", "pdf numbering", "pagenumbers", "pagination", "footer numbers"],
    icon: "hash",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF.",
      "Choose the position, number format, starting number and font size.",
      "Click “Add Page Numbers” and download the numbered PDF.",
    ],
    faqs: [
      {
        q: "Can I skip the cover page?",
        a: "Yes. Set “Start numbering at page” to 2 to leave the first page clean, or adjust the starting number if page 2 should show “2”.",
      },
      {
        q: "Which formats are available?",
        a: "Plain numbers (“3”), “3 / 12” and “Page 3 of 12”. More formats arrive with feedback.",
      },
      {
        q: "Will existing text be overwritten?",
        a: "Numbers are drawn in the chosen corner with a small margin. If the area is already crowded, pick a different position.",
      },
    ],
    relatedToolIds: ["merge-pdf", "rotate-pdf", "extract-pdf-pages", "split-pdf"],
  },
  {
    id: "protect-pdf",
    name: "Protect PDF with Password",
    description:
      "Add a password to a PDF with AES-256 encryption. Choose what readers may print or copy — all in your browser.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["password protect pdf", "encrypt pdf", "lock pdf", "secure pdf", "pdf password"],
    icon: "lock",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote:
      "Encryption happens entirely in your browser with AES-256. Your document and password never leave your device.",
    howTo: [
      "Upload the PDF you want to protect.",
      "Choose a password and set what readers are allowed to do (print, copy text).",
      "Click “Protect PDF” — anyone opening the file will now need the password.",
    ],
    faqs: [
      {
        q: "How strong is the encryption?",
        a: "AES-256 — the same cipher modern PDF viewers use for their strongest protection. It is the only algorithm ISO 32000-2 still recommends.",
      },
      {
        q: "What if I forget the password?",
        a: "There is no backdoor and we never see the password. Store it in a password manager — without it the file cannot be opened.",
      },
      {
        q: "Can I protect an already-protected PDF?",
        a: "No — unlock it first, then protect it again with the new password.",
      },
    ],
    relatedToolIds: ["unlock-pdf", "organize-pdf", "watermark-pdf", "merge-pdf"],
  },
  {
    id: "unlock-pdf",
    name: "Unlock PDF",
    description:
      "Remove the password from a PDF you own. Enter the current password and download a copy that opens without one.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["remove pdf password", "decrypt pdf", "unlock pdf", "open protected pdf", "pdf password remover"],
    icon: "lock-open",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote:
      "Decryption happens entirely in your browser. Your document and password never leave your device.",
    howTo: [
      "Upload the password-protected PDF.",
      "Type the password you normally open it with.",
      "Click “Remove Password” and download the unlocked copy.",
    ],
    faqs: [
      {
        q: "Can this crack a password I don't know?",
        a: "No — and that's the point. The tool only removes protection from files you can already open. There is no guessing or brute-forcing.",
      },
      {
        q: "Will the unlocked copy keep everything?",
        a: "Yes — pages, text, images and forms are preserved. Only the password requirement is gone.",
      },
      {
        q: "The file says it's locked but no password was needed?",
        a: "Some PDFs carry an owner password (restrictions only) and open freely. The tool removes those restrictions and re-saves a clean copy.",
      },
    ],
    relatedToolIds: ["protect-pdf", "merge-pdf", "organize-pdf", "extract-pdf-text"],
  },
  {
    id: "organize-pdf",
    name: "Organize PDF Pages",
    description:
      "Rearrange, rotate or delete pages on a visual grid of thumbnails — drag pages into order, then download the new PDF.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["reorder pdf pages", "rearrange pdf", "organize pdf", "sort pages", "pdf page manager"],
    icon: "layout-grid",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF — a thumbnail of every page appears.",
      "Drag pages (or use the arrows) to reorder, rotate single pages, or delete the ones you don't need.",
      "Click “Apply Changes” and download the reorganized document.",
    ],
    faqs: [
      {
        q: "How do I delete pages here?",
        a: "Hover a page thumbnail and click the trash button. Deleted pages are simply excluded when the new PDF is built.",
      },
      {
        q: "Can I rotate just one page?",
        a: "Yes — each thumbnail has its own rotate button, so a single sideways scan can be fixed without touching the rest.",
      },
      {
        q: "Is the quality affected?",
        a: "No. Pages are copied as-is; only their order and rotation metadata change.",
      },
    ],
    relatedToolIds: ["delete-pdf-pages", "split-pdf", "merge-pdf", "rotate-pdf"],
  },
  {
    id: "delete-pdf-pages",
    name: "Delete PDF Pages",
    description:
      "Remove selected pages from a PDF by typing their numbers — the fastest way to drop a blank scan or an old page.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["remove pages pdf", "delete page from pdf", "cut pages out", "drop pdf pages"],
    icon: "file-minus-2",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload the PDF.",
      "Type the pages to delete, for example “2, 5-7”.",
      "Click “Delete Pages” and download the shorter document.",
    ],
    faqs: [
      {
        q: "Can I delete all pages?",
        a: "No — a PDF needs at least one page. If you select everything, the tool asks you to keep at least one.",
      },
      {
        q: "Is deleting the same as extracting the rest?",
        a: "Yes, and both preserve the original page objects, so quality never changes.",
      },
      {
        q: "Need to see pages before choosing?",
        a: "Use “Organize PDF Pages” — it shows a thumbnail grid with delete buttons.",
      },
    ],
    relatedToolIds: ["organize-pdf", "extract-pdf-pages", "split-pdf", "rotate-pdf"],
  },
  {
    id: "watermark-pdf",
    name: "Watermark PDF",
    description:
      "Stamp a text watermark — DRAFT, CONFIDENTIAL, your name — across every page, straight or diagonal.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["pdf watermark", "stamp pdf", "draft stamp", "confidential pdf", "copyright pdf"],
    icon: "stamp",
    acceptedFormats: ["PDF"],
    maxFiles: 20,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more PDFs.",
      "Type the watermark text, pick size, color, opacity, position and straight or diagonal.",
      "Click “Add Watermark” and download the stamped files.",
    ],
    faqs: [
      {
        q: "Can readers remove the watermark?",
        a: "It is drawn into the page content, so casual removal isn't possible — but no watermark is a substitute for encryption. Use “Protect PDF” for real access control.",
      },
      {
        q: "Why does opacity matter?",
        a: "Low opacity keeps the text underneath readable; high opacity makes the status unmistakable. 15-30% works for most documents.",
      },
      {
        q: "Can I watermark several files at once?",
        a: "Yes — up to 20 PDFs per batch, each stamped identically and returned as a ZIP.",
      },
    ],
    relatedToolIds: ["protect-pdf", "header-footer-pdf", "add-page-numbers", "merge-pdf"],
  },
  {
    id: "header-footer-pdf",
    name: "Add Header & Footer to PDF",
    description:
      "Put custom text at the top and bottom of every page — titles, dates, file names or page numbers in any corner.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["pdf header", "pdf footer", "add text to pdf pages", "document title on every page"],
    icon: "panel-top",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF.",
      "Fill in the header and/or footer lines — left, center and right each take their own text.",
      "Click “Add Header & Footer” and download the updated document.",
    ],
    faqs: [
      {
        q: "Can I insert the date or page numbers?",
        a: "Yes. Use {page} for the page number, {total} for the page count and {date} for today's date — they're replaced per page.",
      },
      {
        q: "Will it overwrite existing text?",
        a: "New text is drawn in the chosen corners with a small margin. If those spots are already full, shift your text to another position.",
      },
      {
        q: "Can the first page be left clean?",
        a: "Yes — enable “Skip the first page” for a cover page without a header or footer.",
      },
    ],
    relatedToolIds: ["add-page-numbers", "watermark-pdf", "merge-pdf", "extract-pdf-text"],
  },
  {
    id: "extract-pdf-text",
    name: "Extract PDF Text",
    description:
      "Lift the text out of a PDF into a plain .txt file — per page or the whole document, ready to copy and reuse.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["pdf to text", "extract text from pdf", "copy pdf text", "pdf text extractor", "get words from pdf"],
    icon: "file-text",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF.",
      "Optionally limit the extraction to a page range.",
      "Click “Extract Text” and download the .txt file — page markers show where each page begins.",
    ],
    faqs: [
      {
        q: "Does it work with scanned PDFs?",
        a: "Only if the scan already contains a text layer (OCR). Pure image scans have no text to extract — you'd need an OCR service first.",
      },
      {
        q: "Will formatting be kept?",
        a: "No — the output is plain text with line breaks. Bold, colors and exact columns are not representable in .txt.",
      },
      {
        q: "What languages are supported?",
        a: "Any text the PDF stores with a Unicode mapping, including non-Latin scripts. Password-protected files must be unlocked first.",
      },
    ],
    relatedToolIds: ["pdf-information", "pdf-to-jpg", "split-pdf", "unlock-pdf"],
  },
  {
    id: "pdf-information",
    name: "PDF Document Info",
    description:
      "Inspect a PDF before sharing it - overview, per-page sizes, fonts, attachments and text stats, plus title, author, creation date, encryption and file size.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["pdf metadata viewer", "pdf info", "pdf page size", "check pdf properties", "pdf details"],
    icon: "info",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF.",
      "Read the report: pages, page dimensions, title and author, dates, producer and encryption state.",
      "Want a clean copy without those details? Use “Clean PDF” to strip them.",
    ],
    faqs: [
      {
        q: "Why check document info?",
        a: "Metadata can reveal your name, software and editing history. This report shows exactly what a recipient would see before you send the file.",
      },
      {
        q: "What do “creation” and “modification” dates mean?",
        a: "They are stored inside the PDF, set by whatever produced or last edited it. They may not match your file system.",
      },
      {
        q: "Can I edit the metadata here?",
        a: "Not yet — for now you can strip it entirely with “Clean PDF”, which also resets the dates.",
      },
    ],
    relatedToolIds: ["clean-pdf", "extract-pdf-text", "protect-pdf", "compare-pdf"],
  },
  {
    id: "clean-pdf",
    name: "Clean PDF",
    description:
      "Strip hidden metadata and remove comments and annotations in one pass — share documents without the leftovers.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["remove pdf metadata", "clean pdf", "delete annotations", "remove comments from pdf", "sanitize pdf"],
    icon: "eraser",
    acceptedFormats: ["PDF"],
    maxFiles: 20,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more PDFs.",
      "Choose what to remove: hidden metadata, comments & annotations, and the bookmark outline.",
      "Click “Clean PDF” and download the sanitized files.",
    ],
    faqs: [
      {
        q: "What exactly is “hidden metadata”?",
        a: "The document title, author, subject, keywords, creator app and producer — plus internal timestamps. All are reset to empty.",
      },
      {
        q: "Does cleaning affect page content?",
        a: "No. Text, images and layout are untouched; only information about the document and its annotations is removed.",
      },
      {
        q: "Are form fields removed too?",
        a: "No — forms keep working. Comments, highlights, sticky notes and drawn annotations are what gets deleted.",
      },
    ],
    relatedToolIds: ["pdf-information", "protect-pdf", "flatten-pdf", "merge-pdf"],
  },
  {
    id: "flatten-pdf",
    name: "Flatten PDF Forms",
    description:
      "Bake filled form fields into the page so answers can't be edited — ideal before submitting or archiving.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["flatten pdf", "flatten form fields", "lock pdf form", "bake form answers", "pdf form to flat"],
    icon: "layers",
    acceptedFormats: ["PDF"],
    maxFiles: 20,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more PDFs with form fields.",
      "Click “Flatten Forms”.",
      "Download copies where every filled field has become permanent page content.",
    ],
    faqs: [
      {
        q: "What does flattening do exactly?",
        a: "Each field is drawn into the page as ordinary content and the interactive field is removed — the answers become as permanent as printed text.",
      },
      {
        q: "Can a flattened form be un-flattened?",
        a: "No. The fields are gone; only the drawn text remains. Keep the original if you may need to edit the answers later.",
      },
      {
        q: "What about layers and transparency?",
        a: "This tool flattens form fields only. PDF layers (OCGs) are preserved as-is.",
      },
    ],
    relatedToolIds: ["clean-pdf", "protect-pdf", "organize-pdf", "merge-pdf"],
  },
  {
    id: "repair-pdf",
    name: "Repair PDF",
    description:
      "Try to recover a PDF that won't open by rebuilding its structure. Fixes minor damage; can't resurrect missing data.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["fix pdf", "repair pdf", "corrupt pdf recovery", "damaged pdf", "pdf wont open"],
    icon: "wrench",
    acceptedFormats: ["PDF"],
    maxFiles: 20,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload the damaged PDF (or several).",
      "Click “Repair PDF” — the document structure is re-read and re-saved cleanly.",
      "Download the recovered copy and check it opens in your viewer.",
    ],
    faqs: [
      {
        q: "What can be repaired?",
        a: "Broken cross-reference tables, truncated object streams and other structural hiccups — the kinds of damage that make viewers shrug while the content is still there.",
      },
      {
        q: "What can't be repaired?",
        a: "Pages whose bytes are truly missing (a truncated download), and encrypted files without their password. No tool can restore data that isn't in the file.",
      },
      {
        q: "Will repair change my document?",
        a: "It re-saves the structure; page content is copied unchanged. If the original opens fine, there's nothing to gain.",
      },
    ],
    relatedToolIds: ["pdf-information", "unlock-pdf", "merge-pdf", "organize-pdf"],
  },
  {
    id: "crop-pdf",
    name: "Crop PDF",
    description:
      "Trim the white space around PDF pages — automatically detected, or by exact margins you choose.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["crop pdf", "trim pdf margins", "remove white space pdf", "cut pdf edges", "pdf whitespace"],
    icon: "crop",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF.",
      "Pick “Auto-trim white space” or set exact margins in millimetres for every side.",
      "Click “Crop PDF” and download the tightened document.",
    ],
    faqs: [
      {
        q: "How does auto-trim decide where to cut?",
        a: "Each page is rendered and the smallest rectangle containing all visible content is measured; a small safety margin is kept. You can also cap the maximum trim.",
      },
      {
        q: "Is content ever deleted?",
        a: "No — cropping sets the visible area. The full original content is still in the file; printers and viewers just show the cropped window.",
      },
      {
        q: "Can cropping make pages bigger?",
        a: "Never. Auto-trim only shrinks the visible area, and manual margins are clamped so the result always fits inside the page.",
      },
    ],
    relatedToolIds: ["organize-pdf", "remove-blank-pages", "pdf-to-jpg", "merge-pdf"],
  },
  {
    id: "pdf-layout",
    name: "PDF Layout Toolkit",
    description:
      "N-up, booklet, interleave, duplicate, reverse, margins and resize for PDF pages — print-ready layouts without a printer driver.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["n-up pdf", "pdf booklet", "pdf interleave", "pdf margins", "resize pdf pages", "2 pages per sheet"],
    icon: "layout-grid",
    acceptedFormats: ["PDF"],
    maxFiles: 2,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop one PDF (two for Interleave) into the drop zone.",
      "Pick a layout mode and tune its options.",
      "Click “Apply Layout” and download the result.",
    ],
    faqs: [
      {
        q: "What is N-up good for?",
        a: "Printing handouts, saving paper or building contact sheets: 2, 4, 6, 9 or 16 pages are placed on one sheet, centered without distortion.",
      },
      {
        q: "How does Booklet order pages?",
        a: "It uses saddle-stitch imposition: page 1 sits opposite the last page so sheets fold into a booklet. Side counts are always a multiple of four; missing pages become blanks.",
      },
      {
        q: "Does Interleave need two files?",
        a: "Yes. It alternates pages from both documents (A1, B1, A2, B2…) and keeps the tail of the longer one.",
      },
      {
        q: "Does layout re-encode page content?",
        a: "Pages are embedded as vector content and scaled, not rasterized, so text stays sharp. Duplicate, reverse and interleave copy pages untouched.",
      },
    ],
    relatedToolIds: ["organize-pdf", "merge-pdf", "crop-pdf", "extract-pdf-pages"],
  },
  {
    id: "remove-blank-pages",
    name: "Remove Blank Pages",
    description:
      "Detect and drop blank pages from a PDF automatically — perfect for two-sided scans with empty backs.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["remove blank pages pdf", "delete empty pages", "scan cleanup", "blank page detector"],
    icon: "file-minus",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF.",
      "Adjust the sensitivity if needed — “Normal” catches pure-white pages, “Aggressive” also catches faint marks.",
      "Click “Remove Blank Pages” and download the tighter document.",
    ],
    faqs: [
      {
        q: "How is a blank page detected?",
        a: "Every page is rendered and checked for ink. A page whose visible content stays under a tiny threshold counts as blank.",
      },
      {
        q: "Could it remove a page I want to keep?",
        a: "Only pages that are visually empty. If a faint stamp or signature matters to you, use “Normal” sensitivity — it requires a page to be essentially pure white.",
      },
      {
        q: "What if every page is blank?",
        a: "The tool refuses to produce an empty PDF and tells you instead.",
      },
    ],
    relatedToolIds: ["crop-pdf", "organize-pdf", "delete-pdf-pages", "rotate-pdf"],
  },
  {
    id: "compare-pdf",
    name: "Compare PDFs",
    description:
      "Put two PDFs side by side — page counts, sizes, metadata and which pages' text differs, in one quick report.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["compare pdf", "pdf diff", "check pdf differences", "pdf versions compare"],
    icon: "scale",
    acceptedFormats: ["PDF"],
    maxFiles: 2,
    maxFileSizeMb: 100,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload the original and the revised PDF.",
      "Click “Compare”.",
      "Read the report: what changed in size and page count, and which pages have different text.",
    ],
    faqs: [
      {
        q: "What exactly is compared?",
        a: "Page counts, file sizes, document metadata, and the text of every page. Pages whose extracted text differs are listed by number.",
      },
      {
        q: "Can it spot visual changes like image edits?",
        a: "No — this is a text-level comparison, which covers most document revisions honestly. Image-only changes are reported only if metadata or size hints at them.",
      },
      {
        q: "Does order matter?",
        a: "Only for the labels “Original” and “Revised” — the differences found are the same either way.",
      },
    ],
    relatedToolIds: ["pdf-information", "extract-pdf-text", "merge-pdf", "split-pdf"],
  },
  {
    id: "extract-pdf-images",
    name: "Extract Images from PDF",
    description:
      "Save the pictures stored inside a PDF as individual image files — photos and scans come out at original quality.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["extract images from pdf", "save pdf images", "get pictures from pdf", "pdf image exporter"],
    icon: "image-plus",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a PDF.",
      "Click “Extract Images”.",
      "Download the embedded pictures — several files arrive as a ZIP.",
    ],
    faqs: [
      {
        q: "Which images can be extracted?",
        a: "Embedded raster pictures — the JPEG-encoded images that make up most photos and scans in PDFs — come out byte-for-byte at original quality.",
      },
      {
        q: "What about charts and vector graphics?",
        a: "Vector drawings aren't stored as pictures, so they have no image file to extract. Screenshot the page with “PDF to JPG” instead.",
      },
      {
        q: "Why did some images extract but not others?",
        a: "Some PDFs store pictures in less common encodings. The report tells you exactly how many were recovered.",
      },
    ],
    relatedToolIds: ["pdf-to-jpg", "extract-pdf-text", "organize-pdf", "split-pdf"],
  },
  {
    id: "read-pdf",
    name: "Read PDF",
    description:
      "Open and read any PDF right in your browser - present it full-screen page by page, then hand it straight to another tool without re-uploading.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["pdf viewer", "read pdf online", "open pdf in browser", "view pdf privately"],
    icon: "book-open",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "text",
    privacyNote:
      "This viewer renders pages locally. The file stays in your browser's memory and is never uploaded.",
    howTo: [
      "Drop a PDF into the viewer.",
      "Read it — zoom in or out, and jump between pages.",
      "Use “Continue with…” to send the same file to another tool without picking it again.",
    ],
    faqs: [
      {
        q: "Why use this instead of my desktop viewer?",
        a: "It opens files that some viewers refuse, needs no installation, and connects directly to the other tools — merge, split, protect — without re-uploading.",
      },
      {
        q: "Are password-protected files supported?",
        a: "Not yet — unlock the file first with “Unlock PDF”, then read it here.",
      },
      {
        q: "How big a PDF can it handle?",
        a: "Documents of a few hundred pages render fine; very large files simply take longer to show the first page.",
      },
    ],
    relatedToolIds: ["organize-pdf", "extract-pdf-text", "protect-pdf", "pdf-to-jpg"],
  },
  {
    id: "invoice-generator",
    name: "Invoice Generator",
    description:
      "Create a clean PDF invoice, receipt or quote with line items and tax — fill the form, download, send.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["invoice generator", "make invoice pdf", "receipt maker", "quote pdf", "free invoice template"],
    icon: "receipt",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote:
      "Invoices are generated entirely in your browser — your client details and pricing never leave your device.",
    howTo: [
      "Pick the document type: invoice, receipt or quote.",
      "Fill in your details, the client, line items and tax.",
      "Click “Generate PDF” and download the finished document.",
    ],
    faqs: [
      {
        q: "Is it really free and unlimited?",
        a: "Yes — there's no account, no watermark on your documents and no limit on how many you generate.",
      },
      {
        q: "Which currencies work?",
        a: "Dollar, euro, pound and rupees are quick picks, or type any symbol. The rupee is drawn as “Rs.” — standard PDF fonts don't include the ₹ glyph. Amounts get thousands separators automatically.",
      },
      {
        q: "Can I edit the PDF afterwards?",
        a: "The output is a normal PDF, but for changes it's easiest to come back, adjust the form and regenerate — your last inputs stay until you reset.",
      },
    ],
    relatedToolIds: ["protect-pdf", "merge-pdf", "watermark-pdf", "add-page-numbers"],
  },
  {
    id: "sign-pdf",
    name: "Sign PDF",
    description:
      "Draw or type your signature and stamp it exactly where you tap on the page — no account, no upload.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["sign pdf", "add signature pdf", "esign", "signature stamp", "draw signature"],
    icon: "pen-line",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop the PDF that needs signing.",
      "Draw your signature on the pad, or type it and pick the size.",
      "Tap the page where it goes — or stamp every page — then download the signed copy.",
    ],
    faqs: [
      {
        q: "Is this a legal signature?",
        a: "It places your signature image on the document like a wet-ink signature. Whether it legally binds depends on your jurisdiction and agreement — for certified, tamper-evident signing you need a certificate authority.",
      },
      {
        q: "Can others remove the signature?",
        a: "It becomes ordinary page content, so determined editors can crop it — same as a printed signature. Pair it with Protect PDF for access control.",
      },
      {
        q: "Where should I place it?",
        a: "The usual spot is near the signature line. Tap precisely on the preview — a dashed outline shows the footprint before you apply.",
      },
    ],
    relatedToolIds: ["protect-pdf", "organize-pdf", "watermark-pdf", "read-pdf"],
  },
  {
    id: "camera-scan-pdf",
    name: "Camera Scan to PDF",
    description:
      "Point your phone's camera at pages, capture as many as you need, and build a PDF on the spot — no upload.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["camera scanner", "scan documents", "scan to pdf", "document scanner", "camera to pdf"],
    icon: "camera",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Open the camera (your phone's rear camera is picked automatically).",
      "Capture each page — delete any shot you don't want.",
      "Choose a page size and margin, then build the PDF right on the device.",
    ],
    faqs: [
      {
        q: "How is this different from JPG to PDF?",
        a: "It captures instead of uploading: the camera, preview, retakes and PDF assembly all happen on the device in one flow.",
      },
      {
        q: "Does it enhance the scan?",
        a: "Yes — document enhance (grayscale + contrast) and auto-trim to the page's ink bounds are built in and toggleable per scan. Deskewing is still on the roadmap; good lighting helps more than any filter.",
      },
      {
        q: "Where do the shots go?",
        a: "Nowhere. They live in the tab's memory until you build the PDF or close the page.",
      },
    ],
    relatedToolIds: ["jpg-to-pdf", "image-to-text", "rotate-pdf", "merge-pdf"],
  },
  {
    id: "edit-pdf",
    name: "Edit PDF",
    description:
      "Open a PDF and edit it on the page: add text, draw, highlight, white-out and stamp images — then bake everything in permanently.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["edit pdf", "add text to pdf", "write on pdf", "pdf editor", "highlight pdf", "white out pdf", "annotate pdf"],
    icon: "pen-tool",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop a PDF — the pages render right here for editing.",
      "Pick a tool: add text, draw, highlight, white-out or stamp an image.",
      "Click Save and download the edited PDF — edits become permanent page content.",
    ],
    faqs: [
      {
        q: "Can I edit the existing text?",
        a: "Yes — tap a text run to retype it in place with font detection (Helvetica, Times or Courier, regular/bold/italic), or cover it with White-out and add a fresh text box. Covered text stays machine-readable, so white-out is visual, not true redaction.",
      },
      {
        q: "Are the edits really permanent?",
        a: "Yes — Save bakes every addition into the page content itself, like the sign tool. Keep the original if you may need to undo later.",
      },
      {
        q: "Which fonts can text use?",
        a: "Helvetica, Times and Courier — the standard PDF fonts — in regular, bold, italic and bold-italic, matched to the detected original where possible. Non-Latin characters map to their closest safe form.",
      },
    ],
    relatedToolIds: ["sign-pdf", "organize-pdf", "protect-pdf", "watermark-pdf"],
  },
  {
    id: "verify-pdf-signature",
    name: "Verify PDF Signature",
    description:
      "Check who digitally signed a PDF and whether the document was modified after signing — verified locally with the embedded certificate.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["verify pdf signature", "check digital signature", "validate signed pdf", "pdf signature check", "tamper check pdf"],
    icon: "shield-check",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop the signed PDF.",
      "Read the report: signer name, claimed signing time, and whether the covered bytes still match the signed digest.",
      "Treat a mismatch as a red flag — the file changed after signing.",
    ],
    faqs: [
      {
        q: "Does a valid signature prove the signer's identity?",
        a: "No — it proves the document matches what the signer signed. This tool doesn't validate certificate trust chains against certificate authorities; for legally binding validation use Acrobat or a qualified validator.",
      },
      {
        q: "What does “modified after signing” mean?",
        a: "The bytes the signature covers no longer match the signed digest — the document was changed after signing. That's the red flag this tool exists to catch.",
      },
      {
        q: "Which signature types are supported?",
        a: "Adobe-style detached signatures (adbe.pkcs7.detached) with RSA and SHA-2 digests — the overwhelming majority. Certificate trust chains are not validated.",
      },
    ],
    relatedToolIds: ["sign-pdf", "pdf-information", "protect-pdf", "clean-pdf"],
  },
  {
    id: "pptx-to-pdf",
    name: "PowerPoint to PDF",
    description:
      "Convert .pptx decks to landscape PDF pages — slide titles and text re-laid out cleanly, all on your device.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["pptx to pdf", "powerpoint to pdf", "convert pptx", "slides to pdf", "presentation converter"],
    icon: "file-text",
    acceptedFormats: ["PPTX"],
    maxFiles: 5,
    maxFileSizeMb: 50,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop .pptx decks (up to 5).",
      "Click “Convert to PDF” — one landscape page per slide.",
      "Download the PDF, or a ZIP for batch conversions.",
    ],
    faqs: [
      {
        q: "Will it look exactly like the slides?",
        a: "No — like our Word converter, this re-lays out the slide TEXT: titles and body text on landscape pages. Images, animations and design themes don't carry over.",
      },
      {
        q: "Are speaker notes included?",
        a: "No — only the text visible on the slides themselves.",
      },
      {
        q: "Where does the conversion happen?",
        a: "Entirely in your browser — the deck is unzipped and re-laid out locally, never uploaded.",
      },
    ],
    relatedToolIds: ["word-to-pdf", "excel-to-pdf", "compress-pdf", "merge-pdf"],
  },
  {
    id: "word-to-pdf",
    name: "Word to PDF",
    description:
      "Convert Word .docx documents to clean PDF text layouts — headings, paragraphs, lists and tables, all on your device.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["word to pdf", "docx to pdf", "convert word", "document converter", "docx converter"],
    icon: "file-text",
    acceptedFormats: ["DOCX"],
    maxFiles: 5,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop .docx files (up to 5).",
      "Click “Convert to PDF”.",
      "Download clean PDF copies — no upload involved.",
    ],
    faqs: [
      {
        q: "Will it look exactly like Word?",
        a: "No — this is an honest text re-layout: headings, paragraphs, lists and simple tables become clean PDF text. Images and pixel-perfect formatting don't carry over. For pixel-perfect output, print to PDF from Word itself.",
      },
      {
        q: "What about .doc files?",
        a: "The legacy .doc format can't be parsed safely in a browser. Save as .docx from Word first — it takes one click.",
      },
      {
        q: "Where does the document go?",
        a: "Nowhere. mammoth.js parses it in your tab and pdf-lib writes the PDF locally.",
      },
    ],
    relatedToolIds: ["excel-to-pdf", "pdf-to-word", "compress-pdf", "merge-pdf"],
  },
  {
    id: "excel-to-pdf",
    name: "Excel to PDF",
    description:
      "Turn spreadsheets into landscape PDF text grids — every sheet, every value, gridlines included, all locally.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["excel to pdf", "xlsx to pdf", "spreadsheet converter", "csv to pdf", "sheet to pdf"],
    icon: "file-text",
     acceptedFormats: ["XLSX", "CSV"],
    maxFiles: 5,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
       "Drop .xlsx or .csv files (up to 5).",
      "Adjust scale and gridline options.",
      "Download landscape PDFs — one section per sheet.",
    ],
    faqs: [
      {
        q: "How are wide sheets handled?",
        a: "Columns shrink to fit the page width; drop the scale slider if it gets too small. Very wide sheets stay readable as monospace text grids.",
      },
      {
        q: "Do formulas and charts convert?",
        a: "Values convert — computed results, not the formulas. Charts, colors and merged-cell layouts don't carry over; this is a data-first converter.",
      },
      {
        q: "Is CSV supported?",
        a: "Yes — a CSV becomes a single-sheet workbook and flows through the same pipeline.",
      },
    ],
    relatedToolIds: ["word-to-pdf", "pdf-to-word", "compress-pdf", "extract-pdf-text"],
  },
  {
    id: "pdf-to-word",
    name: "PDF to Word",
    description:
      "Convert a PDF into an editable .docx — paragraphs rebuilt from the text layer, ready for Word or Google Docs.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["pdf to word", "pdf to docx", "edit pdf in word", "pdf converter", "extract to docx"],
    icon: "file-text",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop a text-based PDF.",
      "Click “Convert to Word”.",
      "Download the .docx — paragraphs rebuilt, ready to edit.",
    ],
    faqs: [
      {
        q: "How good is the result?",
        a: "Text comes through as editable paragraphs, with sensible paragraph breaks rebuilt from the layout. Images, columns and exact positioning don't carry over — this is for editing content, not reproducing design.",
      },
      {
        q: "Scanned PDFs?",
        a: "They have no text layer to convert. Run them through “Image to Text (OCR)” after a “PDF to JPG” pass, then paste the text into any editor.",
      },
      {
        q: "Where does the .docx come from?",
        a: "Built locally by the docx library in your tab — the file is written on your device and opened by you.",
      },
    ],
    relatedToolIds: ["word-to-pdf", "extract-pdf-text", "excel-to-pdf", "pdf-to-jpg"],
  },
  {
    id: "compress-pdf",
    name: "Compress PDF",
    description:
      "Losslessly shrink PDFs with a qpdf WebAssembly build — recompressed streams and object packing, never re-encoded content.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["reduce pdf size", "shrink pdf", "smaller pdf", "compress pdf", "optimize pdf"],
    icon: "minimize-2",
    acceptedFormats: ["PDF"],
    maxFiles: 10,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop one or more PDFs (up to 10).",
      "Optionally enable linearize for fast page-by-page web loading.",
      "Click “Compress PDF” — every result keeps full quality, and files that are already optimal pass through unchanged.",
    ],
    faqs: [
      {
        q: "Is this lossless?",
        a: "Yes — streams are re-packed and deduplicated, never re-encoded. Text stays crisp, images keep every pixel. The qpdf engine is the same one backing many desktop tools.",
      },
      {
        q: "Why didn't my scanned PDF shrink?",
        a: "Scans are usually one big JPEG per page — already compressed, so structure-only optimization can't help. For those, use “PDF to JPG” and rebuild, accepting quality loss.",
      },
      {
        q: "What does linearize do?",
        a: "It reorganizes the file so the first page renders before the whole download finishes — worth it for PDFs served on the web.",
      },
    ],
    relatedToolIds: ["pdf-to-jpg", "clean-pdf", "merge-pdf", "protect-pdf"],
  },

  // ------------------------------------------------------------- Images
  {
    id: "compress-image",
    name: "Compress Image",
    description:
      "Shrink JPG, PNG and WebP files with a quality slider, optional dimension cap — or compress straight to a target size like 100 KB.",
    category: "image",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["reduce image size", "image optimizer", "smaller jpg", "compress png", "compress webp", "compress image to 100kb", "compress image to 200kb", "compress jpeg to 100kb", "resize image to specific size", "compress to target size"],
    icon: "shrink",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 20,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more images.",
      "Choose the output quality and, optionally, a maximum dimension to downscale large photos.",
      "Click “Compress” — you'll see the before/after size for every file before downloading.",
    ],
    faqs: [
      {
        q: "What quality setting should I use?",
        a: "75 is a good default for photos. Use 85-90 when detail matters, or 60 for maximum savings where slight softness is acceptable.",
      },
      {
        q: "Why did my PNG get bigger?",
        a: "PNGs with few colors compress well, but photographic PNGs re-encoded as PNG can grow. Choose WebP or JPG output for photos to get real savings.",
      },
      {
        q: "Is compression done on a server?",
        a: "No. Everything happens in your browser — the images are never uploaded.",
      },
      {
        q: "How does “target file size” work?",
        a: "The tool binary-searches encoder quality — and, when needed, gently scales dimensions — until the file fits your target, always keeping the best-looking version that fits. Impossible targets come back as the closest possible file, clearly labeled.",
      },
    ],
    relatedToolIds: ["resize-image", "webp-converter", "png-to-jpg", "crop-image"],
  },
  {
    id: "resize-image",
    name: "Resize Image",
    description:
      "Change image dimensions by pixels or percentage, with the aspect ratio locked or free.",
    category: "image",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["scale image", "change dimensions", "image resizer", "make image smaller", "upscale"],
    icon: "maximize-2",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 10,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more images.",
      "Enter a width and height, or use the percentage slider. The lock keeps the aspect ratio.",
      "Click “Resize” and download the results.",
    ],
    faqs: [
      {
        q: "What happens with several images of different sizes?",
        a: "Percentage mode scales each image relative to its own dimensions. Exact pixel mode applies the same target size to every image.",
      },
      {
        q: "Does resizing reduce quality?",
        a: "Downscaling keeps good quality; upscaling makes images softer because pixels must be invented. Start from the largest original you have.",
      },
      {
        q: "Can I change the format while resizing?",
        a: "Yes — keep the original format or output PNG, JPG or WebP.",
      },
    ],
    relatedToolIds: ["crop-image", "compress-image", "watermark-image", "webp-converter"],
  },
  {
    id: "crop-image",
    name: "Crop Image",
    description:
      "Trim an image to exact pixel bounds or an aspect-ratio preset with a live preview.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["cut image", "trim image", "aspect ratio", "square photo", "crop png"],
    icon: "crop",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 1,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload an image — a live preview appears.",
      "Set the crop area by numbers or use a preset (square, 16:9, 4:3, 3:2) for a centered crop.",
      "Click “Crop & Download”. Use “Reset” to start over.",
    ],
    faqs: [
      {
        q: "How do the presets work?",
        a: "Presets pick the largest possible area with that aspect ratio, centered in the image. You can then fine-tune the numbers.",
      },
      {
        q: "Can I crop outside the image?",
        a: "No — the crop is clamped to the image bounds, so every output pixel is real image data.",
      },
      {
        q: "What about the output format?",
        a: "The download keeps the original format (PNG stays PNG so transparency survives).",
      },
    ],
    relatedToolIds: ["resize-image", "compress-image", "watermark-image", "jpg-to-png"],
  },
  {
    id: "jpg-to-png",
    name: "JPG to PNG",
    description:
      "Convert JPG images to PNG — useful when you need a lossless format or wider tool compatibility.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["jpeg to png", "convert jpg", "jpg converter", "png output"],
    icon: "arrow-left-right",
    acceptedFormats: ["JPG"],
    maxFiles: 20,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more JPG images.",
      "Click “Convert to PNG”.",
      "Download the converted files — a ZIP is produced for batches.",
    ],
    faqs: [
      {
        q: "Will converting JPG to PNG improve quality?",
        a: "No — the JPEG artifacts are already baked in. PNG just prevents further loss from now on and usually makes the file larger.",
      },
      {
        q: "Can I convert many files at once?",
        a: "Yes, up to 20 files per batch; multiple results download as one ZIP.",
      },
      {
        q: "Is there a size limit?",
        a: "Each file can be up to 30 MB, which covers most photos.",
      },
    ],
    relatedToolIds: ["png-to-jpg", "webp-converter", "compress-image", "resize-image"],
  },
  {
    id: "png-to-jpg",
    name: "PNG to JPG",
    description:
      "Convert PNG images to JPG with a quality slider and a background color for transparent areas.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["convert png", "png converter", "jpeg output", "remove transparency"],
    icon: "arrow-left-right",
    acceptedFormats: ["PNG"],
    maxFiles: 20,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more PNG images.",
      "Pick the JPG quality and the background color used where the PNG is transparent.",
      "Click “Convert to JPG” and download.",
    ],
    faqs: [
      {
        q: "What happens to transparency?",
        a: "JPG has no transparency, so transparent pixels are filled with your chosen background color (white by default).",
      },
      {
        q: "Why is the JPG smaller than my PNG?",
        a: "JPG's lossy compression is efficient for photographs. For screenshots and flat graphics the savings may be small.",
      },
      {
        q: "Which quality should I choose?",
        a: "90 keeps near-identical appearance; 75-80 is a strong default for the web.",
      },
    ],
    relatedToolIds: ["jpg-to-png", "webp-converter", "compress-image", "resize-image"],
  },
  {
    id: "webp-converter",
    name: "WebP Converter",
    description:
      "Convert images to modern WebP for smaller files, or from WebP to JPG/PNG when you need classic formats.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["convert webp", "to webp", "from webp", "webp to jpg", "webp to png", "png to webp"],
    icon: "arrow-left-right",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 20,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload your images.",
      "Choose the output: to WebP (with quality slider), or from WebP to JPG/PNG.",
      "Click “Convert” and download — batches arrive as a ZIP.",
    ],
    faqs: [
      {
        q: "Which direction do I need?",
        a: "Converting to WebP usually shrinks photos for the web by 25-35%. Converting from WebP is for older apps that don't accept WebP.",
      },
      {
        q: "Does every browser support WebP?",
        a: "All modern browsers do. Very old browsers (pre-2020) may not, which is the main reason to convert away from WebP.",
      },
      {
        q: "Is WebP lossless or lossy?",
        a: "It can be both — this tool produces lossy WebP at the quality you choose, which is right for photos.",
      },
    ],
    relatedToolIds: ["compress-image", "jpg-to-png", "png-to-jpg", "resize-image"],
  },
  {
    id: "watermark-image",
    name: "Watermark Image",
    description:
      "Add a text watermark over your images with control over position, size, color and opacity.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["text watermark", "stamp image", "copyright photo", "protect images", "overlay text"],
    icon: "stamp",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 20,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload one or more images.",
      "Type the watermark text and choose position, size, color and opacity.",
      "Click “Add Watermark” and download the protected images.",
    ],
    faqs: [
      {
        q: "Is the watermark removable?",
        a: "A visible watermark over image content is a deterrent, not a guarantee — determined editors can retouch it away.",
      },
      {
        q: "Which position should I pick?",
        a: "Center is hardest to crop out; corners are less intrusive. Raise opacity for stronger protection.",
      },
      {
        q: "Can I watermark a batch with different sizes?",
        a: "Yes — the watermark scales relative to each image's dimensions, so proportions stay consistent across the batch.",
      },
    ],
    relatedToolIds: ["compress-image", "resize-image", "crop-image", "jpg-to-pdf"],
  },

  {
    id: "heic-to-jpg",
    name: "HEIC to JPG",
    description:
      "Convert iPhone HEIC photos to universal JPG entirely on your device — multi-image HEICs become multi-page output.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["heic to jpg", "heic converter", "iphone photo converter", "heif to jpeg", "open heic"],
    icon: "arrow-left-right",
    acceptedFormats: ["HEIC", "HEIF"],
    maxFiles: 10,
    maxFileSizeMb: 50,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop .heic or .heif files (iPhone photos welcome).",
      "Pick the JPG quality.",
      "Download universal JPGs — several images inside one file come out as separate JPGs.",
    ],
    faqs: [
      {
        q: "Why does every converter want to upload my HEICs?",
        a: "HEIC decoding traditionally needs a server — this tool ships a WebAssembly HEIF engine instead, so your photos stay on your device.",
      },
      {
        q: "What is HEIC?",
        a: "The High Efficiency Image Container — Apple's default photo format since iOS 11. Great compression, poor support outside Apple platforms.",
      },
      {
        q: "The engine is 3 MB — why?",
        a: "It's the full libheif codec compiled to WebAssembly, loaded once per browser session and cached after that.",
      },
    ],
    relatedToolIds: ["jpg-to-png", "png-to-jpg", "compress-image", "webp-converter"],
  },

  {
    id: "favicon-generator",
    name: "Favicon Generator",
    description:
      "Turn one image into a complete favicon pack — nine PNG sizes, a real multi-resolution .ico, and the HTML snippet.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["favicon generator", "create favicon", "ico converter", "website icon", "apple touch icon"],
    icon: "app-window",
    acceptedFormats: ["PNG", "JPG", "WebP"],
    maxFiles: 1,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Upload a square-ish image (PNG or JPG).",
      "Click “Generate Favicon Pack” — sizes are center-cropped automatically.",
      "Download the ZIP: PNGs, favicon.ico and a ready-to-paste HTML snippet.",
    ],
    faqs: [
      {
        q: "Which sizes are generated?",
        a: "16, 32, 48, 64, 128, 180, 192, 256 and 512 px PNGs; the .ico packs 16/32/48. The 180 px file doubles as the apple-touch-icon.",
      },
      {
        q: "Does the .ico really work everywhere?",
        a: "Yes — it's a genuine multi-resolution ICO (PNG-compressed entries, the modern standard), verified by a parser in the unit tests.",
      },
      {
        q: "Non-square images?",
        a: "They're center-cropped to a square before resizing, so nothing gets stretched.",
      },
    ],
    relatedToolIds: ["resize-image", "compress-image", "watermark-image", "crop-image"],
  },

  // --------------------------------------------------------------- Text
  {
    id: "word-counter",
    name: "Word Counter",
    description:
      "Count words, characters, sentences and paragraphs, with reading time and top keywords — updated live as you type.",
    category: "text",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["character count", "letter count", "sentence counter", "reading time", "text statistics"],
    icon: "type",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote:
      "This tool runs entirely in your browser — your text is never sent anywhere.",
    howTo: [
      "Type or paste your text into the box.",
      "Watch the counts update live as you write.",
      "Review reading time and the most frequent keywords for a quick sense of focus.",
    ],
    faqs: [
      {
        q: "How is reading time calculated?",
        a: "At an average of 200 words per minute for reading and 130 for speaking — the same convention most editors use.",
      },
      {
        q: "What counts as a sentence or paragraph?",
        a: "Sentences end with ., ! or ?; paragraphs are separated by blank lines.",
      },
      {
        q: "Is there a text length limit?",
        a: "The counter comfortably handles book-length text (hundreds of thousands of words) in the browser.",
      },
    ],
    relatedToolIds: ["text-case-converter", "json-formatter", "qr-code-generator", "password-generator"],
  },
  {
    id: "text-case-converter",
    name: "Text Case Converter",
    description:
      "Switch text between UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case and more.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["uppercase", "lowercase", "capitalize", "title case", "camelcase", "snake case", "kebab case"],
    icon: "case-sensitive",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote:
      "This tool runs entirely in your browser — your text is never sent anywhere.",
    howTo: [
      "Paste your text into the input area.",
      "Click the case style you want — the converted text appears instantly.",
      "Copy the result or save it as a .txt file — either is ready to use.",
    ],
    faqs: [
      {
        q: "What's the difference between Title Case and Sentence case?",
        a: "Title Case Capitalizes Every Word; sentence case only capitalizes the first letter of each sentence.",
      },
      {
        q: "When would I use snake_case or kebab-case?",
        a: "snake_case is common in programming variable names; kebab-case is used in URLs, CSS classes and file names.",
      },
      {
        q: "Will my line breaks be kept?",
        a: "Yes — line breaks are preserved in every conversion.",
      },
    ],
    relatedToolIds: ["word-counter", "json-formatter", "qr-code-generator", "password-generator"],
  },

  {
    id: "image-to-text",
    name: "Image to Text (OCR)",
    description:
      "Lift text out of screenshots and photos with on-device OCR — the engine loads once, then everything runs locally.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["ocr", "image to text", "screenshot text", "extract text from image", "photo to text"],
    icon: "scan-text",
    acceptedFormats: ["PNG", "JPG", "WebP", "BMP"],
    maxFiles: 10,
    maxFileSizeMb: 20,
    output: "file",
    privacyNote:
      "OCR runs locally in your browser. The engine itself downloads once from a CDN on first use — your images never leave your device.",
    howTo: [
      "Drop screenshots or photos containing text (up to 10).",
      "Click “Extract Text” — the first run fetches the OCR engine once.",
      "Read the preview and download .txt files per image.",
    ],
    faqs: [
      {
        q: "How accurate is it?",
        a: "Sharp screenshots and printed text come out nearly perfect; handwriting and skewed photos degrade quickly. Higher resolution and strong contrast help most.",
      },
      {
        q: "Can it read scanned PDFs?",
        a: "Indirectly — run the PDF through “PDF to JPG” first, then extract here. A direct PDF-OCR pipeline is on the roadmap.",
      },
      {
        q: "Which languages are supported?",
        a: "English ships now; more languages arrive with feedback.",
      },
    ],
    relatedToolIds: ["extract-pdf-text", "diff-checker", "pdf-to-jpg", "word-counter"],
  },
  {
    id: "diff-checker",
    name: "Diff Checker",
    description:
      "Compare two texts line by line with additions and removals highlighted — great for code, drafts and configs.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["text diff", "compare text", "difference checker", "file compare online", "line diff"],
    icon: "git-compare",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: "This tool runs entirely in your browser — your text is never sent anywhere.",
    howTo: [
      "Paste the original on the left.",
      "Paste the changed version on the right.",
      "Read the highlighted differences — copy the changed version when you're done.",
    ],
    faqs: [
      {
        q: "Does it compare files directly?",
        a: "Paste their contents — the comparison is on text, which covers code, CSV, configs and prose alike.",
      },
      {
        q: "How big can the texts be?",
        a: "Documents of a few thousand lines compare instantly; very large files may need a moment.",
      },
      {
        q: "Is anything uploaded?",
        a: "No — the diff runs entirely in your browser tab.",
      },
    ],
    relatedToolIds: ["text-case-converter", "word-counter", "json-formatter", "qr-code-generator"],
  },

  // ---------------------------------------------------------- Developer
  {
    id: "json-formatter",
    name: "JSON Formatter",
    description:
      "Format, validate and minify JSON with precise error positions, indentation options and one-click copy.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["json beautifier", "json validator", "json pretty print", "json minify", "json lint"],
    icon: "braces",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 5,
    output: "text",
    privacyNote:
      "This tool runs entirely in your browser — your data is never sent anywhere.",
    howTo: [
      "Paste JSON into the editor.",
      "Click “Format” to pretty-print or “Minify” to strip whitespace.",
      "Invalid JSON shows the exact line and character of the first error.",
    ],
    faqs: [
      {
        q: "Which indentation can I choose?",
        a: "2 spaces, 4 spaces or a tab character — 2 spaces is the common default.",
      },
      {
        q: "How are errors reported?",
        a: "The parser stops at the first problem and the tool maps it to a line and character position so you can jump straight to it.",
      },
      {
        q: "Does it support JSON5 or comments?",
        a: "No — strict JSON per RFC 8259. Trailing commas and comments are reported as errors.",
      },
    ],
    relatedToolIds: ["qr-code-generator", "word-counter", "text-case-converter", "password-generator"],
  },
  {
    id: "qr-code-generator",
    name: "QR Code Generator",
    description:
      "Create QR codes for links, text or Wi-Fi strings with adjustable size, colors and error correction — download as PNG.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["qr code", "qrcode", "qr maker", "barcode", "qr png"],
    icon: "qr-code",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote:
      "This tool runs entirely in your browser — the codes are generated on your device.",
    howTo: [
      "Enter the text or URL the QR code should contain.",
      "Tune size, colors, quiet-zone margin and error-correction level.",
      "Download the PNG — it's ready for print or the web.",
    ],
    faqs: [
      {
        q: "Which error-correction level should I choose?",
        a: "M is the balanced default. Pick H if the code might get dirty or partially covered — it survives more damage but holds less data.",
      },
      {
        q: "How big can the content be?",
        a: "Up to roughly 2,900 characters depending on the correction level. Shorter content produces simpler, easier-to-scan codes.",
      },
      {
        q: "Do the codes expire?",
        a: "No. The content is encoded directly into the image — there is no service in the middle, so it works forever.",
      },
    ],
    relatedToolIds: ["json-formatter", "password-generator", "word-counter", "text-case-converter"],
  },

  {
    id: "jwt-decoder",
    name: "JWT Decoder",
    description:
      "Decode JSON Web Tokens — inspect the header, every claim, and see at a glance whether the token is expired.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["decode jwt", "json web token", "inspect token", "jwt payload", "jwt expiry"],
    icon: "file-json",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste the JWT.",
      "Read the header, claims and lifetime notes.",
      "Copy any value you need — nothing is sent anywhere.",
    ],
    faqs: [
      {
        q: "Are signatures verified?",
        a: "No — this decodes and explains tokens. A valid-looking decode proves nothing about authenticity; verify with the issuing service.",
      },
      {
        q: "Why does it say the token is expired?",
        a: "The exp claim is a Unix timestamp; the tool converts it and compares to your clock. Expired tokens should be refreshed.",
      },
      {
        q: "What algorithms show up in the header?",
        a: "Typically HS256 or RS256, plus the token type. If alg is none, treat the token as insecure.",
      },
    ],
    relatedToolIds: ["json-formatter", "base64-tool", "timestamp-converter", "hash-generator"],
  },

  {
    id: "base64-tool",
    name: "Base64 Encode / Decode",
    description:
      "Convert text to Base64 and back, with URL-safe alphabet support — handles Unicode correctly.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["base64 encode", "base64 decode", "base64url", "encode text", "decode base64"],
    icon: "binary",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Choose encode or decode.",
      "Paste your text or Base64.",
      "Copy the result — Unicode (emoji, other scripts) survives the round trip.",
    ],
    faqs: [
      {
        q: "What is the URL-safe variant?",
        a: "It swaps + and / for - and _ and drops padding, so the value can live in URLs and cookies without escaping.",
      },
      {
        q: "Why does my decoded text look broken?",
        a: "The input probably lost characters or padding — re-copy the whole Base64 string and try again.",
      },
      {
        q: "Can it decode files?",
        a: "For Base64 of files, use a dedicated file tool — this one is for text.",
      },
    ],
    relatedToolIds: ["jwt-decoder", "json-formatter", "hash-generator", "regex-tester"],
  },

  {
    id: "uuid-generator",
    name: "UUID Generator",
    description:
      "Generate random UUID v4 identifiers in bulk — uppercase, hyphen-free or braced, ready to copy.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["uuid generator", "guid generator", "random uuid", "v4 uuid", "bulk uuid"],
    icon: "fingerprint",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick how many and the formatting.",
      "Click Generate.",
      "Copy one or the whole list.",
    ],
    faqs: [
      {
        q: "What is a v4 UUID?",
        a: "A 122-bit random identifier — collisions are practically impossible even at billions of IDs.",
      },
      {
        q: "Are these safe for secrets?",
        a: "They're unpredictable identifiers, but not secrets — anything security-critical should use a password or key, not a UUID you paste around.",
      },
      {
        q: "Where do the random values come from?",
        a: "crypto.randomUUID(), the browser's cryptographic generator — computed on your device.",
      },
    ],
    relatedToolIds: ["hash-generator", "password-generator", "jwt-decoder", "json-formatter"],
  },

  {
    id: "hash-generator",
    name: "Hash Generator",
    description:
      "Compute SHA-1, SHA-256, SHA-384 and SHA-512 of any text instantly, with one-click copy.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["sha256 online", "hash text", "sha512", "sha1", "checksum text"],
    icon: "hash",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Type or paste text.",
      "All four digests update live.",
      "Copy the one you need.",
    ],
    faqs: [
      {
        q: "Which algorithm should I use?",
        a: "SHA-256 is today's default; SHA-512 for long-lived material. SHA-1 is compatibility-only and collision-broken.",
      },
      {
        q: "Why does the same text always hash the same?",
        a: "These digests are deterministic fingerprints — that's the point. Password storage needs salted slow hashes, which is a different job.",
      },
      {
        q: "Is this sent to a server?",
        a: "No — Web Crypto does the math in your tab.",
      },
    ],
    relatedToolIds: ["file-hash-verifier", "uuid-generator", "jwt-decoder", "password-generator"],
  },

  {
    id: "timestamp-converter",
    name: "Timestamp Converter",
    description:
      "Convert Unix timestamps to human dates and back — seconds or milliseconds, ISO, UTC, local and relative time.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["unix timestamp", "epoch converter", "iso date", "timestamp to date", "date to unix"],
    icon: "clock",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste a Unix timestamp or a date on either side.",
      "The converter auto-detects seconds vs milliseconds.",
      "Read every format at once, updated live.",
    ],
    faqs: [
      {
        q: "Seconds or milliseconds — how does it know?",
        a: "10-digit values are treated as seconds, 13-digit as milliseconds. Ambiguity is rare in practice.",
      },
      {
        q: "Which timezone is shown?",
        a: "Local time follows your device; UTC and ISO 8601 are always shown alongside.",
      },
      {
        q: "Does it handle negative timestamps?",
        a: "Yes — dates before 1970 work on both sides.",
      },
    ],
    relatedToolIds: ["jwt-decoder", "json-formatter", "base64-tool", "regex-tester"],
  },

  {
    id: "color-toolkit",
    name: "Color Toolkit",
    description:
      "Convert colors between HEX, RGB and HSL and check WCAG contrast between any two — with pass/fail grades.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["hex to rgb", "rgb to hsl", "color converter", "contrast checker", "wcag contrast"],
    icon: "palette",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Enter a hex color.",
      "Read the RGB and HSL equivalents.",
      "Add a second color to get the WCAG contrast ratio and grade.",
    ],
    faqs: [
      {
        q: "What do the grades mean?",
        a: "AA = 4.5:1 for normal text, AAA = 7:1, AA Large = 3:1 for big text or UI components. Fail means don't use it for text.",
      },
      {
        q: "Does it convert from RGB or HSL input?",
        a: "Input is hex; the outputs cover both other formats, and the HSL round-trip is verified in the unit tests.",
      },
      {
        q: "Why does contrast matter?",
        a: "Low contrast is the most common accessibility failure — this check catches it before users do.",
      },
    ],
    relatedToolIds: ["json-formatter", "regex-tester", "qr-code-generator", "uuid-generator"],
  },

  {
    id: "regex-tester",
    name: "Regex Tester",
    description:
      "Test regular expressions live against your text — matches highlighted inline, capture groups listed, errors explained.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["regex tester", "regexp online", "test regex", "regex matcher", "regular expression test"],
    icon: "regex",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Type a pattern and pick flags.",
      "Paste the text to match against.",
      "Matches highlight live; groups appear below.",
    ],
    faqs: [
      {
        q: "Which regex flavor is this?",
        a: "JavaScript's (same as in browsers and Node). Most patterns port to PCRE, but not all.",
      },
      {
        q: "Why does my pattern match nothing?",
        a: "Check anchors and flags — ^ $ need the m flag per line on multiline text, and . needs s to cross lines.",
      },
      {
        q: "Is there a match limit?",
        a: "The first 500 matches highlight; the groups list shows the first 20.",
      },
    ],
    relatedToolIds: ["json-formatter", "base64-tool", "diff-checker", "color-toolkit"],
  },

  {
    id: "qr-scanner",
    name: "QR Code Scanner",
    description:
      "Read QR codes from an image or your camera — links, Wi-Fi keys, plain text — decoded entirely on your device.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["qr scanner", "read qr code", "qr decoder", "scan qr from image", "camera qr"],
    icon: "scan-line",
    acceptedFormats: ["PNG", "JPG", "WebP", "GIF", "BMP"],
    maxFiles: 1,
    maxFileSizeMb: 20,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop an image containing a QR code — or click Scan with camera.",
      "Hold the code in view; camera scanning is automatic.",
      "Copy the decoded text or open the link.",
    ],
    faqs: [
      {
        q: "Which image formats work?",
        a: "PNG, JPG, WebP, GIF and BMP. Clear, well-lit codes decode best.",
      },
      {
        q: "Does the camera feed go anywhere?",
        a: "No — frames are decoded locally and never leave the page; the camera stops the moment a code is found.",
      },
      {
        q: "It can't read my code — now what?",
        a: "Try a tighter crop around the code, higher contrast, or re-screenshot at a larger size.",
      },
    ],
    relatedToolIds: ["qr-code-generator", "json-formatter", "base64-tool", "hash-generator"],
  },

  // ------------------------------------------------------------ Security
  {
    id: "password-generator",
    name: "Password Generator",
    description:
      "Generate strong random passwords with custom length and character sets, plus an entropy-based strength estimate.",
    category: "security",
    processingMode: "browser",
    status: "live",
    featured: true,
    keywords: ["random password", "secure password", "strong password", "passphrase", "password strength"],
    icon: "key-round",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote:
      "Passwords are generated locally with your browser's cryptographic random source. Nothing is transmitted or stored.",
    howTo: [
      "Choose a length and the character sets to include.",
      "Optionally exclude look-alike characters (I, l, 1, O, 0) for passwords you'll type by hand.",
      "Click “Generate” and copy — generate several at once if you need backups.",
    ],
    faqs: [
      {
        q: "What makes a password strong?",
        a: "Length and randomness. The strength meter shows entropy in bits — above 80 bits is considered very strong against offline attacks.",
      },
      {
        q: "Are these passwords safe to use?",
        a: "They're generated with crypto.getRandomValues, the browser's cryptographic random source, and never leave your device.",
      },
      {
        q: "Should I enable every character set?",
        a: "More sets add some entropy, but length matters far more. A 20-character password from three sets beats a 10-character one from four.",
      },
    ],
    relatedToolIds: ["qr-code-generator", "json-formatter", "word-counter", "text-case-converter"],
  },

  {
    id: "totp-generator",
    name: "TOTP Code Generator",
    description:
      "Turn a 2FA secret into live six-digit login codes — RFC 6238, computed locally with Web Crypto, nothing stored.",
    category: "security",
    processingMode: "browser",
    status: "live",
    keywords: ["totp", "2fa codes", "authenticator online", "one time password", "otp generator"],
    icon: "smartphone",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste the base32 secret a service shows under can't-scan / manual setup.",
      "The six-digit code appears with a countdown.",
      "Copy it into the login prompt — a next-code preview helps when you race the clock.",
    ],
    faqs: [
      {
        q: "Is this safe to use as my authenticator?",
        a: "Codes are correct RFC 6238 — but the secret isn't stored, so it's for occasional use. Your password manager or phone remains the everyday authenticator.",
      },
      {
        q: "Why does my code not work?",
        a: "Check for typos (spaces are fine) — and make sure your clock is accurate; the codes depend on exact time.",
      },
      {
        q: "What is base32?",
        a: "The A-Z and 2-7 alphabet services print for manual setup. QR codes carry the same secret inside otpauth:// URLs.",
      },
    ],
    relatedToolIds: ["password-generator", "password-auditor", "hash-generator", "file-hash-verifier"],
  },

  {
    id: "password-auditor",
    name: "Password Strength Auditor",
    description:
      "Check how strong a password really is — entropy, character classes, leaked-list hits and keyboard patterns — offline.",
    category: "security",
    processingMode: "browser",
    status: "live",
    keywords: ["password strength", "check password", "password audit", "how strong is my password", "weak password check"],
    icon: "shield-alert",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Type or paste the password (it never leaves the page).",
      "Watch the verdict, entropy and character classes update live.",
      "Fix the advice list until it reads strong — then store it in a manager.",
    ],
    faqs: [
      {
        q: "Is my password sent anywhere?",
        a: "No. All checks are offline heuristics in your tab — no network request happens.",
      },
      {
        q: "Why is a long passphrase rated well?",
        a: "Length with variety wins; the auditor measures real entropy over the characters used, not just classes.",
      },
      {
        q: "What counts as common?",
        a: "A curated list of the most-leaked passwords from public breach analyses — the ones cracking tools try first.",
      },
    ],
    relatedToolIds: ["password-generator", "totp-generator", "hash-generator", "qr-code-generator"],
  },

  {
    id: "file-hash-verifier",
    name: "File Hash Verifier",
    description:
      "Verify downloads against their published checksum — drop a file, paste the SHA-256, get a byte-for-byte verdict.",
    category: "security",
    processingMode: "browser",
    status: "live",
    keywords: ["verify checksum", "sha256 file", "file hash check", "sha256 verify", "download integrity"],
    icon: "file-check",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 500,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop the file you downloaded.",
      "Pick the algorithm the publisher used (usually SHA-256) and paste their digest.",
      "Match means the file is exactly what they shipped; mismatch means re-download.",
    ],
    faqs: [
      {
        q: "Where do I find the expected hash?",
        a: "Releases pages usually print it next to the download link — copy it exactly; colons and spaces are ignored.",
      },
      {
        q: "Why is MD5 not offered?",
        a: "Web Crypto dropped MD5 for good reason — it's broken. Publishers still on MD5 should move on.",
      },
      {
        q: "Can it hash huge files?",
        a: "Files up to 500 MB stream in chunks so the tab stays responsive.",
      },
    ],
    relatedToolIds: ["hash-generator", "password-auditor", "totp-generator", "qr-code-generator"],
  },

  {
    id: "screen-recorder",
    name: "Screen Recorder",
    description:
      "Record a tab, a window or your whole screen with optional narration — saved straight to your downloads, nothing uploaded.",
    category: "media",
    processingMode: "browser",
    status: "live",
    keywords: ["screen recorder", "record screen", "capture video", "screencast", "record tab"],
    icon: "video",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Click start and pick what to share in the browser's dialog.",
      "Narrate with your microphone if you like — the timer shows elapsed time.",
      "Stop and save the .webm, with an inline preview before you download.",
    ],
    faqs: [
      {
        q: "Which browsers support this?",
        a: "All modern Chromium and Firefox builds; Safari supports it from 13+. The share dialog decides what can be recorded.",
      },
      {
        q: "Why .webm and not .mp4?",
        a: "WebM is what browsers encode natively via MediaRecorder — no encoder downloads, no quality loss from re-wrapping. Convert if you need MP4.",
      },
      {
        q: "Where does the recording live?",
        a: "Only in this tab until you save it. Refresh and it's gone — there's no server and no temp storage.",
      },
    ],
    relatedToolIds: ["camera-scan-pdf", "qr-scanner", "image-to-text", "compress-image"],
  },
  {
    id: "audio-trimmer",
    name: "Audio Trimmer",
    description:
      "Record with your microphone or drop an audio file, trim to the good part on a real waveform, export clean WAV — all locally.",
    category: "media",
    processingMode: "browser",
    status: "live",
    keywords: ["audio trimmer", "cut audio", "trim mp3", "wav cutter", "voice recorder", "audio cutter"],
    icon: "scissors",
    acceptedFormats: ["WAV", "MP3", "OGG", "WEBM", "M4A", "FLAC", "AAC"],
    maxFiles: 1,
    maxFileSizeMb: 200,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Record with your microphone or drop an audio file (even a .webm screen recording — its audio is extracted).",
      "Drag the start/end sliders or click the waveform to set the part you keep.",
      "Preview the selection, then export it as a clean 16-bit WAV.",
    ],
    faqs: [
      {
        q: "Why does the export come out as WAV?",
        a: "WAV (16-bit PCM) is written directly from decoded samples — no encoder downloads, no quality loss from re-compression. Convert to MP3 if you need smaller files.",
      },
      {
        q: "Can it trim video?",
        a: "It extracts and trims the audio track of .webm recordings. Full video trimming needs a re-encode and is on the roadmap.",
      },
      {
        q: "How long can recordings be?",
        a: "Minutes are comfortable — decoding happens in memory, so very long files just take a moment to load.",
      },
    ],
    relatedToolIds: ["screen-recorder", "camera-scan-pdf", "qr-scanner", "compress-image"],
  },

  // ------------------------------------------- Jellykit-parity additions
  {
    id: "csv-json",
    name: "CSV & JSON Converter",
    description:
      "Convert CSV tables to JSON and JSON back to CSV, with delimiter and header options — parsed entirely in your browser.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["csv to json", "json to csv", "convert csv", "csv parser", "table converter"],
    icon: "file-json",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste a CSV table or a JSON document into the input box.",
      "Choose the direction, the CSV delimiter and whether the first CSV row is a header.",
      "Convert, then copy the result or swap it back in as the new input.",
    ],
    faqs: [
      {
        q: "What does the header option change?",
        a: "With a header, each CSV row becomes a JSON object keyed by the column names. Without it you get arrays of cells.",
      },
      {
        q: "Which delimiters are supported?",
        a: "Comma, semicolon, tab and pipe. Quoted fields, escaped quotes and line breaks inside cells are handled correctly.",
      },
      {
        q: "Is my data uploaded?",
        a: "No — parsing and conversion run in this tab with plain JavaScript.",
      },
    ],
    relatedToolIds: ["json-formatter", "url-encoder", "base64-tool", "regex-tester"],
  },
  {
    id: "url-encoder",
    name: "URL Encoder / Decoder",
    description:
      "Percent-encode text for URLs or decode an existing URL, with an option that keeps : / ? # & = intact.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["url encode", "url decode", "percent encoding", "encodeuricomponent", "query string"],
    icon: "code-2",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick Encode or Decode.",
      "Paste your text or URL.",
      "Copy the result; turn on “Keep URL structure” to leave : / ? # & = untouched while encoding.",
    ],
    faqs: [
      {
        q: "Encode vs. keep structure?",
        a: "encodeURIComponent escapes everything, including / and ?. “Keep URL structure” uses encodeURI so the URL stays usable.",
      },
      {
        q: "Why did decoding fail?",
        a: "A lone % or a broken %XX sequence is invalid. Fix or escape it and try again.",
      },
      {
        q: "Does + become a space?",
        a: "No. + is only a space in form encoding; this tool decodes percent escapes.",
      },
    ],
    relatedToolIds: ["base64-tool", "csv-json", "json-formatter", "regex-tester"],
  },
  {
    id: "css-gradient",
    name: "CSS Gradient Generator",
    description:
      "Design linear or radial CSS gradients with live preview, angle control and ready-to-paste CSS.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["css gradient", "linear gradient", "radial gradient", "background gradient", "css generator"],
    icon: "palette",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick linear or radial and set the colors (an optional middle stop adds depth).",
      "Drag the angle slider for linear gradients and watch the preview update live.",
      "Copy the generated background-image CSS into your stylesheet.",
    ],
    faqs: [
      {
        q: "Can I use more than three colors?",
        a: "This generator exposes three stops (from, middle, to) and the middle one can be disabled. Paste the CSS and add more stops by hand if you need them.",
      },
      {
        q: "What does the angle mean?",
        a: "0deg points up, 90deg right, 180deg down — the same convention as the CSS spec.",
      },
      {
        q: "Will the output work in older browsers?",
        a: "Yes, gradients are universally supported; only the color syntax is modern.",
      },
    ],
    relatedToolIds: ["color-toolkit", "favicon-generator", "json-formatter", "qr-code-generator"],
  },
  {
    id: "unit-converter",
    name: "Unit Converter",
    description:
      "Convert length, mass, temperature, data size, time and area instantly — no math needed.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["unit converter", "length converter", "weight converter", "temperature converter", "data size converter"],
    icon: "scale",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Choose a category such as length or temperature.",
      "Enter the value and pick the from and to units.",
      "Read the result, swap the units or copy it.",
    ],
    faqs: [
      {
        q: "How precise is it?",
        a: "Conversions use exact definitions (1 in = 25.4 mm, 1 lb = 0.45359237 kg) and show up to 8 decimals.",
      },
      {
        q: "What is the difference between MB and MiB?",
        a: "MB is decimal (1,000,000 bytes); MiB is binary (1,048,576 bytes). Both are in the Data size list.",
      },
      {
        q: "Is anything sent to a server?",
        a: "No, the conversion tables run locally in this tab.",
      },
    ],
    relatedToolIds: ["timestamp-converter", "color-toolkit", "hash-generator", "csv-json"],
  },
  {
    id: "zip-archiver",
    name: "ZIP Archiver",
    description:
      "Create a ZIP from any files or extract an existing archive back into individual files — locally, with a memory budget.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["zip files", "create zip", "extract zip", "unzip", "compress files"],
    icon: "layers",
    acceptedFormats: ["ZIP"],
    maxFiles: 50,
    maxFileSizeMb: 200,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Choose Create ZIP, add up to 50 files and pick a compression level.",
      "Or choose Extract ZIP and drop a single .zip archive.",
      "Download the archive, or each extracted file (or all of them as a batch).",
    ],
    faqs: [
      {
        q: "Which archive formats can be extracted?",
        a: "ZIP only. RAR, 7z and tar are not supported.",
      },
      {
        q: "Are my files uploaded?",
        a: "No. Reading, deflating and inflating all happen in this tab using fflate.",
      },
      {
        q: "Why is there a file cap?",
        a: "Extraction is capped at 300 files and a bounded expanded size so a crafted archive can't exhaust the tab's memory.",
      },
    ],
    relatedToolIds: ["compress-image", "compress-pdf", "file-hash-verifier", "favicon-generator"],
  },
  {
    id: "text-cleanup",
    name: "Text Cleanup",
    description:
      "Trim lines, collapse spaces, drop blank lines, join paragraphs and normalize smart punctuation in one pass.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["clean text", "remove extra spaces", "trim lines", "strip formatting", "text cleaner"],
    icon: "eraser",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste the messy text.",
      "Toggle the cleanups you want — extra spaces, blank lines, smart quotes, invisible characters…",
      "Copy the cleaned result.",
    ],
    faqs: [
      {
        q: "Does it remove line breaks?",
        a: "Only if you enable “Join lines into one paragraph”; otherwise each line is kept (and optionally trimmed).",
      },
      {
        q: "What are invisible characters?",
        a: "Zero-width spaces, soft hyphens and byte-order marks that sneak in when copying from the web or PDFs.",
      },
      {
        q: "Can I undo a cleanup?",
        a: "The input stays untouched in the top box, so just toggle the option off.",
      },
    ],
    relatedToolIds: ["word-counter", "text-case-converter", "diff-checker", "social-post-checker"],
  },
  {
    id: "social-post-checker",
    name: "Social Post Checker",
    description:
      "See your post's length against X, LinkedIn, Instagram, TikTok and more, organize its hashtags, and split long posts into a numbered thread.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["character counter", "tweet length", "hashtag counter", "social media limit", "post checker"],
    icon: "type",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Type or paste your post.",
      "Check the remaining characters per platform and the hashtag list.",
      "Copy the deduplicated hashtags and trim the post where it's over the limit.",
    ],
    faqs: [
      {
        q: "Are the limits exact?",
        a: "They reflect common limits and can change; counts are code points, and X counts some emoji as two.",
      },
      { q: "Does it check images?", a: "No, it checks post text only." },
      {
        q: "How are hashtags counted?",
        a: "Case-insensitively: #AI and #ai count as one tag, keeping the first spelling.",
      },
    ],
    relatedToolIds: ["word-counter", "text-cleanup", "text-case-converter", "qr-code-generator"],
  },
  {
    id: "resume-builder",
    name: "Resume Builder",
    description:
      "Fill in your details and download a clean, paginated A4 resume PDF — generated locally, no sign-up.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["resume builder", "cv maker", "resume pdf", "cv template", "resume generator"],
    icon: "pen-tool",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote:
      "Your details are used only to draw the PDF in this tab. Nothing is uploaded, stored or sent anywhere.",
    howTo: [
      "Add your name, contact details and a short summary.",
      "Fill in experience and education rows (achievements become bullet points).",
      "Generate the PDF and download it.",
    ],
    faqs: [
      {
        q: "What layout do I get?",
        a: "A single-column A4 resume with header, summary, experience, education and skills sections; it adds pages automatically when content overflows.",
      },
      {
        q: "Can I use non-English text?",
        a: "The built-in fonts cover Latin scripts (WinAnsi). Other scripts are sanitized rather than drawn as garbled glyphs.",
      },
      {
        q: "Where is my resume stored?",
        a: "Nowhere. The PDF is built in memory and offered as a download.",
      },
    ],
    relatedToolIds: ["invoice-generator", "pdf-to-word", "word-to-pdf", "merge-pdf"],
  },
  {
    id: "video-frame-capture",
    name: "Video Frame Capture",
    description:
      "Scrub a local video and save any frame as a lossless PNG thumbnail or still, with a quick info panel for duration, resolution and estimated frames.",
    category: "media",
    processingMode: "browser",
    status: "live",
    keywords: ["video frame", "extract frame", "video screenshot", "thumbnail from video", "save video frame"],
    icon: "video",
    acceptedFormats: ["MP4", "WEBM", "MOV", "M4V", "OGV"],
    maxFiles: 1,
    maxFileSizeMb: 300,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop a video file (or pick one).",
      "Play or scrub to the moment you want.",
      "Capture the frame and save it as PNG.",
    ],
    faqs: [
      {
        q: "Which formats work?",
        a: "Whatever your browser can decode — usually MP4 (H.264), WebM, MOV, M4V and OGV.",
      },
      {
        q: "Is the frame quality reduced?",
        a: "No, the frame is drawn at the video's native resolution and saved as a lossless PNG.",
      },
      {
        q: "Is my video uploaded?",
        a: "No, it is played and captured entirely in this tab.",
      },
    ],
    relatedToolIds: ["screen-recorder", "audio-trimmer", "camera-scan-pdf", "image-to-text"],
  },
  {
    id: "image-filters",
    name: "Image Filters",
    description:
      "Fifteen photo effects in one tool — grayscale, sepia, blur, sharpen, emboss, edge detection, halftone, duotone, grain and more, with a live preview.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["image filter", "photo effect", "grayscale", "sepia", "blur image", "sharpen", "emboss", "edge detection", "halftone", "duotone", "posterize", "vignette", "film grain", "hue shift", "pixelate"],
    icon: "palette",
    acceptedFormats: ["JPG", "PNG", "WebP", "BMP"],
    maxFiles: 1,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop an image (JPG, PNG, WebP or BMP).",
      "Pick an effect and tune its slider, colors or cutoff while the preview updates.",
      "Apply the filter and download the full-resolution result.",
    ],
    faqs: [
      {
        q: "Which effects are included?",
        a: "Grayscale, sepia, invert, blur, sharpen, emboss, edge detection, threshold, posterize, duotone, halftone, vignette, film grain, hue shift and pixelate.",
      },
      {
        q: "Is the preview the same as the download?",
        a: "The preview runs the exact same filter code on a downscaled copy; the download runs it at full resolution.",
      },
      {
        q: "Is my photo uploaded?",
        a: "No. Decoding, filtering and encoding all happen in this tab.",
      },
    ],
    relatedToolIds: ["compress-image", "image-transform", "crop-image", "watermark-image"],
  },
  {
    id: "image-transform",
    name: "Image Transform",
    description:
      "Rotate, flip, round the corners or circle-crop an image and add a border — export as transparent PNG.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["rotate image", "flip image", "rounded corners", "circle crop", "image border", "mirror image"],
    icon: "maximize-2",
    acceptedFormats: ["JPG", "PNG", "WebP", "BMP"],
    maxFiles: 1,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop an image.",
      "Choose a rotation, flips, a shape (rounded or circle) and an optional border.",
      "Transform and download the PNG.",
    ],
    faqs: [
      {
        q: "Why is the output PNG?",
        a: "PNG keeps the transparency that circle and rounded-corner crops create; JPG would fill the corners with a solid color.",
      },
      {
        q: "Do flips happen before or after rotation?",
        a: "Rotation is applied first, then the horizontal/vertical flips, exactly as shown in the preview.",
      },
      {
        q: "Does the border grow the canvas?",
        a: "No, the border is stroked inside the shape so the output keeps the image's dimensions.",
      },
    ],
    relatedToolIds: ["image-filters", "crop-image", "resize-image", "favicon-generator"],
  },
  {
    id: "line-tools",
    name: "Line Tools",
    description:
      "Sort, shuffle, reverse, dedupe, number or trim lines of text in one pass — a small text workbench.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["sort lines", "shuffle lines", "reverse lines", "remove duplicate lines", "remove empty lines", "number lines", "trim whitespace"],
    icon: "type",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste your lines into the input box.",
      "Choose an order (sort, shuffle, reverse) and any cleanups: dedupe, empty lines, trimming, numbering.",
      "Copy the result.",
    ],
    faqs: [
      {
        q: "In which order are operations applied?",
        a: "Trim → remove empty lines → dedupe → sort/shuffle/reverse → numbering.",
      },
      {
        q: "Is the shuffle random each time?",
        a: "It reshuffles whenever the input or options change; toggle an option to roll again.",
      },
      {
        q: "Is there a line limit?",
        a: "No hard limit beyond what your browser can hold in memory.",
      },
    ],
    relatedToolIds: ["text-cleanup", "word-counter", "diff-checker", "text-case-converter"],
  },
  {
    id: "json-toolkit",
    name: "JSON Toolkit",
    description:
      "Sort keys, flatten and unflatten, escape strings, extract a path or turn a JSON sample into TypeScript interfaces.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["json sort keys", "flatten json", "json to typescript", "json path", "json escape"],
    icon: "file-json",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste JSON (or plain text for escape/unescape) into the input.",
      "Pick an operation: sort keys, flatten, unflatten, escape, unescape, TypeScript or extract path.",
      "Run it and copy the result.",
    ],
    faqs: [
      {
        q: "What does flatten do?",
        a: "It turns nested objects and arrays into a single-level object with dot paths like user.roles.0.",
      },
      {
        q: "How does the TypeScript output work?",
        a: "It infers interfaces from the sample value. Arrays of objects become element interfaces; null and unknown shapes become null or unknown.",
      },
      {
        q: "Which path syntax does extract support?",
        a: "Both a.b[0].c and a.b.0.c work.",
      },
    ],
    relatedToolIds: ["json-formatter", "csv-json", "jwt-decoder", "regex-tester"],
  },
  {
    id: "encoding-converter",
    name: "Encoding Converter",
    description:
      "Translate text to and from Base32, hex, binary, octal, ASCII codes, Unicode escapes, HTML entities, Morse and ROT13.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["base32", "hex encoder", "binary converter", "unicode escape", "html entities", "morse code", "rot13", "ascii codes"],
    icon: "binary",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick an encoding (hex, binary, Morse…) and Encode or Decode.",
      "Paste the text or encoded value.",
      "Copy the live result.",
    ],
    faqs: [
      {
        q: "Which encodings are supported?",
        a: "Base32, hexadecimal, binary, octal, decimal ASCII codes, Unicode escapes, HTML entities, Morse code and ROT13.",
      },
      {
        q: "Why did decoding fail?",
        a: "The input contains characters that aren't valid for that encoding (for example a non-hex digit or an out-of-range ASCII code).",
      },
      {
        q: "Is text UTF-8 aware?",
        a: "Yes, text is converted through UTF-8 bytes, so accents and emoji survive the round trip.",
      },
    ],
    relatedToolIds: ["base64-tool", "text-case-converter", "hash-generator", "json-formatter"],
  },
  {
    id: "css-generators",
    name: "CSS Generators",
    description:
      "Build box and text shadows, border radii, fluid clamp() sizes, px↔rem values and aspect ratios with live preview.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["box shadow generator", "text shadow", "border radius", "clamp generator", "px to rem", "aspect ratio"],
    icon: "layout-grid",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Choose a generator: shadow, text shadow, radius, clamp, px↔rem or aspect ratio.",
      "Drag the controls and watch the preview.",
      "Copy the generated CSS.",
    ],
    faqs: [
      {
        q: "What is clamp() good for?",
        a: "Fluid type and spacing: the value is bounded between a minimum and maximum but scales with the viewport in between.",
      },
      {
        q: "What aspect ratio will it output?",
        a: "The reduced fraction, e.g. 1920×1080 becomes aspect-ratio: 16 / 9.",
      },
      {
        q: "Does it work offline?",
        a: "Yes, the generators are pure math in this tab.",
      },
    ],
    relatedToolIds: ["css-gradient", "color-toolkit", "favicon-generator", "json-formatter"],
  },
  {
    id: "network-toolkit",
    name: "Network Toolkit",
    description:
      "Inspect CIDR blocks, convert IPv4 addresses and split subnets without reaching for a terminal.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["cidr calculator", "subnet calculator", "ipv4 converter", "ip to integer", "network address", "netmask"],
    icon: "code-2",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Enter an IPv4 address, with a /prefix if you like.",
      "Pick CIDR info, IP converter or split subnet.",
      "Copy the result.",
    ],
    faqs: [
      {
        q: "How are usable hosts counted?",
        a: "Total addresses minus network and broadcast, except /31 (2 hosts) and /32 (1 address).",
      },
      {
        q: "How many subnets can I split into?",
        a: "Up to 256 at a time, with a new prefix between the current one and /32.",
      },
      {
        q: "Is IPv6 supported?",
        a: "Not yet — this toolkit is IPv4 only.",
      },
    ],
    relatedToolIds: ["hash-generator", "regex-tester", "timestamp-converter", "json-formatter"],
  },
  {
    id: "image-inspector",
    name: "Image Inspector",
    description:
      "See an image's exact dimensions, aspect ratio, file facts, transparency, average color and dominant palette.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["image dimensions", "image palette", "color extractor", "average color", "image metadata", "aspect ratio"],
    icon: "info",
    acceptedFormats: ["JPG", "PNG", "WebP", "BMP", "GIF"],
    maxFiles: 1,
    maxFileSizeMb: 50,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop an image (JPG, PNG, WebP, BMP or GIF).",
      "Read the exact dimensions, file facts and transparency.",
      "Use the dominant palette and average color for design work.",
    ],
    faqs: [
      {
        q: "Why don't the palette numbers match every pixel?",
        a: "Palette and transparency are sampled from a version scaled to at most 1200px so huge photos stay fast and memory-safe; dimensions are exact.",
      },
      {
        q: "Does it remove metadata?",
        a: "No, it only reads what the browser exposes. The image is never uploaded or modified.",
      },
      {
        q: "What does GIF report?",
        a: "The first frame's dimensions and a sampled palette across the decoded frame.",
      },
    ],
    relatedToolIds: ["image-filters", "compress-image", "color-toolkit", "favicon-generator"],
  },
  {
    id: "calculator-workbench",
    name: "Calculator Workbench",
    description:
      "Percentages, statistics, BMI, tips, discounts, VAT, compound interest, loan payments, unit price, profit margin, markup, break-even and ROAS in one place.",
    category: "utility",
    processingMode: "browser",
    status: "live",
    keywords: ["percentage calculator", "average calculator", "bmi calculator", "tip calculator", "vat calculator", "compound interest", "loan calculator", "unit price"],
    icon: "scale",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a calculator from the list.",
      "Type your numbers.",
      "Read the live result.",
    ],
    faqs: [
      {
        q: "Which calculators are included?",
        a: "Percentage of a value, percentage change, average and standard deviation, BMI, tip, discount, VAT, compound interest, loan payments and unit price.",
      },
      {
        q: "Is my data stored?",
        a: "No. The numbers stay in this tab and are gone when you close it.",
      },
      {
        q: "Are the financial results exact?",
        a: "They are standard formulas with floating-point math; they are estimates, not financial advice.",
      },
    ],
    relatedToolIds: ["unit-converter", "json-formatter", "text-cleanup", "timestamp-converter"],
  },
  {
    id: "random-generator",
    name: "Random Generator",
    description:
      "Roll numbers, strings, colors, dice or a pick from a list with cryptographically strong randomness.",
    category: "utility",
    processingMode: "browser",
    status: "live",
    keywords: ["random number", "random string", "random color", "dice roller", "random picker"],
    icon: "hash",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a mode: number, string, color, pick from a list or dice.",
      "Set the range, length or options.",
      "Generate again until you like the result, then copy it.",
    ],
    faqs: [
      {
        q: "Is the randomness secure?",
        a: "The browser UI draws from crypto.getRandomValues, the same source used for passwords.",
      },
      {
        q: "Can I reproduce a result?",
        a: "No — each generate uses fresh entropy. The pure core accepts an injectable source, which is how the tests stay deterministic.",
      },
      {
        q: "Is anything sent to a server?",
        a: "No, every value is generated in this tab.",
      },
    ],
    relatedToolIds: ["password-generator", "uuid-generator", "calculator-workbench", "color-toolkit"],
  },
  {
    id: "date-time-toolkit",
    name: "Date & Time Toolkit",
    description:
      "Calculate age, the difference between dates, add or subtract days and count working days.",
    category: "utility",
    processingMode: "browser",
    status: "live",
    keywords: ["age calculator", "date difference", "add days", "working days", "date calculator", "leap year"],
    icon: "clock",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a mode: age, date difference, add/subtract days or working days.",
      "Choose the dates (and the day count when adding).",
      "Read the result cards.",
    ],
    faqs: [
      {
        q: "How are dates handled?",
        a: "As date-only values in UTC, so results don't shift by timezone or daylight saving.",
      },
      {
        q: "Are weekends included in working days?",
        a: "No, working days counts Monday to Friday: start-inclusive, end-exclusive.",
      },
      {
        q: "Is the age exact?",
        a: "Yes: calendar years, months and days, plus total days.",
      },
    ],
    relatedToolIds: ["timestamp-converter", "calculator-workbench", "random-generator", "unit-converter"],
  },
  {
    id: "image-layout",
    name: "Image Layout",
    description:
      "Stitch images vertically or horizontally, build a contact-sheet grid, or split one image into cells — all on canvas.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["stitch images", "combine images", "contact sheet", "image grid", "split image", "screenshot stitch"],
    icon: "layout-grid",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 20,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop one or more images.",
      "Pick Stitch (vertical/horizontal), Grid or Split and tune the gaps and colors.",
      "Preview the result, then process and download the PNG(s).",
    ],
    faqs: [
      {
        q: "What is the Grid mode for?",
        a: "A contact sheet: every image in a column-aligned grid, handy for overviews and mood boards.",
      },
      {
        q: "How does Split name its outputs?",
        a: "One PNG per cell, named like photo-r1-c1.png, batched in the results panel.",
      },
      {
        q: "Is anything uploaded?",
        a: "No, all composition happens on a canvas in this tab.",
      },
    ],
    relatedToolIds: ["image-filters", "image-transform", "image-inspector", "merge-pdf"],
  },
  {
    id: "color-studio",
    name: "Color Studio",
    description:
      "Check WCAG contrast, build harmonious palettes and simulate color blindness on any color.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["contrast checker", "wcag", "color palette generator", "color blindness simulator", "accessible colors"],
    icon: "palette",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a mode: contrast, palette or color blindness.",
      "Choose the colors (or a base color and scheme).",
      "Copy the ratio, grade, palette hex values or simulated color.",
    ],
    faqs: [
      {
        q: "What do the WCAG grades mean?",
        a: "AA needs 4.5:1 for normal text (3:1 for large), AAA needs 7:1 (4.5:1 large). The badges follow those thresholds.",
      },
      {
        q: "How accurate is the color-blindness simulation?",
        a: "It projects colors through standard LMS cone matrices for protanopia, deuteranopia and tritanopia, plus a luminance grayscale for achromatopsia. It is an approximation, not a medical diagnosis.",
      },
      {
        q: "Are palettes random?",
        a: "No, they are derived from your base color by hue rotation and a lightness ramp, so the same input always gives the same palette.",
      },
    ],
    relatedToolIds: ["color-toolkit", "css-generators", "css-gradient", "image-inspector"],
  },
  {
    id: "text-workbench",
    name: "Text Workbench",
    description:
      "Extract emails, URLs, numbers and hashtags, run find & replace, spot duplicates and analyze any text.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["extract emails", "extract urls", "find and replace", "duplicate words", "text analyzer", "regex replace"],
    icon: "scan-text",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a mode: extract, find & replace, duplicates or analyze.",
      "Paste the text and adjust the options.",
      "Copy the matches, the replaced text or the stats.",
    ],
    faqs: [
      {
        q: "What can it extract?",
        a: "Emails, URLs, numbers, phone numbers, hashtags, mentions and dates.",
      },
      {
        q: "Does find & replace support regex?",
        a: "Yes, with an optional case-sensitive toggle. An invalid pattern shows a friendly error instead of breaking.",
      },
      {
        q: "Is my text stored?",
        a: "No, it stays in the tab and is never sent anywhere.",
      },
    ],
    relatedToolIds: ["text-cleanup", "line-tools", "word-counter", "regex-tester"],
  },
  {
    id: "markup-formatter",
    name: "Markup Formatter",
    description:
      "Format or minify SQL, XML, HTML and CSS with a dependency-free, string-aware formatter.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["sql formatter", "xml formatter", "html formatter", "css formatter", "minify css", "minify sql"],
    icon: "braces",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick SQL, XML, HTML or CSS.",
      "Paste your markup.",
      "Hit Format or Minify, then copy the result.",
    ],
    faqs: [
      {
        q: "Does it understand quoted strings?",
        a: "Yes: keywords, braces and semicolons inside strings, identifiers and comments are left untouched.",
      },
      {
        q: "Why does XML formatting fail?",
        a: "XML is strict; unbalanced tags are reported instead of guessing. HTML is formatted leniently.",
      },
      {
        q: "Is my code uploaded?",
        a: "No, everything is parsed in this tab.",
      },
    ],
    relatedToolIds: ["json-formatter", "json-toolkit", "css-generators", "regex-tester"],
  },
  {
    id: "social-image-maker",
    name: "Social Image Maker",
    description:
      "Turn a title and subtitle into ready-sized Instagram, X, LinkedIn, YouTube or Open Graph images - platform presets, gradients and text layout.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["og image maker", "instagram post image", "youtube thumbnail", "social media image", "linkedin post image", "x post image"],
    icon: "image-plus",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 1,
    maxFileSizeMb: 30,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a platform preset (it sets the exact pixel size).",
      "Type a title and subtitle, choose colors, a gradient or a background image.",
      "Watch the preview update, then download the PNG.",
    ],
    faqs: [
      {
        q: "Which sizes are included?",
        a: "Instagram post and story, X post, LinkedIn post, YouTube thumbnail and Open Graph 1200×630.",
      },
      {
        q: "Can I use my own background?",
        a: "Yes, drop a JPG/PNG/WebP; it is drawn cover-style behind the text (with an optional overlay).",
      },
      {
        q: "Is the export the same as the preview?",
        a: "Yes: the preview scales the exact same drawing routine used for the full-resolution PNG.",
      },
    ],
    relatedToolIds: ["favicon-generator", "image-layout", "image-transform", "qr-code-generator"],
  },
  {
    id: "math-toolkit",
    name: "Math Toolkit",
    description:
      "Primes and factorization, GCD/LCM, factorials, quadratic equations, ratios, percent difference, logs and number-to-words.",
    category: "utility",
    processingMode: "browser",
    status: "live",
    keywords: ["prime checker", "prime factorization", "gcd lcm", "factorial calculator", "quadratic solver", "ratio calculator", "percent difference", "number to words"],
    icon: "scale",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a mode from the list.",
      "Type the numbers.",
      "Read the live result.",
    ],
    faqs: [
      {
        q: "How big can the numbers be?",
        a: "Factorials are exact BigInts up to 1000!, number-to-words covers 0 to 999,999,999, and primes are reliable for the safe integer range.",
      },
      {
        q: "Why does the quadratic solver show no roots?",
        a: "When the discriminant is negative there are no real roots; it shows the discriminant so you can see why.",
      },
      {
        q: "Is anything sent to a server?",
        a: "No, all math runs in this tab.",
      },
    ],
    relatedToolIds: ["calculator-workbench", "unit-converter", "random-generator", "timestamp-converter"],
  },
  {
    id: "file-inspector",
    name: "File Inspector",
    description:
      "Drop up to 50 files to see their kinds, sizes, modified dates and SHA-256 hashes — with duplicate files grouped automatically.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["file info", "file type detector", "sha256", "duplicate files", "file size analyzer", "checksum"],
    icon: "fingerprint",
    acceptedFormats: ["Any file"],
    maxFiles: 50,
    maxFileSizeMb: 500,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop a batch of files (any type).",
      "Press Inspect files to compute their SHA-256 hashes.",
      "Read the table: kinds, sizes, dates, hashes and duplicate groups.",
    ],
    faqs: [
      {
        q: "How are duplicates detected?",
        a: "Files are grouped by SHA-256 hash plus size, so only byte-identical files group together.",
      },
      {
        q: "Are my files uploaded?",
        a: "No, they are read in this tab and hashed with the browser's own crypto API.",
      },
      {
        q: "Is there a size limit?",
        a: "500 MB per file, and the shared queue caps the batch at 500 MB in memory.",
      },
    ],
    relatedToolIds: ["file-hash-verifier", "hash-generator", "zip-archiver", "image-inspector"],
  },
  {
    id: "time-tools",
    name: "Time Tools",
    description:
      "A stopwatch with laps, a countdown timer with a beep, a pomodoro cycle tracker and a live world clock - all in one tab.",
    category: "utility",
    processingMode: "browser",
    status: "live",
    keywords: ["stopwatch", "countdown timer", "pomodoro", "lap timer", "focus timer"],
    icon: "clock",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick stopwatch, countdown or pomodoro.",
      "Start the clock (laps and pause work in stopwatch mode).",
      "Reset when you're done — nothing is stored.",
    ],
    faqs: [
      {
        q: "Does it keep running if I switch modes?",
        a: "Each timer keeps its own state while this page stays open, so switching modes preserves them.",
      },
      {
        q: "Why is there no sound on the countdown?",
        a: "The beep uses WebAudio and browsers only allow it after a click, so it plays only if you started the timer yourself and your volume is up.",
      },
      {
        q: "Is my timing data saved?",
        a: "No, laps and cycles live in the tab and vanish when you close it.",
      },
    ],
    relatedToolIds: ["date-time-toolkit", "calculator-workbench", "random-generator", "audio-trimmer"],
  },
  {
    id: "audio-lab",
    name: "Audio Lab",
    description:
      "Reverse, speed up, fade, normalize, change volume or join audio files, inspect a waveform, or synthesize tones and noise - and export clean WAV.",
    category: "media",
    processingMode: "browser",
    status: "live",
    keywords: ["reverse audio", "change audio speed", "fade audio", "normalize audio", "join audio", "volume changer"],
    icon: "arrow-left-right",
    acceptedFormats: ["WAV", "MP3", "OGG", "WEBM", "M4A", "AAC", "FLAC"],
    maxFiles: 6,
    maxFileSizeMb: 200,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop an audio file (or several for Join).",
      "Pick a mode and tune its setting.",
      "Export the processed WAV.",
    ],
    faqs: [
      {
        q: "Why WAV output?",
        a: "It is written losslessly from the decoded samples with no encoder download; convert it afterwards if you need MP3.",
      },
      {
        q: "What does Normalize do?",
        a: "It scales the audio so its loudest peak sits at full scale, without clipping.",
      },
      {
        q: "Is my audio uploaded?",
        a: "No, decoding and processing happen in this tab.",
      },
    ],
    relatedToolIds: ["audio-trimmer", "screen-recorder", "video-frame-capture", "time-tools"],
  },
  {
    id: "svg-toolkit",
    name: "SVG Toolkit",
    description:
      "Inspect, optimize and minify SVG markup, then render it to PNG at any size.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["svg optimizer", "svg minifier", "svg to png", "svg inspector", "viewbox"],
    icon: "pen-tool",
    acceptedFormats: ["SVG"],
    maxFiles: 1,
    maxFileSizeMb: 10,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste SVG markup or drop a .svg file.",
      "Read the info cards and copy the optimized or minified markup.",
      "Set a size and download a PNG render.",
    ],
    faqs: [
      {
        q: "Is the optimized SVG safe to use?",
        a: "It only removes comments, metadata and editor-specific attributes; paths, text and styles stay intact.",
      },
      {
        q: "Why is my SVG not detected?",
        a: "The input must contain an <svg> root element.",
      },
      {
        q: "Does rendering upload anything?",
        a: "No, the SVG is drawn on a canvas in this tab.",
      },
    ],
    relatedToolIds: ["image-transform", "image-filters", "markup-formatter", "favicon-generator"],
  },
  {
    id: "css-style-generators",
    name: "CSS Style Generators",
    description:
      "Dial in glassmorphism, neumorphism, neo-brutalism and repeating background patterns with live preview.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["glassmorphism generator", "neumorphism generator", "neo brutalism", "css pattern generator", "background pattern"],
    icon: "layers",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a style: glassmorphism, neumorphism, neo-brutalism or pattern.",
      "Adjust the sliders and colors while the preview updates.",
      "Copy the generated CSS.",
    ],
    faqs: [
      {
        q: "Why do neumorphism shadows need a matching background?",
        a: "The effect is two shadows (light and dark) around the same base color; the generator includes the background so it works out of the box.",
      },
      {
        q: "How do the patterns work?",
        a: "They are pure CSS gradients (repeating-linear-gradient, radial-gradient) with a matching background-size.",
      },
      {
        q: "Can I use this with Tailwind?",
        a: "Yes, paste the declarations into arbitrary properties like [box-shadow:...] or into a custom class.",
      },
    ],
    relatedToolIds: ["css-generators", "css-gradient", "color-studio", "markup-formatter"],
  },
  {
    id: "qr-codes",
    name: "QR Codes",
    description:
      "Generate QR codes for WiFi, contact cards, email, SMS, phone numbers, locations or plain text.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["wifi qr", "vcard qr", "contact qr code", "email qr", "sms qr", "location qr"],
    icon: "qr-code",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick what the code should contain (WiFi, vCard, email…).",
      "Fill in the fields and watch the payload and preview update.",
      "Tune size, error correction and colors, then download the PNG.",
    ],
    faqs: [
      {
        q: "Does the WiFi QR work on iPhone?",
        a: "iOS 11+ reads WIFI: payloads from the camera app; Android camera support depends on the vendor.",
      },
      {
        q: "Why do the colors matter?",
        a: "QR scanners need strong contrast between the foreground and background; dark-on-light is safest.",
      },
      {
        q: "What is error correction?",
        a: "Redundant data that lets a code still scan when partly damaged or covered by a logo: H is strongest but fits less data.",
      },
    ],
    relatedToolIds: ["qr-code-generator", "qr-scanner", "social-image-maker", "color-studio"],
  },
  {
    id: "markdown-converter",
    name: "Markdown Converter",
    description:
      "Convert Markdown to safe HTML and back, build a table of contents or pull every link out of a document.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["markdown to html", "html to markdown", "markdown toc", "extract links", "markdown preview"],
    icon: "book-open",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a mode: MD → HTML, HTML → MD, table of contents or links.",
      "Paste the document.",
      "Copy the converted text, the heading list or the extracted links.",
    ],
    faqs: [
      {
        q: "Is the HTML output safe to embed?",
        a: "Raw HTML in the Markdown is escaped, and javascript:/data: link targets are neutralized, so the output is safe to inspect or publish.",
      },
      {
        q: "Are headings inside code blocks in the TOC?",
        a: "No, fenced code is skipped when scanning for headings and links.",
      },
      {
        q: "Does it render a live preview?",
        a: "No: this tool converts text and never injects your HTML into the page, which keeps it safe by design.",
      },
    ],
    relatedToolIds: ["markup-formatter", "text-workbench", "json-formatter", "regex-tester"],
  },
  {
    id: "barcode-generator",
    name: "Barcode Generator",
    description:
      "Generate Code 39, EAN-13 and UPC-A barcodes with correct check digits, then download them as PNG.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["barcode generator", "ean 13", "upc a", "code 39", "product barcode"],
    icon: "scan-line",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a symbology: Code 39, EAN-13 or UPC-A.",
      "Type the value (12 digits for EAN-13 without the check digit, 11 for UPC-A).",
      "Tune the bars and download the PNG.",
    ],
    faqs: [
      {
        q: "What are check digits?",
        a: "A final digit computed from the others that makes scanning errors detectable. The tool calculates it for you, or verifies it if you typed 13 digits.",
      },
      {
        q: "Where are EAN-13 barcodes used?",
        a: "Retail products: EAN-13 globally, UPC-A mostly in North America (UPC-A is EAN-13 with a leading zero).",
      },
      {
        q: "Will the PNG scan?",
        a: "Keep dark bars on a light background, a bar width of at least 2px and the quiet zones intact.",
      },
    ],
    relatedToolIds: ["qr-codes", "qr-code-generator", "qr-scanner", "social-image-maker"],
  },
  {
    id: "encryption-vault",
    name: "Encryption Vault",
    description:
      "Encrypt or decrypt text and files with AES-256-GCM and a password — the key is derived in your browser.",
    category: "security",
    processingMode: "browser",
    status: "live",
    keywords: ["encrypt text", "decrypt text", "encrypt file", "aes encryption", "password protected file"],
    icon: "lock",
    acceptedFormats: ["Any file", "OMNI"],
    maxFiles: 1,
    maxFileSizeMb: 200,
    output: "file",
    privacyNote:
      "Encryption and decryption happen in this tab with the Web Crypto API. Your files and password are never sent anywhere or stored.",
    howTo: [
      "Choose Encrypt or Decrypt, then Text or File.",
      "Enter the content and a password (it is never stored).",
      "Download the .omni result, or the decrypted original.",
    ],
    faqs: [
      {
        q: "What encryption is used?",
        a: "AES-256-GCM with a key derived from your password via PBKDF2-SHA-256 (310,000 iterations) and a random salt and IV per payload.",
      },
      {
        q: "Can I recover a forgotten password?",
        a: "No. There is no backdoor and no stored key — without the password the data stays encrypted.",
      },
      {
        q: "How do I know the file wasn't tampered with?",
        a: "GCM authenticates the ciphertext: decryption fails if even one byte changed or the password is wrong.",
      },
    ],
    relatedToolIds: ["password-generator", "file-hash-verifier", "zip-archiver", "password-auditor"],
  },
  {
    id: "developer-reference",
    name: "Developer Reference",
    description:
      "Look up HTTP statuses and MIME types, convert chmod, parse semver and describe cron expressions.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["http status codes", "mime types", "chmod calculator", "semver parser", "cron helper"],
    icon: "book-open",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a reference: HTTP status, MIME, chmod, semver or cron.",
      "Search or type a value.",
      "Read the explanation or parsed result.",
    ],
    faqs: [
      {
        q: "Where do the tables come from?",
        a: "They are standard IANA/HTTP registries and the classic chmod semantics, bundled as plain data.",
      },
      {
        q: "What cron syntax is supported?",
        a: "The five-field form with *, numbers, lists, ranges and */n steps.",
      },
      {
        q: "Is anything queried online?",
        a: "No, every lookup is local.",
      },
    ],
    relatedToolIds: ["timestamp-converter", "network-toolkit", "encoding-converter", "markup-formatter"],
  },
  {
    id: "text-styler",
    name: "Text Styler",
    description:
      "Turn plain text into bold, italic, bubble, small-caps and other Unicode styles, plus slugs, Roman numerals and smart quotes.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["fancy text generator", "bold text", "slug generator", "roman numerals", "smart quotes", "small caps"],
    icon: "case-sensitive",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste or type your text.",
      "Pick a style from the list or a converter.",
      "Copy the variant you like.",
    ],
    faqs: [
      {
        q: "Where can I use styled text?",
        a: "Anywhere Unicode is accepted (social posts, chat, docs). Some systems use their own fonts and may ignore the styling.",
      },
      {
        q: "Why do some characters stay plain?",
        a: "Unicode only defines styled variants for certain alphabets; unsupported letters are left unchanged.",
      },
      {
        q: "Is my text stored?",
        a: "No, everything stays in this tab.",
      },
    ],
    relatedToolIds: ["text-case-converter", "text-cleanup", "line-tools", "word-counter"],
  },
  {
    id: "http-client",
    name: "HTTP Client",
    description:
      "Send HTTP requests from your browser, inspect status, headers and body, and copy the equivalent cURL, Fetch or Axios snippet.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["http client", "api tester", "curl generator", "fetch snippet", "axios generator", "rest client"],
    icon: "arrow-left-right",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote:
      "Requests are sent from your browser directly to the URL you enter. OmniToolz never sees or stores them.",
    howTo: [
      "Pick a method and enter the request URL.",
      "Add headers (one per line) and a body when the method allows it.",
      "Send the request, inspect the response, and copy the cURL/Fetch/Axios snippet if you need it in code.",
    ],
    faqs: [
      {
        q: "Why does a request fail with a network error?",
        a: "Browsers enforce CORS: the API must allow requests from this origin. APIs without Access-Control-Allow-Origin can be tested with cURL or a server proxy instead.",
      },
      {
        q: "Are my headers stored anywhere?",
        a: "No. The request lives in this tab, and nothing is saved after you close it.",
      },
      {
        q: "Can I send a file body?",
        a: "This client sends text bodies only. Use the file tools for binary payloads.",
      },
    ],
    relatedToolIds: ["url-encoder", "json-formatter", "jwt-decoder", "developer-reference"],
  },
  {
    id: "git-toolkit",
    name: "Git Toolkit",
    description:
      "Generate .gitignore files, conventional commit messages, branch names and parse GitHub URLs in one place.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["gitignore generator", "conventional commit", "branch name generator", "github url parser"],
    icon: "git-compare",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Choose a mode: .gitignore, commit message, branch name or GitHub URL.",
      "Fill in the fields or tick the templates you use.",
      "Copy the generated output into your project.",
    ],
    faqs: [
      {
        q: "Are the .gitignore templates complete?",
        a: "They cover the common ignores for each stack. Always review the output before committing — a project may need extra entries.",
      },
      {
        q: "What makes a commit message conventional?",
        a: "A type prefix (feat, fix, docs…), an optional scope, and a short imperative summary, e.g. feat(auth): add passkey login.",
      },
      {
        q: "Which GitHub URLs are understood?",
        a: "Repository, issue, pull request, blob, tree and commit URLs on github.com; other hosts return no match.",
      },
    ],
    relatedToolIds: ["developer-reference", "markup-formatter", "text-workbench", "diff-checker"],
  },
  {
    id: "text-to-pdf",
    name: "Text & Markdown to PDF",
    description:
      "Turn plain text or Markdown into a cleanly laid-out PDF with headings, lists, code blocks and quotes - no upload.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["text to pdf", "markdown to pdf", "md to pdf", "txt to pdf"],
    icon: "type",
    acceptedFormats: ["TXT", "MD"],
    maxFiles: 1,
    maxFileSizeMb: 10,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop a .txt or .md file, or paste your text.",
      "Pick A4 or Letter.",
      "Click “Make PDF” and download the laid-out document.",
    ],
    faqs: [
      {
        q: "Which Markdown features are rendered?",
        a: "Headings, paragraphs, bullet and numbered lists, code blocks, quotes and horizontal rules. Inline emphasis stays as plain text.",
      },
      {
        q: "What happens to long documents?",
        a: "Text wraps to the page width and continues on a new page automatically, so nothing is cut off.",
      },
      {
        q: "Is my text uploaded?",
        a: "No. Layout and drawing happen entirely in this tab.",
      },
    ],
    relatedToolIds: ["pdf-to-word", "markdown-converter", "word-to-pdf", "merge-pdf"],
  },
  {
    id: "redact-pdf",
    name: "Redact PDF",
    description:
      "Permanently remove sensitive text from a PDF: search terms are blacked out and the pages rebuilt as images, so the hidden text is gone.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["redact pdf", "black out pdf", "remove sensitive text", "censor pdf"],
    icon: "eraser",
    acceptedFormats: ["PDF"],
    maxFiles: 1,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Load the PDF and type the words to remove, separated by commas.",
      "Click “Scan” to see where they occur before anything is written.",
      "Click “Redact & Rebuild” and download the cleaned copy.",
    ],
    faqs: [
      {
        q: "Is this real redaction or just a black box?",
        a: "Real. The output is rebuilt from rendered pages, so the original text layer is removed entirely - it cannot be copied or searched out from under the boxes.",
      },
      {
        q: "Can I undo it?",
        a: "No. The redacted copy is permanent, which is the point - keep the original safe until you are sure.",
      },
      {
        q: "Why is the output image-only?",
        a: "Rasterizing guarantees no hidden text survives. The trade-off is that the result is not selectable text.",
      },
      {
        q: "What about scanned PDFs?",
        a: "Search needs a text layer. For scans, run OCR first (Image to Text) or redact manually in the Edit PDF tool.",
      },
    ],
    relatedToolIds: ["extract-pdf-text", "clean-pdf", "pdf-to-jpg", "edit-pdf"],
  },
  {
    id: "key-generator",
    name: "Key Generator",
    description:
      "Generate RSA or ECDSA key pairs with the browser's Web Crypto API and export them as PEM or JWK.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["rsa key generator", "ecdsa key", "pem", "jwk", "ssh key alternative"],
    icon: "key-round",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote:
      "Keys are generated by Web Crypto inside this tab. Nothing is sent anywhere - save them before you leave the page.",
    howTo: [
      "Choose the algorithm (RSA-OAEP or ECDSA) and key size.",
      "Click “Generate key pair”.",
      "Copy the private PKCS#8 PEM, public SPKI PEM or the public JWK.",
    ],
    faqs: [
      {
        q: "Where are the keys generated?",
        a: "In your browser via crypto.subtle. They never leave the device and are not stored after you close the tab.",
      },
      {
        q: "Which formats are exported?",
        a: "The private key as PKCS#8 PEM, the public key as SPKI PEM, and the public key also as JWK.",
      },
      {
        q: "Can I get the same key back later?",
        a: "Only if you saved it. Generating again creates a brand-new pair.",
      },
    ],
    relatedToolIds: ["encryption-vault", "password-generator", "jwt-decoder", "hash-generator"],
  },
  {
    id: "image-compare",
    name: "Image Compare",
    description:
      "Compare two images side by side, with an overlay slider or a pixel-difference view - and download the diff image.",
    category: "image",
    processingMode: "browser",
    status: "live",
    keywords: ["image diff", "compare images", "before after slider", "pixel difference"],
    icon: "git-compare",
    acceptedFormats: ["JPG", "PNG", "WebP"],
    maxFiles: 2,
    maxFileSizeMb: 25,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Add the two images you want to compare.",
      "Switch between side by side, overlay slider and difference.",
      "Download the difference image if you need a record of what changed.",
    ],
    faqs: [
      {
        q: "What does the difference view show?",
        a: "A per-pixel diff with the changed-pixel percentage and the mean/max channel delta. The downloadable image amplifies the differences so they are easy to see.",
      },
      {
        q: "Are my images uploaded?",
        a: "No. Decoding and comparison happen on canvas in this tab.",
      },
      {
        q: "Do the images need the same size?",
        a: "No - they are compared over the overlapping area, and the stats say so when the sizes differ.",
      },
    ],
    relatedToolIds: ["image-inspector", "image-filters", "image-transform", "compress-image"],
  },
  {
    id: "duplicate-finder",
    name: "Duplicate Finder",
    description:
      "Drop a pile of files and see which ones are byte-for-byte duplicates - grouped by content hash, with wasted space totalled.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["find duplicate files", "duplicate files", "file hash", "sha-256"],
    icon: "fingerprint",
    acceptedFormats: ["Any file"],
    maxFiles: 50,
    maxFileSizeMb: 100,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop as many files as you like - same names from different folders are fine.",
      "Files are compared by size first, then by SHA-256.",
      "Review the duplicate groups and delete the copies you do not need.",
    ],
    faqs: [
      {
        q: "Are files with the same name treated as duplicates?",
        a: "No. Only identical content counts - two files named the same but with different bytes are not grouped.",
      },
      {
        q: "How are duplicates detected?",
        a: "Same-size groups are hashed with SHA-256 via Web Crypto; only equal hashes are reported as duplicates.",
      },
      {
        q: "Does it delete anything?",
        a: "Never. It only reports - you decide what to remove.",
      },
    ],
    relatedToolIds: ["batch-rename", "file-inspector", "zip-archiver", "file-hash-verifier"],
  },
  {
    id: "batch-rename",
    name: "Batch Rename Files",
    description:
      "Rename many files at once with prefix/suffix, find & replace and numbered sequences - preview first, then download a renamed ZIP.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["batch rename", "bulk rename files", "rename files online", "file numbering"],
    icon: "pen-line",
    acceptedFormats: ["Any file"],
    maxFiles: 50,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop the files you want to rename.",
      "Set a prefix, suffix, find & replace text or a numbered sequence.",
      "Check the before → after preview, then download the ZIP with the new names.",
    ],
    faqs: [
      {
        q: "Are my original files changed?",
        a: "No. The tool builds a ZIP containing copies with the new names; your originals stay untouched.",
      },
      {
        q: "What if two files end up with the same name?",
        a: "Collisions are flagged in the preview before you download, so you can adjust the pattern.",
      },
      {
        q: "Are extensions preserved?",
        a: "Yes, the extension is kept unless you explicitly include it in the replacement.",
      },
    ],
    relatedToolIds: ["duplicate-finder", "zip-archiver", "file-inspector", "image-layout"],
  },
  {
    id: "passphrase-generator",
    name: "Passphrase Generator",
    description:
      "Build memorable passphrases from a curated word list with separators, capitalization and optional numbers - plus an entropy readout.",
    category: "security",
    processingMode: "browser",
    status: "live",
    keywords: ["passphrase generator", "memorable password", "diceware", "word password"],
    icon: "key-round",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick how many words you want (7 is a strong default).",
      "Choose a separator and whether to capitalize or add a number.",
      "Copy the passphrase - and the entropy readout tells you how strong it is.",
    ],
    faqs: [
      {
        q: "How many words should I use?",
        a: "Six to eight words from this list is strong for most accounts; each extra word adds about 8 bits of entropy.",
      },
      {
        q: "Is it really random?",
        a: "Yes - words are drawn with crypto.getRandomValues and rejection sampling, so there is no modulo bias.",
      },
      {
        q: "What does the entropy number mean?",
        a: "It is the approximate search space in bits: words × log2(list size), plus a bonus for an appended number.",
      },
    ],
    relatedToolIds: ["password-generator", "password-auditor", "totp-generator", "encryption-vault"],
  },
  {
    id: "pii-redactor",
    name: "PII Redactor",
    description:
      "Find and mask emails, phone numbers, SSNs, card numbers, IP addresses and URLs in text before you share it.",
    category: "text",
    processingMode: "browser",
    status: "live",
    keywords: ["pii redaction", "hide personal data", "mask email", "anonymize text"],
    icon: "scan-text",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste the text you are about to share.",
      "Tick the kinds of personal data to mask.",
      "Review the redacted output and copy it.",
    ],
    faqs: [
      {
        q: "What is detected?",
        a: "Emails, phone numbers, US SSNs, Luhn-valid card numbers, IPv4 addresses and URLs - each replaced with a token like [EMAIL].",
      },
      {
        q: "Can I miss something?",
        a: "Pattern matching finds common formats, not names or addresses. Always review the output before sharing sensitive text.",
      },
      {
        q: "Is my text uploaded?",
        a: "No. Detection and replacement happen in this tab.",
      },
    ],
    relatedToolIds: ["text-cleanup", "text-workbench", "word-counter", "redact-pdf"],
  },
  {
    id: "pdf-attachments",
    name: "PDF Attachments",
    description:
      "Add any file as an embedded attachment to a PDF, or remove existing ones - removed bytes are purged, not just hidden.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["attach file to pdf", "pdf embedded files", "remove pdf attachment", "pdf portfolio"],
    icon: "file-minus-2",
    acceptedFormats: ["PDF"],
    maxFiles: 20,
    maxFileSizeMb: 100,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Drop the PDF that should carry the attachments.",
      "Tick embedded files to remove, and/or add any files you want to attach.",
      "Click “Update Attachments” and download the updated PDF.",
    ],
    faqs: [
      {
        q: "Which files can be attached?",
        a: "Any type - images, spreadsheets, ZIPs, fonts - up to 20 files per run. Recipients open them from the Attachments panel of their PDF reader.",
      },
      {
        q: "Are removed attachments really gone?",
        a: "Yes. The file spec and its embedded stream are deleted from the object store before saving, so the bytes are not recoverable from the output - not merely hidden from the panel.",
      },
      {
        q: "Is the PDF uploaded?",
        a: "No. Reading, attaching and removing all happen in this tab.",
      },
      {
        q: "Will my PDF still open normally?",
        a: "Yes - pages and content are untouched; only the embedded-files entry changes.",
      },
    ],
    relatedToolIds: ["pdf-information", "merge-pdf", "clean-pdf", "zip-archiver"],
  },
  {
    id: "business-docs",
    name: "Business Documents",
    description:
      "Create watermark-free receipts, quotes, bills, packing slips and expense reports as PDFs - ready to print or send.",
    category: "pdf",
    processingMode: "browser",
    status: "live",
    keywords: ["receipt generator", "quote generator", "packing slip", "expense report", "bill generator"],
    icon: "receipt",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick the document type: receipt, quote, bill, packing slip or expense report.",
      "Fill in the business, customer and line items (type-specific fields appear as needed).",
      "Click “Generate PDF” and download the finished document.",
    ],
    faqs: [
      {
        q: "Are the documents watermarked?",
        a: "No. The PDF is yours - clean layout, no branding, no watermark.",
      },
      {
        q: "What is the difference between the types?",
        a: "Each one changes the title, labels and extra fields: payment method on receipts, valid-until on quotes, PO numbers on bills, shipping details on packing slips, and category rows on expense reports.",
      },
      {
        q: "Is my business data uploaded?",
        a: "No. Everything is typed into this tab and rendered locally.",
      },
    ],
    relatedToolIds: ["invoice-generator", "resume-builder", "sign-pdf", "text-to-pdf"],
  },
  {
    id: "yaml-tool",
    name: "YAML Converter",
    description:
      "Convert YAML to JSON and back, or format YAML - anchors, comments and block scalars handled, with friendly error positions.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["yaml to json", "json to yaml", "yaml formatter", "yaml validator"],
    icon: "braces",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Pick a mode: YAML → JSON, JSON → YAML or Format YAML.",
      "Paste the document into the input.",
      "Copy the converted output - errors show a line number.",
    ],
    faqs: [
      {
        q: "Are comments preserved?",
        a: "In Format YAML mode yes - the document is parsed and re-serialized, keeping comments, anchors and block scalars. Converting to JSON necessarily drops them.",
      },
      {
        q: "Why did my YAML fail?",
        a: "The error box shows the parser's line and reason, e.g. bad indentation or an unclosed quote.",
      },
      {
        q: "Is my config uploaded?",
        a: "No. Conversion happens in this tab.",
      },
    ],
    relatedToolIds: ["json-formatter", "json-toolkit", "markup-formatter", "encoding-converter"],
  },
  {
    id: "playground",
    name: "Code Playground",
    description:
      "Run HTML, CSS and JavaScript in a sandboxed iframe and see console output instantly - no page reload, no upload.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["html playground", "javascript playground", "online code editor", "sandbox"],
    icon: "app-window",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "text",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Edit the HTML, CSS and JS panes.",
      "Press Run to reload the sandboxed preview.",
      "Watch console.log, warnings and errors in the console panel.",
    ],
    faqs: [
      {
        q: "Is the code sandboxed?",
        a: "Yes - it runs in an iframe with sandbox=\"allow-scripts\" and no access to this page's storage or DOM.",
      },
      {
        q: "Can I use external libraries?",
        a: "Only by adding a script tag pointing at a CDN in the HTML pane; there is no package manager here.",
      },
      {
        q: "Is my code saved?",
        a: "No, it lives in the tab only. Copy anything you want to keep.",
      },
    ],
    relatedToolIds: ["code-to-image", "json-formatter", "markup-formatter", "regex-tester"],
  },
  {
    id: "code-to-image",
    name: "Code to Image",
    description:
      "Turn a code snippet into a clean PNG with theme, font size, padding, line numbers and window chrome options.",
    category: "developer",
    processingMode: "browser",
    status: "live",
    keywords: ["code screenshot", "code to png", "carbon alternative", "share code image"],
    icon: "image-plus",
    acceptedFormats: [],
    maxFiles: 1,
    maxFileSizeMb: 1,
    output: "file",
    privacyNote: BROWSER_PRIVACY,
    howTo: [
      "Paste the code you want to share.",
      "Tune the theme, font size, padding, line numbers and window chrome.",
      "Download the crisp PNG preview.",
    ],
    faqs: [
      {
        q: "Is there syntax highlighting?",
        a: "The snippet is rendered in a monospace font with a clean theme; highlighting is intentionally minimal so any language looks right.",
      },
      {
        q: "Why does the PNG look sharp?",
        a: "The canvas is rendered at 2× and exported at that resolution, so it stays crisp in articles and chats.",
      },
      {
        q: "Where does my code go?",
        a: "Nowhere - the image is drawn on a canvas in this tab.",
      },
    ],
    relatedToolIds: ["playground", "social-image-maker", "image-inspector", "svg-toolkit"],
  },
];

// ---------------------------------------------------------------- helpers

const categoryById = new Map(categories.map((c) => [c.id, c]));
const toolById = new Map(tools.map((t) => [t.id, t]));

export function getCategory(id: string): Category | undefined {
  return categoryById.get(id as never);
}

export function getTool(id: string): ToolDefinition | undefined {
  return toolById.get(id);
}

export function toolRoute(tool: Pick<ToolDefinition, "id" | "category">): string {
  const category = getCategory(tool.category);
  return `/${category?.slug ?? "tools"}/${tool.id}`;
}

export function liveTools(): ToolWithRoute[] {
  return tools
    .filter((t) => t.status === "live")
    .map((t) => ({
      ...t,
      route: toolRoute(t),
      categorySlug: getCategory(t.category)!.slug,
      categoryName: getCategory(t.category)!.name,
    }));
}

export function featuredTools(): ToolWithRoute[] {
  return liveTools().filter((t) => t.featured);
}

export function toolsInCategory(categoryId: string): ToolWithRoute[] {
  return liveTools().filter((t) => t.category === categoryId);
}

/** Categories that expose at least one live tool (drives navigation). */
export function activeCategories(): Array<Category & { toolCount: number }> {
  return categories
    .map((c) => ({ ...c, toolCount: toolsInCategory(c.id).length }))
    .filter((c) => c.toolCount > 0);
}

export function relatedTools(tool: ToolDefinition): ToolWithRoute[] {
  const related = tool.relatedToolIds
    .map((id) => liveTools().find((t) => t.id === id))
    .filter((t): t is ToolWithRoute => Boolean(t));
  if (related.length >= 3) return related;
  // Backfill from the same category so the section is never sparse.
  const backfill = toolsInCategory(tool.category).filter(
    (t) => t.id !== tool.id && !related.some((r) => r.id === t.id),
  );
  return [...related, ...backfill].slice(0, 4);
}
