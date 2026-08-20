import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import {
  SparklesIcon,
  XIcon,
  RefreshCwIcon,
  Loader2Icon,
  AlertTriangleIcon,
  FlagIcon,
  CheckCircleIcon,
} from 'lucide-react';

const EMPTY_FIELDS = {
  education: '未提及',
  work_years: '未知',
  skills: [],
  experience: '未提及',
  highlights: [],
  risks: [],
  summary: '',
};

function normalizeSummary(content) {
  if (!content || typeof content !== 'object') return { ...EMPTY_FIELDS };
  const skills = Array.isArray(content.skills)
    ? content.skills.filter(s => typeof s === 'string' && s.trim())
    : [];
  const highlights = Array.isArray(content.highlights)
    ? content.highlights.filter(s => typeof s === 'string' && s.trim())
    : [];
  const risks = Array.isArray(content.risks)
    ? content.risks.filter(s => typeof s === 'string' && s.trim())
    : [];
  return {
    education: content.education || EMPTY_FIELDS.education,
    work_years: content.work_years || EMPTY_FIELDS.work_years,
    skills,
    experience: content.experience || EMPTY_FIELDS.experience,
    highlights,
    risks,
    summary: content.summary || '',
  };
}

function Section({ title, children, className = '' }) {
  return (
    <div className={className}>
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">
        {title}
      </h4>
      {children}
    </div>
  );
}

export default function ResumeSummaryModal({
  resume,
  onClose,
  onSummaryUpdate,
}) {
  const [summary, setSummary] = useState(() =>
    resume?.ai_summary ? normalizeSummary(resume.ai_summary) : null
  );
  const [status, setStatus] = useState(resume?.ai_summary ? 'done' : 'loading');
  const [error, setError] = useState(resume?.ai_summary_error || '');
  const [generatedAt, setGeneratedAt] = useState(
    resume?.ai_summary_generated_at || null
  );
  const [aiStatus, setAiStatus] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const requestSeqRef = useRef(0);
  // 用 ref 持久化最新摘要值，保证提交反馈时闭包始终捕获最新内容
  const latestSummaryRef = useRef(summary);

  useEffect(() => {
    latestSummaryRef.current = summary;
  }, [summary]);

  const handleSubmitFeedback = useCallback(async () => {
    if (!feedbackText.trim() || !resume) return;
    const snapshot = latestSummaryRef.current;
    if (!snapshot) return;
    setFeedbackSubmitting(true);
    try {
      await api.createFeedback({
        resume_id: resume.id,
        candidate_name: resume.candidate_name || '',
        summary_snapshot: snapshot,
        feedback_text: feedbackText.trim(),
      });
      setFeedbackSubmitted(true);
      setShowFeedbackForm(false);
    } catch {
      // 静默失败，个人工具不必太苛求
    } finally {
      setFeedbackSubmitting(false);
    }
  }, [feedbackText, resume]);

  // 切换候选人时重置所有状态，并使进行中的请求失效
  useEffect(() => {
    requestSeqRef.current += 1;
    setSummary(resume?.ai_summary ? normalizeSummary(resume.ai_summary) : null);
    setStatus(resume?.ai_summary ? 'done' : 'loading');
    setError(resume?.ai_summary_error || '');
    setGeneratedAt(resume?.ai_summary_generated_at || null);
    setElapsed(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume?.id]);

  useEffect(() => {
    api
      .getAiStatus()
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
  }, []);

  useEffect(() => {
    if (!resume?.ai_summary) return undefined;
    const timer = setInterval(() => {
      setElapsed(s => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // 仅在无缓存摘要时自动生成
    if (resume?.ai_summary) return undefined;
    let cancelled = false;
    const seq = ++requestSeqRef.current;

    api
      .getResumeSummary(resume.id, false)
      .then(data => {
        if (cancelled || seq !== requestSeqRef.current) return;
        setSummary(normalizeSummary(data.summary));
        setGeneratedAt(data.generated_at);
        setStatus('done');
        onSummaryUpdate?.(data.summary, data.generated_at);
      })
      .catch(err => {
        if (cancelled || seq !== requestSeqRef.current) return;
        setError(err.message || '摘要生成失败');
        setStatus('error');
      });

    const timer = setInterval(() => setElapsed(s => s + 1), 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume?.id]);

  const handleRegenerate = async () => {
    setStatus('loading');
    setError('');
    setElapsed(0);
    const seq = ++requestSeqRef.current;
    try {
      const data = await api.getResumeSummary(resume.id, true);
      if (seq !== requestSeqRef.current) return;
      setSummary(normalizeSummary(data.summary));
      setGeneratedAt(data.generated_at);
      setStatus('done');
      onSummaryUpdate?.(data.summary, data.generated_at);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setError(err.message || '摘要生成失败');
      setStatus('error');
    }
  };

  const formatTime = ts =>
    ts ? new Date(ts).toLocaleString('zh-CN', { hour12: false }) : '';

  const renderBody = () => {
    if (status === 'loading') {
      return (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400">
          <Loader2Icon size={32} className="animate-spin text-blue-400 mb-4" />
          <p className="text-sm">正在读取简历并生成摘要…</p>
          <p className="mt-1 text-xs text-gray-500">
            本地模型生成中，通常需要 10~60 秒（已等待 {elapsed} 秒）
          </p>
          <p className="mt-3 text-xs text-gray-600">
            生成期间请勿关闭窗口，完成结果会自动保存
          </p>
        </div>
      );
    }

    if (status === 'error') {
      return (
        <div className="py-10 text-center">
          <AlertTriangleIcon size={32} className="mx-auto mb-3 text-red-400" />
          <p className="text-sm text-red-300">{error}</p>
          {aiStatus && !aiStatus.available && (
            <p className="mt-2 text-xs text-gray-500">{aiStatus.error}</p>
          )}
          <button
            onClick={handleRegenerate}
            className="mt-5 inline-flex items-center gap-2 rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
          >
            <RefreshCwIcon size={14} />
            重试
          </button>
        </div>
      );
    }

    if (!summary) return null;

    return (
      <div className="space-y-4">
        {summary.summary && (
          <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-sm text-gray-100">
            {summary.summary}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Section title="教育背景">
            <p className="text-sm text-gray-200">{summary.education}</p>
          </Section>
          <Section title="工作年限">
            <p className="text-sm text-gray-200">{summary.work_years}</p>
          </Section>
        </div>

        <Section title="技能栈">
          {summary.skills.length ? (
            <div className="flex flex-wrap gap-1.5">
              {summary.skills.map((skill, i) => (
                <span
                  key={i}
                  className="rounded-full bg-gray-700 px-2.5 py-0.5 text-xs text-gray-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">未提及</p>
          )}
        </Section>

        <Section title="工作经历">
          <p className="text-sm leading-relaxed text-gray-200">
            {summary.experience}
          </p>
        </Section>

        <Section title="亮点">
          <ul className="space-y-1.5">
            {summary.highlights.length ? (
              summary.highlights.map((item, i) => (
                <li key={i} className="flex gap-2 text-sm text-gray-200">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-green-400" />
                  {item}
                </li>
              ))
            ) : (
              <li className="text-sm text-gray-500">未提及</li>
            )}
          </ul>
        </Section>

        <Section title="风险 / 待确认">
          <ul className="space-y-1.5">
            {summary.risks.length ? (
              summary.risks.map((item, i) => (
                <li key={i} className="flex gap-2 text-sm text-gray-200">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                  {item}
                </li>
              ))
            ) : (
              <li className="text-sm text-gray-500">未提及</li>
            )}
          </ul>
        </Section>

        {/* 反馈区域 */}
        <div className="border-t border-gray-700 pt-3">
          {feedbackSubmitted ? (
            <div className="flex items-center gap-2 text-xs text-green-400">
              <CheckCircleIcon size={14} />
              反馈已提交，感谢！
              <button
                onClick={() => {
                  setFeedbackSubmitted(false);
                  setFeedbackText('');
                }}
                className="ml-2 text-gray-500 underline hover:text-gray-300"
              >
                继续反馈
              </button>
            </div>
          ) : showFeedbackForm ? (
            <div className="space-y-2">
              <label className="text-xs text-gray-400">
                请描述摘要中不准确的地方：
              </label>
              <textarea
                value={feedbackText}
                onChange={e => setFeedbackText(e.target.value)}
                placeholder="例如：工作年限估算错误，缺少某段项目经历…"
                className="w-full resize-none rounded border border-gray-600 bg-gray-700 p-2 text-xs text-gray-200 outline-none focus:border-blue-500"
                rows={3}
                disabled={feedbackSubmitting}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSubmitFeedback}
                  disabled={!feedbackText.trim() || feedbackSubmitting}
                  className="rounded bg-blue-600 px-3 py-1 text-xs text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {feedbackSubmitting ? '提交中…' : '提交反馈'}
                </button>
                <button
                  onClick={() => {
                    setShowFeedbackForm(false);
                    setFeedbackText('');
                  }}
                  className="rounded px-3 py-1 text-xs text-gray-400 hover:bg-gray-700"
                >
                  取消
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowFeedbackForm(true)}
              className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300"
            >
              <FlagIcon size={13} />
              发现不准确？提交反馈
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
      <div className="flex max-h-[85vh] w-[600px] max-w-[94vw] flex-col rounded-xl border border-gray-700 bg-gray-800 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-700 p-4">
          <div className="flex items-center gap-2">
            <SparklesIcon size={18} className="text-blue-400" />
            <h3 className="font-bold">简历摘要</h3>
            <span className="text-sm text-gray-400">
              {resume?.candidate_name}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:bg-gray-700 hover:text-white rounded"
            title="关闭"
          >
            <XIcon size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">{renderBody()}</div>

        <div className="flex items-center justify-between border-t border-gray-700 p-3">
          <span className="text-xs text-gray-500">
            {status === 'done' && generatedAt
              ? `生成于 ${formatTime(generatedAt)}`
              : 'AI 生成内容，仅供面试参考'}
          </span>
          {status === 'done' && (
            <button
              onClick={handleRegenerate}
              disabled={status === 'loading'}
              className="inline-flex items-center gap-1.5 rounded bg-gray-700 px-3 py-1.5 text-xs text-gray-200 hover:bg-gray-600 disabled:opacity-50"
            >
              <RefreshCwIcon size={13} />
              重新生成
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
