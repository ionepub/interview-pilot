import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import {
  XIcon,
  CheckCircleIcon,
  MessageSquareIcon,
  ExternalLinkIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from 'lucide-react';

export default function FeedbackListModal({ onClose, onNavigateToResume }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedSummary, setExpandedSummary] = useState(new Set());

  useEffect(() => {
    api
      .getFeedbackList()
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async id => {
    await api.deleteFeedback(id);
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const formatTime = ts =>
    new Date(ts).toLocaleString('zh-CN', { hour12: false });

  const truncateId = id => id?.slice(0, 8) || '—';
  const truncate = (text, len = 60) =>
    text && text.length > len ? text.slice(0, len) + '…' : text || '—';

  const getSummarySnippet = snapshot => {
    if (!snapshot) return '—';
    const s = snapshot.summary || snapshot.education || '';
    return truncate(s, 80);
  };

  const formatFullSummary = snapshot => {
    if (!snapshot) return null;
    const items = [];
    if (snapshot.education)
      items.push({ label: '教育背景', value: snapshot.education });
    if (snapshot.work_years)
      items.push({ label: '工作年限', value: snapshot.work_years });
    if (snapshot.skills?.length)
      items.push({ label: '技能栈', value: snapshot.skills.join('、') });
    if (snapshot.experience)
      items.push({ label: '工作经历', value: snapshot.experience });
    if (snapshot.highlights?.length)
      items.push({ label: '亮点', value: snapshot.highlights.join('；') });
    if (snapshot.risks?.length)
      items.push({ label: '风险', value: snapshot.risks.join('；') });
    if (snapshot.summary)
      items.push({ label: '总体评价', value: snapshot.summary });
    return items;
  };

  const toggleExpandSummary = id => {
    setExpandedSummary(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleNavigate = resumeId => {
    onNavigateToResume?.(resumeId);
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
      <div className="flex max-h-[85vh] w-[720px] max-w-[94vw] flex-col rounded-xl border border-gray-700 bg-gray-800 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-700 p-4">
          <div className="flex items-center gap-2">
            <MessageSquareIcon size={18} className="text-blue-400" />
            <h3 className="font-bold">反馈列表</h3>
            <span className="text-sm text-gray-400">
              {loading ? '' : `${items.length} 条`}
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

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="py-10 text-center text-sm text-gray-500">
              加载中…
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-500">
              暂无反馈
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs text-gray-400 border-b border-gray-700">
                  <th className="pb-2 pr-2 font-medium">候选人</th>
                  <th className="pb-2 pr-2 font-medium">简历 ID</th>
                  <th className="pb-2 pr-2 font-medium">摘要摘要</th>
                  <th className="pb-2 pr-2 font-medium">反馈内容</th>
                  <th className="pb-2 pr-2 font-medium whitespace-nowrap">
                    时间
                  </th>
                  <th className="pb-2 font-medium w-10" />
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const isExpanded = expandedSummary.has(item.id);
                  const fullSummaryItems = formatFullSummary(
                    item.summary_snapshot
                  );

                  return (
                    <React.Fragment key={item.id}>
                      <tr className="border-b border-gray-700/50 hover:bg-gray-700/30">
                        <td className="py-2 pr-2 text-gray-200 whitespace-nowrap">
                          {item.candidate_name || '—'}
                        </td>
                        <td className="py-2 pr-2">
                          <button
                            onClick={() => handleNavigate(item.resume_id)}
                            className="inline-flex items-center gap-1 font-mono text-xs text-blue-400 hover:text-blue-300 underline-offset-2 hover:underline"
                            title="点击跳转到该候选人简历"
                          >
                            {truncateId(item.resume_id)}
                            <ExternalLinkIcon size={11} />
                          </button>
                        </td>
                        <td className="py-2 pr-2 text-xs max-w-[160px] overflow-hidden">
                          <button
                            onClick={() => toggleExpandSummary(item.id)}
                            className="flex w-full items-start gap-1 text-left text-gray-400 hover:text-gray-200"
                            title={isExpanded ? '收起' : '展开完整摘要'}
                          >
                            {isExpanded ? (
                              <ChevronDownIcon
                                size={14}
                                className="mt-0.5 shrink-0"
                              />
                            ) : (
                              <ChevronRightIcon
                                size={14}
                                className="mt-0.5 shrink-0"
                              />
                            )}
                            <span className="truncate">
                              {getSummarySnippet(item.summary_snapshot)}
                            </span>
                          </button>
                        </td>
                        <td className="py-2 pr-2 text-gray-200 max-w-[200px]">
                          <div className="truncate" title={item.feedback_text}>
                            {item.feedback_text}
                          </div>
                        </td>
                        <td className="py-2 pr-2 text-gray-400 text-xs whitespace-nowrap">
                          {formatTime(item.created_at)}
                        </td>
                        <td className="py-2 text-right">
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-1 text-gray-500 hover:text-red-400 hover:bg-gray-700 rounded"
                            title="标记已处理"
                          >
                            <CheckCircleIcon size={14} />
                          </button>
                        </td>
                      </tr>
                      {isExpanded && fullSummaryItems && (
                        <tr className="border-b border-gray-700/50">
                          <td colSpan={6} className="px-8 py-3">
                            <div className="space-y-2">
                              {fullSummaryItems.map((field, i) => (
                                <div key={i} className="flex gap-3 text-xs">
                                  <span className="w-20 shrink-0 font-medium text-gray-500">
                                    {field.label}
                                  </span>
                                  <span className="text-gray-300 break-words">
                                    {field.value}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-gray-700 p-3">
          <span className="text-xs text-gray-500">
            已处理 / 删除的反馈不再显示
          </span>
          {items.length > 0 && (
            <button
              onClick={onClose}
              className="rounded bg-gray-700 px-3 py-1.5 text-xs text-gray-200 hover:bg-gray-600"
            >
              关闭
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
