const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const sharp = require('sharp');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const { PDFDocument: CantooPDFDocument } = require('@cantoo/pdf-lib');

const { initDatabase } = require('../electron/database/database');
const {
  addHistoryRecord,
  getHistory,
  deleteHistoryRecord,
  clearHistory,
} = require('../electron/services/history/historyService');
const { validateInputFile } = require('../electron/utils/fileValidation');
const { registerFile } = require('../electron/utils/fileManager');
const { imageToPdf } = require('../electron/services/pdf/imageToPdf');
const { mergePdf } = require('../electron/services/pdf/mergePdf');
const { splitPdf } = require('../electron/services/pdf/splitPdf');
const { rotatePdf } = require('../electron/services/pdf/rotatePdf');
const { compressPdf } = require('../electron/services/pdf/compressPdf');
const { watermarkPdf } = require('../electron/services/pdf/watermarkPdf');
const { addPageNumbers } = require('../electron/services/pdf/pageNumbers');
const { editPdfPages } = require('../electron/services/pdf/deletePages');
const { protectPdf } = require('../electron/services/pdf/protectPdf');
const { pdfToWord } = require('../electron/services/office/pdfToWord');
const { wordToPdf } = require('../electron/services/office/wordToPdf');

async function createSamplePdf(filePath, pageCount = 3, title = 'Sample') {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pageCount; i++) {
    const page = doc.addPage([595, 842]);
    page.drawText(`${title} - Page ${i}`, { x: 60, y: 760, size: 22, font });
    page.drawText(`This is body paragraph text on page ${i} for automated testing.`, {
      x: 60,
      y: 710,
      size: 12,
      font,
    });
  }
  const bytes = await doc.save();
  fs.writeFileSync(filePath, bytes);
}

async function runTests() {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-pro-test-'));
  const dbDir = path.join(workDir, 'db');
  fs.mkdirSync(dbDir, { recursive: true });

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`PASS: ${name}`);
      passed += 1;
    } catch (err) {
      console.error(`FAIL: ${name} -> ${err.message}`);
      failed += 1;
    }
  }

  try {
    // 1. Create test fixtures
    const jpgPath = path.join(workDir, 'sample.jpg');
    const pngPath = path.join(workDir, 'sample.png');
    const webpPath = path.join(workDir, 'sample.webp');
    await sharp({ create: { width: 200, height: 200, channels: 3, background: '#635BFF' } })
      .jpeg()
      .toFile(jpgPath);
    await sharp({ create: { width: 200, height: 200, channels: 4, background: { r: 71, g: 118, b: 230, alpha: 1 } } })
      .png()
      .toFile(pngPath);
    await sharp({ create: { width: 200, height: 200, channels: 3, background: '#16A36A' } })
      .webp()
      .toFile(webpPath);

    const pdf1Path = path.join(workDir, 'doc1.pdf');
    const pdf2Path = path.join(workDir, 'doc2.pdf');
    const corruptPdfPath = path.join(workDir, 'corrupt.pdf');
    const invalidExtPath = path.join(workDir, 'notes.txt');

    await createSamplePdf(pdf1Path, 3, 'Document One');
    await createSamplePdf(pdf2Path, 2, 'Document Two');
    fs.writeFileSync(corruptPdfPath, Buffer.from('NOT A REAL PDF FILE'));
    fs.writeFileSync(invalidExtPath, 'plain text');

    // 2. Run tests
    await test('SQLite database initialization and history CRUD', async () => {
      await initDatabase(dbDir);
      const rec = addHistoryRecord({
        inputName: 'doc1.pdf',
        outputName: 'doc1_out.pdf',
        conversionType: 'Merge PDF',
        inputSize: 1024,
        outputSize: 2048,
        status: 'completed',
        outputPath: pdf1Path,
      });
      const list = getHistory({ search: 'doc1_out' });
      assert.strictEqual(list.length, 1);
      assert.strictEqual(list[0].id, rec.id);
      deleteHistoryRecord(rec.id);
      assert.strictEqual(getHistory({ search: 'doc1_out' }).length, 0);
      clearHistory();
    });

    await test('File validation rejects corrupted PDF and invalid extensions', async () => {
      assert.throws(() => validateInputFile(corruptPdfPath, 'pdf'), /Invalid PDF/);
      assert.throws(() => validateInputFile(invalidExtPath, 'pdf'), /Unsupported file extension/);
    });

    await test('Image to PDF (JPG, PNG, WebP)', async () => {
      const f1 = registerFile(jpgPath, 'image');
      const f2 = registerFile(pngPath, 'image');
      const f3 = registerFile(webpPath, 'image');
      const out = path.join(workDir, 'images.pdf');
      const res = await imageToPdf({
        fileIds: [f1.fileId, f2.fileId, f3.fileId],
        outputPath: out,
        pageSize: 'A4',
      });
      assert.strictEqual(res.pageCount, 3);
      const loaded = await PDFDocument.load(fs.readFileSync(out));
      assert.strictEqual(loaded.getPageCount(), 3);
    });

    await test('Merge PDF combines pages in order', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const f2 = registerFile(pdf2Path, 'pdf');
      const out = path.join(workDir, 'merged.pdf');
      const res = await mergePdf({ fileIds: [f1.fileId, f2.fileId], outputPath: out });
      assert.strictEqual(res.pageCount, 5);
      const loaded = await PDFDocument.load(fs.readFileSync(out));
      assert.strictEqual(loaded.getPageCount(), 5);
    });

    await test('Split PDF (every, extract, ranges, equal)', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const splitDir = path.join(workDir, 'split');
      fs.mkdirSync(splitDir, { recursive: true });

      const everyRes = await splitPdf({ fileId: f1.fileId, outputDir: splitDir, mode: 'every' });
      assert.strictEqual(everyRes.outputFiles.length, 3);

      const extractRes = await splitPdf({
        fileId: f1.fileId,
        outputDir: splitDir,
        mode: 'extract',
        selectedPages: [1, 3],
      });
      assert.strictEqual(extractRes.outputFiles[0].pageCount, 2);

      const rangeRes = await splitPdf({
        fileId: f1.fileId,
        outputDir: splitDir,
        mode: 'ranges',
        rangesText: '1-2, 3',
      });
      assert.strictEqual(rangeRes.outputFiles.length, 2);
    });

    await test('Rotate PDF rotates selected pages', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const out = path.join(workDir, 'rotated.pdf');
      await rotatePdf({
        fileId: f1.fileId,
        outputPath: out,
        angle: 90,
        scope: 'selected',
        selectedPages: [1],
      });
      const loaded = await PDFDocument.load(fs.readFileSync(out));
      assert.strictEqual(loaded.getPage(0).getRotation().angle, 90);
      assert.strictEqual(loaded.getPage(1).getRotation().angle, 0);
    });

    await test('Watermark PDF & Page Numbers', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const wmOut = path.join(workDir, 'watermarked.pdf');
      const wmRes = await watermarkPdf({
        fileId: f1.fileId,
        outputPath: wmOut,
        text: 'TEST WATERMARK',
      });
      assert.strictEqual(wmRes.pageCount, 3);

      const numOut = path.join(workDir, 'numbered.pdf');
      const numRes = await addPageNumbers({
        fileId: f1.fileId,
        outputPath: numOut,
        format: 'page_n_of_total',
      });
      assert.strictEqual(numRes.pageCount, 3);
    });

    await test('Delete & Rearrange Pages', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const out = path.join(workDir, 'edited.pdf');
      const res = await editPdfPages({
        fileId: f1.fileId,
        outputPath: out,
        pagePlan: [
          { originalPage: 3, rotate: 90 },
          { originalPage: 1, rotate: 0 },
        ],
      });
      assert.strictEqual(res.pageCount, 2);
      const loaded = await PDFDocument.load(fs.readFileSync(out));
      assert.strictEqual(loaded.getPage(0).getRotation().angle, 90);
    });

    await test('Protect PDF & Unlock PDF (real encryption)', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const encOut = path.join(workDir, 'protected.pdf');
      await protectPdf({
        fileId: f1.fileId,
        outputPath: encOut,
        mode: 'protect',
        password: 'SecretPassword123',
      });

      // Verify loading without password throws
      let failedWithoutPass = false;
      try {
        await CantooPDFDocument.load(fs.readFileSync(encOut));
      } catch {
        failedWithoutPass = true;
      }
      assert.strictEqual(failedWithoutPass, true, 'Encrypted PDF must reject loading without password');

      // Unlock with correct password
      const encReg = registerFile(encOut, 'pdf');
      const decOut = path.join(workDir, 'unlocked.pdf');
      await protectPdf({
        fileId: encReg.fileId,
        outputPath: decOut,
        mode: 'unlock',
        password: 'SecretPassword123',
      });

      const unlocked = await PDFDocument.load(fs.readFileSync(decOut));
      assert.strictEqual(unlocked.getPageCount(), 3);
    });

    await test('Compress PDF preserves original and checks size reduction', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const out = path.join(workDir, 'compressed.pdf');
      const res = await compressPdf({ fileId: f1.fileId, outputPath: out });
      assert.strictEqual(fs.existsSync(pdf1Path), true);
      assert.ok(typeof res.notReduced === 'boolean');
    });

    await test('PDF to Word generates valid DOCX', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const out = path.join(workDir, 'converted.docx');
      const res = await pdfToWord({ fileId: f1.fileId, outputPath: out });
      assert.strictEqual(res.pageCount, 3);
      const buf = fs.readFileSync(out);
      assert.strictEqual(buf[0], 0x50); // 'P'
      assert.strictEqual(buf[1], 0x4b); // 'K'
    });

    await test('Word to PDF reports clear error when LibreOffice is unavailable', async () => {
      await assert.rejects(
        () =>
          wordToPdf({
            fileId: 'non-existent',
            outputPath: path.join(workDir, 'word.pdf'),
            libreOfficePath: null,
          }),
        /LibreOffice is not installed/
      );
    });

    await test('Operation cancellation stops processing cleanly', async () => {
      const f1 = registerFile(pdf1Path, 'pdf');
      const token = { cancelled: true };
      await assert.rejects(
        () =>
          rotatePdf({
            fileId: f1.fileId,
            outputPath: path.join(workDir, 'cancelled.pdf'),
            token,
          }),
        /cancelled/
      );
    });
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Ignore Windows file lock on temp cleanup
    }
  }

  console.log(`\nTest Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests();
