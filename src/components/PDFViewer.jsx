import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';
import { api, getFileUrl } from '../api/client';
import { ZoomInIcon, ZoomOutIcon, SparklesIcon } from 'lucide-react';
import ResumeSummaryModal from './ResumeSummaryModal';

pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

export default function PDFViewer({ resume }) {
  const [scale, setScale] = useState(1);
  const [numPages, setNumPages] = useState(null);
  const [draft, setDraft] = useState('');
  const [saveStatus, setSaveStatus] = useState('');
  const [showSummary, setShowSummary] = useState(false);
  const [summaryCache, setSummaryCache] = useState({});
  const resumeRef = useRef(null);
  const draftDirtyRef = useRef(false);
  const draftValueRef = useRef('');

  // 合并本会话内已生成的摘要缓存，避免重复请求
  const mergedResume = useMemo(() => {
    if (!resume) return resume;
    const cache = summaryCache[resume.id];
    if (!cache) return resume;
    return {
      ...resume,
      ai_summary: resume.ai_summary || cache.summary,
      ai_summary_generated_at:
        resume.ai_summary_generated_at || cache.generatedAt,
    };
  }, [resume, summaryCache]);

  const handleSummaryUpdate = useCallback(
    (summary, generatedAt) => {
      if (!resume) return;
      setSummaryCache(prev => ({
        ...prev,
        [resume.id]: { summary, generatedAt },
      }));
    },
    [resume]
  );

  // 切换候选人时关闭摘要弹窗，避免显示上一人的内容
  useEffect(() => {
    setShowSummary(false);
  }, [mergedResume?.id]);

  useEffect(() => {
    resumeRef.current = resume;
    const nextDraft = resume?.resume_draft_text || '';
    setDraft(nextDraft);
    draftValueRef.current = nextDraft;
    draftDirtyRef.current = false;
  }, [resume]);

  const showSavedStatus = useCallback(() => {
    setSaveStatus('保存成功');
    setTimeout(() => setSaveStatus(''), 3000);
  }, []);

  const saveDraft = useCallback(async () => {
    const currentResume = resumeRef.current;
    if (!currentResume || !draftDirtyRef.current) return;

    const resumeId = currentResume.id;
    const draftToSave = draftValueRef.current;
    await api.updateResumeDraft(resumeId, draftToSave);

    if (
      resumeRef.current?.id === resumeId &&
      draftValueRef.current === draftToSave
    ) {
      draftDirtyRef.current = false;
      showSavedStatus();
    }
  }, [showSavedStatus]);

  useEffect(() => {
    const intervalId = setInterval(saveDraft, 30000);
    return () => clearInterval(intervalId);
  }, [saveDraft]);

  const handleDraftChange = event => {
    const nextDraft = event.target.value;
    setDraft(nextDraft);
    draftValueRef.current = nextDraft;
    draftDirtyRef.current = true;
  };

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
          className="text-sm px-3 py-1 hover:bg-gray-700 rounded"
        >
          重置
        </button>
        <button
          onClick={() => setShowSummary(true)}
          className="ml-auto flex items-center gap-1.5 text-sm px-3 py-1 rounded hover:bg-gray-700 text-blue-400 border border-blue-500/40"
          title="AI 生成候选人简历摘要"
        >
          <SparklesIcon size={15} />
          AI 摘要
          {mergedResume?.ai_summary && (
            <span
              className="ml-0.5 h-1.5 w-1.5 rounded-full bg-green-400"
              title="已生成"
            />
          )}
        </button>
      </div>

      <div className="relative flex-1 min-h-0">
        <div className="h-full overflow-auto p-4 pb-44">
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

        <div className="absolute inset-x-4 bottom-4 z-10 rounded-xl border border-gray-600 bg-gray-900/90 p-3 shadow-2xl backdrop-blur">
          <label className="mb-2 block text-sm font-medium text-gray-300">
            面试草稿 / 灵感
          </label>
          <textarea
            value={draft}
            onChange={handleDraftChange}
            onBlur={saveDraft}
            placeholder="记录面试时的草稿、追问点和灵感..."
            className="h-28 w-full resize-none rounded-lg border border-gray-700 bg-gray-800/95 p-3 text-sm text-gray-100 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {saveStatus && (
        <div className="fixed right-4 bottom-4 bg-green-600 text-white px-4 py-2 rounded shadow-lg text-sm">
          {saveStatus}
        </div>
      )}

      {showSummary && mergedResume && (
        <ResumeSummaryModal
          resume={mergedResume}
          onClose={() => setShowSummary(false)}
          onSummaryUpdate={handleSummaryUpdate}
        />
      )}
    </div>
  );
}
