import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  parseMDecoratorPdfBuffer,
  type ParsedMDecoratorPdf,
  type ParsedTemplateRow,
  type PdfDocumentLike,
} from './mDecoratorPdfCore';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type { ParsedMDecoratorPdf, ParsedTemplateRow };

const MAX_UPLOAD_PDF_BYTES = 15 * 1024 * 1024; // 15 MB cap

export async function parseMDecoratorPdf(file: File): Promise<ParsedMDecoratorPdf> {
  if (!file) {
    throw new Error('Please select a PDF file.');
  }
  if (file.size > MAX_UPLOAD_PDF_BYTES) {
    throw new Error('PDF file is too large (maximum 15 MB).');
  }
  const isPdfName = file.name.toLowerCase().endsWith('.pdf');
  const mime = (file.type || '').toLowerCase();
  // Android document pickers (e.g. WhatsApp/Files content URIs) may omit .pdf or use octet-stream;
  // allow empty/octet-stream MIME and rely on the %PDF- magic header check in parseMDecoratorPdfBuffer.
  const isAllowedMime = mime === '' || mime === 'application/pdf' || mime === 'application/octet-stream';
  if (!isPdfName && !isAllowedMime) {
    throw new Error('Invalid file type. Only M Decorator PDF (.pdf) files are accepted.');
  }

  const buffer = await file.arrayBuffer();
  return parseMDecoratorPdfBuffer(buffer, file.name, (data) =>
    // Disable WebAssembly in PDF.js so text/metadata parsing works cleanly under strict CSP without 'wasm-unsafe-eval'.
    pdfjsLib.getDocument({ data, useWasm: false }).promise as unknown as Promise<PdfDocumentLike>
  );
}
