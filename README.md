# PDF Converter Pro

An all-in-one, offline-first PDF utility desktop application for Windows built with **Electron.js**, **React.js**, **Vite**, **Tailwind CSS**, and **Node.js**.

PDF Converter Pro prioritizes user privacy: all document processing, encryption, and conversion history stay 100% local on your machine with no mandatory login, subscription, or cloud uploads.

---

## Features

- **Image to PDF**: Convert JPG, JPEG, PNG, and WebP images into PDF with page size (A4, Letter, Legal, Fit, Custom), orientation, fit mode, margin, and quality controls.
- **PDF to Image**: Render PDF pages via PDF.js and export all or selected pages as PNG or JPG at configurable DPI/quality.
- **Word / Excel / PowerPoint to PDF**: Offline conversion via headless LibreOffice (`DOCX`, `DOC`, `XLSX`, `XLS`, `PPTX`, `PPT`) with automatic installation detection.
- **PDF to Word**: Extract text and headings from PDF documents into editable `.docx` files.
- **Merge PDF**: Combine multiple PDFs in custom order with live document preview.
- **Split PDF**: Split every page, extract selected pages, split by page ranges, or split into equal page groups.
- **Compress PDF**: Reduce file size using Ghostscript (when installed) or built-in structural optimization, with strict size-reduction verification.
- **Rotate PDF**: Rotate all or selected pages by 90° left, 90° right, or 180° with live thumbnail preview.
- **Watermark PDF**: Stamp customizable text watermarks (font size, color, transparency, rotation, position, page scope).
- **Page Numbers**: Add customizable page numbers with position, starting page, and format options.
- **Protect & Unlock PDF**: Real PDF password encryption and authorized password removal using `@cantoo/pdf-lib`.
- **Delete & Rearrange Pages**: Visually reorder, rotate individual pages, and delete unwanted pages.
- **PDF Preview System**: Interactive PDF.js viewer with page navigation, thumbnails, zoom, fit-width/fit-page, and fullscreen mode.
- **Conversion History & Settings**: Local SQLite (`sql.js`) history log, Light/Dark/System themes, default output preferences, and temp file cleanup.

---

## Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router, Lucide React
- **Desktop & Security**: Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `contextBridge`, strict CSP)
- **PDF & Document Processing**: `pdf-lib`, `@cantoo/pdf-lib`, `pdfjs-dist`, `sharp`, `docx`, Ghostscript (optional), LibreOffice (optional)
- **Database**: SQLite via `sql.js`
- **Packaging**: `electron-builder` (Windows NSIS installer & portable executable)

---

## Application Architecture

1. **Renderer Process (`src/`)**: React UI, routing, theme/toast/job contexts, reusable upload/preview components, and tool pages.
2. **Preload Process (`electron/preload.js`)**: Exposes a narrow `window.electronAPI` via `contextBridge` and resolves dropped file paths securely via `webUtils.getPathForFile`.
3. **Main Process (`electron/main.js`, `electron/ipc/`, `electron/services/`)**: Handles native file dialogs, magic-byte & path validation, controlled job concurrency queue, PDF/Office processing, and SQLite persistence.

---

## Installation & Development Setup

### Prerequisites
- **Node.js** v20+ and **npm** v10+
- *(Optional)* **LibreOffice** for Word/Excel/PowerPoint to PDF conversions
- *(Optional)* **Ghostscript** for aggressive image-downsampling PDF compression

### Install Dependencies
```bash
npm install
```

### Run in Development Mode
```bash
npm run electron:dev
```

### Run Automated Tests
```bash
npm test
```

### Build Production Frontend
```bash
npm run build
```

### Build Windows Installer & Portable Executable
```bash
npm run dist:win
```
Build outputs are generated in the `release/` directory:
- `release/PDF Converter Pro-1.0.0-x64-nsis.exe` (Windows Installer)
- `release/PDF Converter Pro-1.0.0-x64-portable.exe` (Portable Executable)

---

## Supported & Unsupported Formats

- **Supported**: `.pdf`, `.jpg`, `.jpeg`, `.png`, `.webp`, `.docx`, `.doc`, `.xlsx`, `.xls`, `.pptx`, `.ppt`
- **Unsupported**: Audio/video files, CAD drawings, password-protected PDFs without the user's authorized password, and scanned/image-only PDFs for text-based PDF-to-Word extraction (OCR is not included).

---

## Troubleshooting & Known Limitations

- **Office to PDF says LibreOffice is not installed**: Install LibreOffice from [libreoffice.org](https://www.libreoffice.org/) and restart PDF Converter Pro.
- **PDF to Word formatting**: Complex multi-column layouts, tables, and embedded images may not preserve exact visual positioning when reconstructed into `.docx`.
- **Compress PDF reports no size reduction**: Already-optimized PDFs or PDFs with pre-compressed images may not shrink further without Ghostscript installed.
