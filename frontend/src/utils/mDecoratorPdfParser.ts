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

export async function parseMDecoratorPdf(file: File): Promise<ParsedMDecoratorPdf> {
  if (!file) {
    throw new Error('Please select a PDF file.');
  }
  const isPdfName = file.name.toLowerCase().endsWith('.pdf');
  const isPdfType = file.type === 'application/pdf' || file.type === '';
  if (!isPdfName && file.type !== 'application/pdf') {
    throw new Error('Invalid file type. Only M Decorator PDF (.pdf) files are accepted.');
  }
  if (!isPdfType && !isPdfName) {
    throw new Error('Invalid file type. Only M Decorator PDF (.pdf) files are accepted.');
  }

  const buffer = await file.arrayBuffer();
  return parseMDecoratorPdfBuffer(buffer, file.name, (data) =>
    pdfjsLib.getDocument({ data }).promise as unknown as Promise<PdfDocumentLike>
  );
}
