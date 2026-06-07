import { useState, useEffect, useRef } from 'react';
import { useStore } from '../store';
import { api } from '../api/client';
import { CheckIcon, PlusIcon, XIcon } from 'lucide-react';

export default function InterviewPanel({ resume }) {
  const { selectedPosition, updatePosition } = useStore();
  const [requirements, setRequirements] = useState('');
  const [framework, setFramework] = useState([]);
  const [notes, setNotes] = useState([]);
  const [checkedItems, setCheckedItems] = useState(new Set());
  const [showAddFramework, setShowAddFramework] = useState(false);
  const [newFramework, setNewFramework] = useState({
    title: '',
    time_limit: 10,
  });
  const [startTime, setStartTime] = useState(null);

  const requirementsRef = useRef(null);
  const notesRef = useRef(null);

  useEffect(() => {
    if (selectedPosition) {
      setRequirements(selectedPosition.requirements_text || '');
      setFramework(selectedPosition.interview_framework || []);
    } else {
      setRequirements('');
      setFramework([]);
    }
  }, [selectedPosition]);

  useEffect(() => {
    if (resume) {
      setNotes(resume.notes || []);
      setCheckedItems(new Set());
      setStartTime(null);
    } else {
      setNotes([]);
      setCheckedItems(new Set());
      setStartTime(null);
    }
  }, [resume]);

  const debouncedSaveRequirements = useRef(setTimeout(() => {}, 0)).current;

  const handleRequirementsChange = value => {
    setRequirements(value);
    clearTimeout(debouncedSaveRequirements.current);
    debouncedSaveRequirements.current = setTimeout(() => {
      if (selectedPosition) {
        api.updateRequirements(selectedPosition.id, value);
        updatePosition(selectedPosition.id, { requirements_text: value });
      }
    }, 500);
  };

  const debouncedSaveNotes = useRef(setTimeout(() => {}, 0)).current;

  const handleNoteChange = (frameworkItemId, content) => {
    const newNotes = notes.filter(n => n.framework_item_id !== frameworkItemId);
    if (content.trim()) {
      newNotes.push({ framework_item_id: frameworkItemId, content });
    }
    setNotes(newNotes);

    clearTimeout(debouncedSaveNotes.current);
    debouncedSaveNotes.current = setTimeout(() => {
      if (resume) {
        api.updateNotes(resume.id, newNotes);
      }
    }, 500);
  };

  const getNote = frameworkItemId => {
    return (
      notes.find(n => n.framework_item_id === frameworkItemId)?.content || ''
    );
  };

  const handleAddFramework = () => {
    if (newFramework.title && selectedPosition) {
      const newFrameworkList = [
        ...framework,
        { id: Date.now(), ...newFramework },
      ];
      setFramework(newFrameworkList);
      api.updateFramework(selectedPosition.id, newFrameworkList);
      updatePosition(selectedPosition.id, {
        interview_framework: newFrameworkList,
      });
      setNewFramework({ title: '', time_limit: 10 });
      setShowAddFramework(false);
    }
  };

  const handleDeleteFramework = id => {
    if (selectedPosition) {
      const newFrameworkList = framework.filter(f => f.id !== id);
      setFramework(newFrameworkList);
      api.updateFramework(selectedPosition.id, newFrameworkList);
      updatePosition(selectedPosition.id, {
        interview_framework: newFrameworkList,
      });
    }
  };

  const handleStartInterview = () => {
    setStartTime(Date.now());
  };

  const getElapsedTime = () => {
    if (!startTime) return 0;
    return Math.floor((Date.now() - startTime) / 60000);
  };

  const isOverTime = timeLimit => {
    if (!startTime) return false;
    return getElapsedTime() > timeLimit;
  };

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
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-4 border-b border-gray-700">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-sm">岗位要求</h3>
          </div>
          <textarea
            ref={requirementsRef}
            value={requirements}
            onChange={e => handleRequirementsChange(e.target.value)}
            placeholder="粘贴岗位JD..."
            className="w-full h-32 bg-gray-700 text-white p-3 rounded text-sm resize-none"
          />
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">面试框架</h3>
            <button
              onClick={() => setShowAddFramework(!showAddFramework)}
              className="p-1 hover:bg-gray-700 rounded"
            >
              <PlusIcon size={16} />
            </button>
          </div>

          {showAddFramework && (
            <div className="mb-3 p-2 bg-gray-700 rounded">
              <input
                type="text"
                placeholder="环节名称"
                value={newFramework.title}
                onChange={e =>
                  setNewFramework({ ...newFramework, title: e.target.value })
                }
                className="w-full bg-gray-600 text-white p-2 rounded text-sm mb-2"
              />
              <input
                type="number"
                placeholder="时间限制(分钟)"
                value={newFramework.time_limit}
                onChange={e =>
                  setNewFramework({
                    ...newFramework,
                    time_limit: parseInt(e.target.value) || 0,
                  })
                }
                className="w-full bg-gray-600 text-white p-2 rounded text-sm mb-2"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleAddFramework}
                  disabled={!newFramework.title}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white py-1 rounded text-sm"
                >
                  添加
                </button>
                <button
                  onClick={() => setShowAddFramework(false)}
                  className="px-3 py-1 text-gray-400 hover:text-white text-sm"
                >
                  取消
                </button>
              </div>
            </div>
          )}

          {framework.length === 0 ? (
            <p className="text-gray-500 text-sm">暂无框架项</p>
          ) : (
            <div className="space-y-2">
              {framework.map((item, index) => (
                <div
                  key={item.id}
                  className={`p-2 rounded ${isOverTime(item.time_limit) ? 'bg-red-900/30 border border-red-700' : 'bg-gray-700'}`}
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={checkedItems.has(item.id)}
                      onChange={e => {
                        const newChecked = new Set(checkedItems);
                        if (e.target.checked) {
                          newChecked.add(item.id);
                        } else {
                          newChecked.delete(item.id);
                        }
                        setCheckedItems(newChecked);
                      }}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span
                          className={
                            checkedItems.has(item.id)
                              ? 'line-through text-gray-500'
                              : ''
                          }
                        >
                          {index + 1}. {item.title}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-gray-500">
                            {item.time_limit}分钟
                          </span>
                          {isOverTime(item.time_limit) && (
                            <span className="text-xs text-red-500">超时!</span>
                          )}
                          <button
                            onClick={() => handleDeleteFramework(item.id)}
                            className="p-0.5 hover:bg-red-600/50 rounded"
                          >
                            <XIcon size={12} />
                          </button>
                        </div>
                      </div>
                      <textarea
                        ref={notesRef}
                        value={getNote(item.id)}
                        onChange={e =>
                          handleNoteChange(item.id, e.target.value)
                        }
                        placeholder="添加备注..."
                        className="w-full mt-1 bg-gray-600 text-white p-2 rounded text-xs resize-none h-16"
                        disabled={!resume}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
