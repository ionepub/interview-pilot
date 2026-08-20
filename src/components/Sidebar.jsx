import { useState, useEffect } from 'react';
import { useStore } from '../store';
import { api } from '../api/client';
import {
  PlusIcon,
  UploadIcon,
  TrashIcon,
  MessageSquareIcon,
} from 'lucide-react';
import FeedbackListModal from './FeedbackListModal';

export default function Sidebar({
  onResumeSelect,
  selectedResumeId,
  selectedResumePositionId,
}) {
  const {
    positions,
    setPositions,
    addPosition,
    deletePosition,
    selectedPosition,
    setSelectedPosition,
    setAppMode,
  } = useStore();
  const [showUpload, setShowUpload] = useState(null);
  const [uploadForm, setUploadForm] = useState({
    candidate_name: '',
    interview_time: '',
    interview_round: 1,
    file: null,
  });
  const [expandedPositions, setExpandedPositions] = useState(new Set());
  const [allResumes, setAllResumes] = useState([]);
  const [collapsed, setCollapsed] = useState(false);
  const [showFeedbackList, setShowFeedbackList] = useState(false);

  useEffect(() => {
    loadPositions();
  }, []);

  const loadPositions = async () => {
    const data = await api.getPositions();
    setPositions(data);
  };

  const handleCreatePosition = async () => {
    const name = prompt('输入岗位名称：');
    if (name) {
      const position = await api.createPosition({ name });
      addPosition(position);
    }
  };

  const handleDeletePosition = async (id, e) => {
    e.stopPropagation();
    if (confirm('确定删除该岗位及所有相关简历？')) {
      await api.deletePosition(id);
      deletePosition(id);
      if (selectedPosition?.id === id) setSelectedPosition(null);
    }
  };

  const handleUploadResume = async (e, positionId) => {
    e.stopPropagation();
    const formData = new FormData();
    formData.append('position_id', positionId);
    formData.append('candidate_name', uploadForm.candidate_name);
    formData.append('interview_time', uploadForm.interview_time);
    formData.append('interview_round', uploadForm.interview_round);
    formData.append('pdf', uploadForm.file);

    await api.createResume(formData);
    setShowUpload(null);
    setUploadForm({
      candidate_name: '',
      interview_time: '',
      interview_round: 1,
      file: null,
    });
    loadResumes();
  };

  const loadResumes = async () => {
    const resumes = await api.getResumes();
    setAllResumes(resumes);
  };

  useEffect(() => {
    loadResumes();
  }, [positions]);

  useEffect(() => {
    if (!selectedResumePositionId) return;

    setExpandedPositions(previous => {
      const nextExpanded = new Set(previous);
      nextExpanded.add(selectedResumePositionId);
      return nextExpanded;
    });
  }, [selectedResumePositionId]);

  const getResumesByPosition = positionId => {
    return allResumes
      .filter(r => r.position_id === positionId)
      .sort((a, b) => b.interview_time - a.interview_time);
  };

  const formatTime = timestamp => {
    return new Date(timestamp).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const toggleExpand = id => {
    const newExpanded = new Set(expandedPositions);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedPositions(newExpanded);
  };

  if (collapsed) {
    return (
      <div className="w-10 bg-gray-800 h-screen flex flex-col items-center border-r border-gray-700 py-4">
        <button
          onClick={() => setCollapsed(false)}
          className="text-gray-300 hover:text-white hover:bg-gray-700 rounded px-2 py-1"
          title="展开菜单"
        >
          ▶
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="w-64 bg-gray-800 h-screen flex flex-col border-r border-gray-700">
        <div className="p-4 border-b border-gray-700">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl font-bold">Interview Pilot</h1>
            <button
              onClick={() => setCollapsed(true)}
              className="text-gray-400 hover:text-white hover:bg-gray-700 rounded px-2 py-1"
              title="收起菜单"
            >
              ◀
            </button>
          </div>
          <button
            onClick={handleCreatePosition}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded flex items-center gap-2"
          >
            <PlusIcon size={16} />
            新建岗位
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {positions.map(position => {
            const resumes = getResumesByPosition(position.id);
            const isExpanded = expandedPositions.has(position.id);
            const isSelected = selectedPosition?.id === position.id;

            return (
              <div key={position.id} className="mb-2">
                <div
                  onClick={() => {
                    toggleExpand(position.id);
                    setSelectedPosition(position);
                  }}
                  className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors ${
                    isSelected ? 'bg-gray-700' : 'hover:bg-gray-700/50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">
                      {isExpanded ? '▼' : '▶'}
                    </span>
                    <span className="font-medium truncate">
                      {position.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        setSelectedPosition(position);
                        setAppMode('positionConfig');
                      }}
                      className="px-2 py-1 text-xs text-blue-400 hover:bg-gray-600 rounded"
                    >
                      配置
                    </button>
                    <button
                      onClick={e => handleDeletePosition(position.id, e)}
                      className="p-1 hover:bg-red-600/50 rounded"
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="ml-4 mt-1">
                    {resumes.length === 0 ? (
                      <div className="text-gray-500 text-sm py-2">暂无简历</div>
                    ) : (
                      resumes.map(resume => {
                        const isSelectedResume = selectedResumeId === resume.id;

                        return (
                          <div
                            key={resume.id}
                            onClick={() => {
                              setAppMode('interview');
                              onResumeSelect?.(resume.id);
                            }}
                            className={`p-2 text-sm rounded cursor-pointer transition-colors ${
                              isSelectedResume
                                ? 'bg-blue-600/25 text-white ring-1 ring-blue-500/50'
                                : 'text-gray-300 hover:bg-gray-700/30'
                            }`}
                          >
                            <div className="font-medium">
                              {resume.candidate_name}
                            </div>
                            <div
                              className={`text-xs ${
                                isSelectedResume
                                  ? 'text-blue-200'
                                  : 'text-gray-500'
                              }`}
                            >
                              第 {resume.interview_round || 1} 面 ·{' '}
                              {formatTime(resume.interview_time)}
                            </div>
                          </div>
                        );
                      })
                    )}

                    <button
                      onClick={e => {
                        e.stopPropagation();
                        setShowUpload(position.id);
                      }}
                      className="mt-2 w-full flex items-center gap-2 p-2 text-sm text-blue-400 hover:bg-gray-700/30 rounded"
                    >
                      <UploadIcon size={14} />
                      上传简历
                    </button>

                    {showUpload === position.id && (
                      <div className="mt-2 p-2 bg-gray-700 rounded">
                        <input
                          type="text"
                          placeholder="候选人姓名"
                          value={uploadForm.candidate_name}
                          onChange={e =>
                            setUploadForm({
                              ...uploadForm,
                              candidate_name: e.target.value,
                            })
                          }
                          className="w-full bg-gray-600 text-white p-2 rounded text-sm mb-2"
                        />
                        <input
                          type="datetime-local"
                          value={uploadForm.interview_time}
                          onChange={e =>
                            setUploadForm({
                              ...uploadForm,
                              interview_time: e.target.value,
                            })
                          }
                          className="w-full bg-gray-600 text-white p-2 rounded text-sm mb-2"
                        />
                        <select
                          value={uploadForm.interview_round}
                          onChange={e =>
                            setUploadForm({
                              ...uploadForm,
                              interview_round: parseInt(e.target.value),
                            })
                          }
                          className="w-full bg-gray-600 text-white p-2 rounded text-sm mb-2"
                        >
                          {[1, 2, 3, 4].map(round => (
                            <option key={round} value={round}>
                              第 {round} 面
                            </option>
                          ))}
                        </select>
                        <input
                          type="file"
                          accept=".pdf"
                          onChange={e =>
                            setUploadForm({
                              ...uploadForm,
                              file: e.target.files[0],
                            })
                          }
                          className="w-full bg-gray-600 text-white p-2 rounded text-sm mb-2"
                        />
                        <button
                          onClick={e => handleUploadResume(e, position.id)}
                          disabled={
                            !uploadForm.candidate_name ||
                            !uploadForm.interview_time ||
                            !uploadForm.file
                          }
                          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white py-2 rounded text-sm"
                        >
                          上传
                        </button>
                        <button
                          onClick={() => setShowUpload(null)}
                          className="w-full mt-2 text-gray-400 hover:text-white text-sm"
                        >
                          取消
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="shrink-0 border-t border-gray-700 p-2">
          <button
            onClick={() => setShowFeedbackList(true)}
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs text-gray-400 hover:bg-gray-700 hover:text-gray-200"
          >
            <MessageSquareIcon size={14} />
            反馈列表
          </button>
        </div>
      </div>

      {showFeedbackList && (
        <FeedbackListModal
          onClose={() => setShowFeedbackList(false)}
          onNavigateToResume={onResumeSelect}
        />
      )}
    </>
  );
}
