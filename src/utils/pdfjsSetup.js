import * as pdfjsLib from 'pdfjs-dist';

// Configure PDF.js worker from public/pdf.worker.min.mjs
pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';

export async function loadPdfFromFileId(fileIdOrPath, password = undefined) {
  const res = await window.electronAPI.readPdfBytes(fileIdOrPath);
  if (!res?.ok) {
    throw new Error(res?.error || 'Failed to read PDF file.');
  }
  const loadingTask = pdfjsLib.getDocument({
    data: res.data,
    password,
  });
  return loadingTask.promise;
}

export async function renderPageToDataUrl(pdfDoc, pageNum, scale = 0.35) {
  const page = await pdfDoc.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas.toDataURL('image/png');
}

export { pdfjsLib };
