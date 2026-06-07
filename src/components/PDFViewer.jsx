import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';
import { getFileUrl } from '../api/client';
import { ZoomInIcon, ZoomOutIcon } from 'lucide-react';

pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

export default function PDFViewer({ resume }) {
  const [scale, setScale] = useState(1);
  const [numPages, setNumPages] = useState(null);

  if (!resume) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        <div className="text-center">
          <p className="text-xl mb-2">请选择简历查看</p>
          <p className="text-sm">在左侧点击候选人姓名</p>
        </div>
      </div>
    );
  }

  const filename = resume.pdf_path.split('/').pop();

  return (
    <div className="flex-1 bg-gray-700 flex flex-col h-screen">
      <div className="flex items-center gap-2 p-2 bg-gray-800 border-b border-gray-700">
        <button
          onClick={() => setScale(Math.max(0.5, scale - 0.25))}
          className="p-1 hover:bg-gray-700 rounded"
        >
          <ZoomOutIcon size={18} />
        </button>
        <span className="text-sm text-gray-400">
          {Math.round(scale * 100)}%
        </span>
        <button
          onClick={() => setScale(scale + 0.25)}
          className="p-1 hover:bg-gray-700 rounded"
        >
          <ZoomInIcon size={18} />
        </button>
        <button
          onClick={() => setScale(1)}
          className="ml-auto text-sm px-3 py-1 hover:bg-gray-700 rounded"
        >
          重置
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <Document
          file={getFileUrl(filename)}
          onLoadSuccess={({ numPages }) => setNumPages(numPages)}
          loading={
            <div className="text-gray-500 text-center py-8">加载中...</div>
          }
          error={
            <div className="text-red-500 text-center py-8">PDF 加载失败</div>
          }
        >
          {Array.from(new Array(numPages), (_, index) => (
            <Page
              key={`page_${index + 1}`}
              pageNumber={index + 1}
              scale={scale}
              className="mb-4 shadow-lg"
            />
          ))}
        </Document>
      </div>
    </div>
  );
}
