import { useState, useEffect, useRef, useCallback } from 'react';
import { useStore } from '../store';
import { api } from '../api/client';
import { PlusIcon, XIcon } from 'lucide-react';

function getUnifiedTemplates(position) {
  const templates = position?.scoring_templates || [];
  if (templates.length) {
    return templates.map(template => ({
      ...template,
      dimensions: (template.dimensions || []).map(dimension => ({
        time_limit: 0,
        weight: 0,
        description: '',
        ...dimension,
      })),
    }));
  }

  const framework = position?.interview_framework || [];
  if (!framework.length) return [];

  return [
    {
      id: 'default-template',
      name: '默认面试模板',
      dimensions: framework.map(item => ({
        id: item.id,
        name: item.title,
        time_limit: item.time_limit || 0,
        weight: 0,
        description: '',
      })),
    },
  ];
}

export default function InterviewPanel({ resume }) {
  const { selectedPosition } = useStore();
  const [templates, setTemplates] = useState([]);
  const [notes, setNotes] = useState([]);
  const [checkedItems, setCheckedItems] = useState(new Set());
  const [startTime, setStartTime] = useState(null);
  const [timerTick, setTimerTick] = useState(Date.now());
  const [interviewDirection, setInterviewDirection] = useState('');
  const [customScoringTemplate, setCustomScoringTemplate] = useState(null);
  const [scores, setScores] = useState([]);
  const [conclusion, setConclusion] = useState('');
  const [saveStatus, setSaveStatus] = useState('');
  const [showRequirements, setShowRequirements] = useState(false);
  const [showConclusionModal, setShowConclusionModal] = useState(false);

  const notesDirtyRef = useRef(false);
  const notesValueRef = useRef([]);
  const scoresDirtyRef = useRef(false);
  const scoresValueRef = useRef([]);
  const interviewDirectionRef = useRef('');
  const customScoringTemplateRef = useRef(null);
  const resumeRef = useRef(null);

  useEffect(() => {
    const unifiedTemplates = getUnifiedTemplates(selectedPosition);
    setTemplates(unifiedTemplates);
  }, [selectedPosition]);

  useEffect(() => {
    notesDirtyRef.current = false;
    scoresDirtyRef.current = false;
    resumeRef.current = resume;
    if (resume) {
      const nextNotes = resume.notes || [];
      const nextDirection = resume.interview_direction || '';
      const nextCustomTemplate = resume.custom_scoring_template || null;
      const nextScores = resume.scores || [];

      notesValueRef.current = nextNotes;
      scoresValueRef.current = nextScores;
      interviewDirectionRef.current = nextDirection;
      customScoringTemplateRef.current = nextCustomTemplate;
      setNotes(nextNotes);
      setCheckedItems(new Set(resume.checked_framework_items || []));
      setInterviewDirection(nextDirection);
      setCustomScoringTemplate(nextCustomTemplate);
      setScores(nextScores);
      setConclusion(resume.interview_conclusion || '');
      setStartTime(null);
    } else {
      notesValueRef.current = [];
      scoresValueRef.current = [];
      interviewDirectionRef.current = '';
      customScoringTemplateRef.current = null;
      setNotes([]);
      setCheckedItems(new Set());
      setInterviewDirection('');
      setCustomScoringTemplate(null);
      setScores([]);
      setConclusion('');
      setStartTime(null);
    }
  }, [resume]);

  const showSavedStatus = useCallback(() => {
    setSaveStatus('保存成功');
    setTimeout(() => setSaveStatus(''), 3000);
  }, []);

  const saveNotes = useCallback(async () => {
    const currentResume = resumeRef.current;
    if (!currentResume || !notesDirtyRef.current) return;

    await api.updateNotes(currentResume.id, notesValueRef.current);
    notesDirtyRef.current = false;
    showSavedStatus();
  }, [showSavedStatus]);

  useEffect(() => {
    const intervalId = setInterval(saveNotes, 30000);
    return () => clearInterval(intervalId);
  }, [saveNotes]);

  useEffect(() => {
    if (!startTime) return undefined;

    const intervalId = setInterval(() => {
      setTimerTick(Date.now());
    }, 1000);

    return () => clearInterval(intervalId);
  }, [startTime]);

  const activeTemplate = customScoringTemplate
    ? customScoringTemplate
    : templates.find(
        template =>
          String(template.id) === String(interviewDirection) ||
          template.name === interviewDirection
      );

  const handleNoteChange = (dimensionId, content) => {
    const newNotes = notes.filter(
      note => note.framework_item_id !== dimensionId
    );
    if (content.trim()) {
      newNotes.push({ framework_item_id: dimensionId, content });
    }
    notesDirtyRef.current = true;
    notesValueRef.current = newNotes;
    setNotes(newNotes);
  };

  const getNote = dimensionId => {
    return (
      notes.find(note => note.framework_item_id === dimensionId)?.content || ''
    );
  };

  const handleCheckedChange = (dimensionId, checked) => {
    if (!resume) return;

    const newChecked = new Set(checkedItems);
    if (checked) {
      newChecked.add(dimensionId);
    } else {
      newChecked.delete(dimensionId);
    }
    const checkedFrameworkItems = [...newChecked];
    setCheckedItems(newChecked);
    api
      .updateCheckedFrameworkItems(resume.id, checkedFrameworkItems)
      .then(showSavedStatus);
  };

  const saveResumeScoring = useCallback(
    async (nextDirection, nextCustomTemplate, nextScores) => {
      const currentResume = resumeRef.current;
      if (!currentResume) return;

      await api.updateResumeScoring(currentResume.id, {
        interview_direction: nextDirection,
        custom_scoring_template: nextCustomTemplate,
        scores: nextScores,
      });
      showSavedStatus();
    },
    [showSavedStatus]
  );

  const handleDirectionChange = value => {
    interviewDirectionRef.current = value;
    customScoringTemplateRef.current = null;
    setInterviewDirection(value);
    setCustomScoringTemplate(null);
    saveResumeScoring(value, null, scoresValueRef.current);
  };

  const handleUseCustomTemplate = () => {
    if (!activeTemplate) return;

    const customTemplate = {
      ...activeTemplate,
      id: Date.now(),
      name: `${activeTemplate.name}（个人）`,
    };
    customScoringTemplateRef.current = customTemplate;
    setCustomScoringTemplate(customTemplate);
    saveResumeScoring(
      String(activeTemplate.id),
      customTemplate,
      scoresValueRef.current
    );
  };

  const handleUpdateCustomTemplate = data => {
    if (!customScoringTemplate) return;

    const nextTemplate = { ...customScoringTemplate, ...data };
    customScoringTemplateRef.current = nextTemplate;
    setCustomScoringTemplate(nextTemplate);
    saveResumeScoring(
      interviewDirectionRef.current,
      nextTemplate,
      scoresValueRef.current
    );
  };

  const handleUpdateCustomDimension = (dimensionId, data) => {
    if (!customScoringTemplate) return;

    handleUpdateCustomTemplate({
      dimensions: (customScoringTemplate.dimensions || []).map(dimension =>
        dimension.id === dimensionId ? { ...dimension, ...data } : dimension
      ),
    });
  };

  const handleAddCustomDimension = () => {
    if (!customScoringTemplate) return;

    handleUpdateCustomTemplate({
      dimensions: [
        ...(customScoringTemplate.dimensions || []),
        {
          id: Date.now(),
          name: '新环节',
          time_limit: 10,
          weight: 0,
          description: '',
        },
      ],
    });
  };

  const handleDeleteCustomDimension = dimensionId => {
    if (!customScoringTemplate) return;

    handleUpdateCustomTemplate({
      dimensions: (customScoringTemplate.dimensions || []).filter(
        dimension => dimension.id !== dimensionId
      ),
    });
  };

  const handleScoreChange = (dimensionId, data) => {
    const nextScores = scores.some(score => score.dimension_id === dimensionId)
      ? scores.map(score =>
          score.dimension_id === dimensionId ? { ...score, ...data } : score
        )
      : [...scores, { dimension_id: dimensionId, ...data }];
    scoresDirtyRef.current = true;
    scoresValueRef.current = nextScores;
    setScores(nextScores);
  };

  const saveScores = useCallback(async () => {
    if (!resumeRef.current || !scoresDirtyRef.current) return;

    await saveResumeScoring(
      interviewDirectionRef.current,
      customScoringTemplateRef.current,
      scoresValueRef.current
    );
    scoresDirtyRef.current = false;
  }, [saveResumeScoring]);

  const getScore = dimensionId => {
    return scores.find(score => score.dimension_id === dimensionId) || {};
  };

  const handleStartInterview = () => {
    const now = Date.now();
    setTimerTick(now);
    setStartTime(now);
  };

  const getElapsedTime = () => {
    if (!startTime) return 0;
    return Math.floor((timerTick - startTime) / 60000);
  };

  const isOverTime = timeLimit => {
    if (!startTime || !timeLimit) return false;
    return getElapsedTime() > timeLimit;
  };

  const buildConclusion = () => {
    const itemLines = (activeTemplate?.dimensions || []).map(dimension => {
      const score = getScore(dimension.id);
      const note = getNote(dimension.id);
      const status = checkedItems.has(dimension.id) ? '已完成' : '未完成';
      return [
        `- ${dimension.name}：${status}`,
        `  时间：${dimension.time_limit || 0}分钟；权重：${dimension.weight || 0}%`,
        `  评分：${score.value || '未评分'}${score.comment ? `；${score.comment}` : ''}`,
        `  备注：${note || '无'}`,
      ].join('\n');
    });

    return [
      `候选人：${resume?.candidate_name || ''}`,
      `岗位：${selectedPosition?.name || ''}`,
      `面试轮次：第 ${resume?.interview_round || 1} 面`,
      `方向：${interviewDirection || '未选择'}`,
      '',
      '面试记录：',
      itemLines.length ? itemLines.join('\n') : '- 暂无记录',
      '',
      '优势：',
      '请补充候选人的主要优势。',
      '',
      '不足：',
      '请补充候选人的不足或待确认点。',
      '',
      '风险：',
      '请补充录用风险和后续跟进事项。',
    ].join('\n');
  };

  const handleGenerateConclusion = () => {
    setConclusion(buildConclusion());
  };

  const handleSaveConclusion = () => {
    if (!resume) return;

    api.updateConclusion(resume.id, conclusion).then(showSavedStatus);
  };

  const handleCopyConclusion = async () => {
    await navigator.clipboard.writeText(conclusion);
    showSavedStatus();
  };

  const selectedTemplateValue = activeTemplate ? String(activeTemplate.id) : '';

  if (!selectedPosition) {
    return (
      <div className="w-96 bg-gray-800 border-l border-gray-700 h-screen p-4">
        <div className="text-gray-500 text-center mt-8">
          <p className="text-lg mb-2">请选择岗位</p>
          <p className="text-sm">在左侧点击岗位名称</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-96 bg-gray-800 border-l border-gray-700 h-screen flex flex-col">
      <div className="p-4 border-b border-gray-700">
        <h2 className="font-bold text-lg mb-1">{selectedPosition.name}</h2>
        <p className="text-sm text-gray-400">
          {resume?.candidate_name || '未选择候选人'}
          {resume ? ` · 第 ${resume.interview_round || 1} 面` : ''}
        </p>
        {startTime && (
          <div className="mt-2 flex items-center gap-2">
            <span className="text-sm">已进行: {getElapsedTime()} 分钟</span>
            <button
              onClick={() => setStartTime(null)}
              className="text-xs px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded"
            >
              重置计时
            </button>
          </div>
        )}
        {!startTime && resume && (
          <button
            onClick={handleStartInterview}
            className="mt-2 w-full bg-green-600 hover:bg-green-700 py-2 rounded text-sm"
          >
            开始面试计时
          </button>
        )}
        <button
          onClick={() => setShowRequirements(!showRequirements)}
          className="mt-2 text-xs text-blue-400 hover:text-blue-300"
        >
          {showRequirements ? '收起岗位要求' : '展开岗位要求'}
        </button>
        {showRequirements && (
          <div className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded bg-gray-700 p-3 text-xs text-gray-200">
            {selectedPosition.requirements_text || '暂无岗位要求'}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-4 border-b border-gray-700">
          <h3 className="font-semibold text-sm mb-3">面试模板</h3>
          {!resume ? (
            <p className="text-gray-500 text-sm">请选择候选人后开始面试</p>
          ) : (
            <>
              <select
                value={selectedTemplateValue}
                onChange={e => handleDirectionChange(e.target.value)}
                className="w-full bg-gray-700 text-white p-2 rounded text-sm mb-2"
              >
                <option value="">选择面试方向</option>
                {templates.map(template => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>

              {activeTemplate && !customScoringTemplate && (
                <button
                  onClick={handleUseCustomTemplate}
                  className="w-full bg-gray-700 hover:bg-gray-600 py-2 rounded text-xs"
                >
                  为该候选人使用自定义模板
                </button>
              )}
            </>
          )}
        </div>

        {customScoringTemplate && (
          <div className="p-4 border-b border-gray-700">
            <h3 className="font-semibold text-sm mb-3">个人自定义模板</h3>
            <input
              value={customScoringTemplate.name}
              onChange={e =>
                handleUpdateCustomTemplate({ name: e.target.value })
              }
              className="w-full bg-gray-700 text-white p-2 rounded text-sm mb-2"
            />
            {(customScoringTemplate.dimensions || []).map(dimension => (
              <div key={dimension.id} className="bg-gray-700 p-2 rounded mb-2">
                <div className="flex gap-2 mb-2">
                  <input
                    value={dimension.name}
                    onChange={e =>
                      handleUpdateCustomDimension(dimension.id, {
                        name: e.target.value,
                      })
                    }
                    className="flex-1 bg-gray-600 text-white p-1 rounded text-xs"
                  />
                  <input
                    type="number"
                    value={dimension.time_limit}
                    onChange={e =>
                      handleUpdateCustomDimension(dimension.id, {
                        time_limit: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-14 bg-gray-600 text-white p-1 rounded text-xs"
                  />
                  <input
                    type="number"
                    value={dimension.weight}
                    onChange={e =>
                      handleUpdateCustomDimension(dimension.id, {
                        weight: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-14 bg-gray-600 text-white p-1 rounded text-xs"
                  />
                  <button
                    onClick={() => handleDeleteCustomDimension(dimension.id)}
                    className="p-1 hover:bg-red-600/50 rounded"
                  >
                    <XIcon size={12} />
                  </button>
                </div>
                <textarea
                  value={dimension.description}
                  onChange={e =>
                    handleUpdateCustomDimension(dimension.id, {
                      description: e.target.value,
                    })
                  }
                  className="w-full bg-gray-600 text-white p-2 rounded text-xs resize-none h-14"
                />
              </div>
            ))}
            <button
              onClick={handleAddCustomDimension}
              className="w-full flex justify-center items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
            >
              <PlusIcon size={12} />
              添加个人模板项
            </button>
          </div>
        )}

        <div className="p-4">
          <h3 className="font-semibold text-sm mb-3">面试记录与评分</h3>
          {!activeTemplate ? (
            <p className="text-gray-500 text-sm">
              请选择或在岗位配置中创建模板
            </p>
          ) : (
            <div className="space-y-3">
              {(activeTemplate.dimensions || []).map((dimension, index) => {
                const score = getScore(dimension.id);
                return (
                  <div
                    key={dimension.id}
                    className={`p-3 rounded ${isOverTime(dimension.time_limit) ? 'bg-red-900/30 border border-red-700' : 'bg-gray-700'}`}
                  >
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={checkedItems.has(dimension.id)}
                        onChange={e =>
                          handleCheckedChange(dimension.id, e.target.checked)
                        }
                        disabled={!resume}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div
                              className={
                                checkedItems.has(dimension.id)
                                  ? 'line-through text-gray-500'
                                  : ''
                              }
                            >
                              {index + 1}. {dimension.name}
                            </div>
                            <div className="text-xs text-gray-400 mt-1">
                              {dimension.time_limit || 0}分钟 · 权重{' '}
                              {dimension.weight || 0}%
                            </div>
                          </div>
                          {isOverTime(dimension.time_limit) && (
                            <span className="text-xs text-red-500">超时!</span>
                          )}
                        </div>
                        {dimension.description && (
                          <p className="text-xs text-gray-400 mt-2 whitespace-pre-wrap">
                            {dimension.description}
                          </p>
                        )}
                        <textarea
                          value={getNote(dimension.id)}
                          onChange={e =>
                            handleNoteChange(dimension.id, e.target.value)
                          }
                          onBlur={saveNotes}
                          placeholder="面试备注..."
                          className="w-full mt-2 bg-gray-600 text-white p-2 rounded text-xs resize-none h-16"
                          disabled={!resume}
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={score.value || ''}
                          onChange={e =>
                            handleScoreChange(dimension.id, {
                              value: e.target.value,
                            })
                          }
                          onBlur={saveScores}
                          placeholder="分数"
                          className="w-full bg-gray-600 text-white p-2 rounded text-xs mt-2"
                          disabled={!resume}
                        />
                        <textarea
                          value={score.comment || ''}
                          onChange={e =>
                            handleScoreChange(dimension.id, {
                              comment: e.target.value,
                            })
                          }
                          onBlur={saveScores}
                          placeholder="评分评价..."
                          className="w-full mt-2 bg-gray-600 text-white p-2 rounded text-xs resize-none h-14"
                          disabled={!resume}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-700">
          <button
            onClick={() => setShowConclusionModal(true)}
            disabled={!resume}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 py-2 rounded text-sm"
          >
            面试结论
          </button>
        </div>
      </div>

      {showConclusionModal && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60">
          <div className="w-[640px] max-w-[90vw] rounded bg-gray-800 p-4 shadow-xl border border-gray-700">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">面试结论</h3>
              <button
                onClick={() => setShowConclusionModal(false)}
                className="p-1 hover:bg-gray-700 rounded"
              >
                <XIcon size={16} />
              </button>
            </div>
            <div className="flex gap-2 mb-2">
              <button
                onClick={handleGenerateConclusion}
                disabled={!resume}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 py-2 rounded text-sm"
              >
                生成预览
              </button>
              <button
                onClick={handleSaveConclusion}
                disabled={!resume}
                className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-600 py-2 rounded text-sm"
              >
                保存结论
              </button>
            </div>
            <textarea
              value={conclusion}
              onChange={e => setConclusion(e.target.value)}
              placeholder="生成后可在这里调整和补充面试结论..."
              className="w-full bg-gray-700 text-white p-3 rounded text-xs resize-none h-80"
              disabled={!resume}
            />
            <button
              onClick={handleCopyConclusion}
              disabled={!resume || !conclusion}
              className="mt-2 w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 py-2 rounded text-sm"
            >
              一键复制面试结论
            </button>
          </div>
        </div>
      )}

      {saveStatus && (
        <div className="fixed right-4 bottom-4 bg-green-600 text-white px-4 py-2 rounded shadow-lg text-sm">
          {saveStatus}
        </div>
      )}
    </div>
  );
}
