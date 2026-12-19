import { parseTicketText } from '../utils/ticketText';

const OCR_MODULE = 'https://esm.sh/tesseract.js@7.0.0';
const PDF_MODULE = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.mjs';
const PDF_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.min.mjs';

async function recognizeImage(image: File | HTMLCanvasElement) {
  const ocr = await import(/* @vite-ignore */ OCR_MODULE);
  const result = await ocr.recognize(image, 'eng');
  return result.data.text as string;
}

export async function extractTicket(file: File) {
  let text = '';
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const pdfjs = await import(/* @vite-ignore */ PDF_MODULE);
    pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER;
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    try {
      for (let n = 1; n <= Math.min(pdf.numPages, 5); n++) {
        const page = await pdf.getPage(n);
        const content = await page.getTextContent();
        text += content.items.map((item: any) => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('') + '\n';
      }
      if (!text.trim()) {
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        text = await recognizeImage(canvas);
      }
    } finally { await pdf.destroy(); }
  } else text = await recognizeImage(file);
  return parseTicketText(text);
}
