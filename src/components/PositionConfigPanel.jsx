import { useEffect, useState, useCallback } from 'react';
import { PlusIcon, XIcon } from 'lucide-react';
import { api } from '../api/client';
import { useStore } from '../store';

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

export default function PositionConfigPanel() {
  const { selectedPosition, updatePosition } = useStore();
  const [requirements, setRequirements] = useState('');
  const [templates, setTemplates] = useState([]);
  const [saveStatus, setSaveStatus] = useState('');

  const showSavedStatus = useCallback(() => {
    setSaveStatus('保存成功');
    setTimeout(() => setSaveStatus(''), 3000);
  }, []);

  useEffect(() => {
    setRequirements(selectedPosition?.requirements_text || '');
    setTemplates(getUnifiedTemplates(selectedPosition));
  }, [selectedPosition]);

  const saveRequirements = async () => {
    if (!selectedPosition) return;

    await api.updateRequirements(selectedPosition.id, requirements);
    updatePosition(selectedPosition.id, { requirements_text: requirements });
    showSavedStatus();
  };

  const saveTemplates = async nextTemplates => {
    if (!selectedPosition) return;

    setTemplates(nextTemplates);
    await api.updateScoringTemplates(selectedPosition.id, nextTemplates);
    updatePosition(selectedPosition.id, { scoring_templates: nextTemplates });
    showSavedStatus();
  };

  const addTemplate = () => {
    saveTemplates([
      ...templates,
      { id: Date.now(), name: '新方向', dimensions: [] },
    ]);
  };

  const updateTemplate = (templateId, data) => {
    saveTemplates(
      templates.map(template =>
        template.id === templateId ? { ...template, ...data } : template
      )
    );
  };

  const deleteTemplate = templateId => {
    saveTemplates(templates.filter(template => template.id !== templateId));
  };

  const addDimension = templateId => {
    const template = templates.find(item => item.id === templateId);
    if (!template) return;

    updateTemplate(templateId, {
      dimensions: [
        ...(template.dimensions || []),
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

  const updateDimension = (templateId, dimensionId, data) => {
    const template = templates.find(item => item.id === templateId);
    if (!template) return;

    updateTemplate(templateId, {
      dimensions: (template.dimensions || []).map(dimension =>
        dimension.id === dimensionId ? { ...dimension, ...data } : dimension
      ),
    });
  };

  const deleteDimension = (templateId, dimensionId) => {
    const template = templates.find(item => item.id === templateId);
    if (!template) return;

    updateTemplate(templateId, {
      dimensions: (template.dimensions || []).filter(
        dimension => dimension.id !== dimensionId
      ),
    });
  };

  if (!selectedPosition) {
    return (
      <div className="w-96 bg-gray-800 border-l border-gray-700 h-screen p-4">
        <div className="text-gray-500 text-center mt-8">
          <p className="text-lg mb-2">请选择岗位</p>
          <p className="text-sm">在左侧点击岗位配置</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-96 bg-gray-800 border-l border-gray-700 h-screen flex flex-col">
      <div className="p-4 border-b border-gray-700">
        <h2 className="font-bold text-lg mb-1">岗位配置</h2>
        <p className="text-sm text-gray-400">{selectedPosition.name}</p>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-4 border-b border-gray-700">
          <h3 className="font-semibold text-sm mb-2">岗位要求</h3>
          <textarea
            value={requirements}
            onChange={e => setRequirements(e.target.value)}
            onBlur={saveRequirements}
            placeholder="粘贴岗位JD..."
            className="w-full h-36 bg-gray-700 text-white p-3 rounded text-sm resize-none"
          />
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">面试评估模板</h3>
            <button
              onClick={addTemplate}
              className="p-1 hover:bg-gray-700 rounded"
            >
              <PlusIcon size={16} />
            </button>
          </div>

          {templates.length === 0 ? (
            <p className="text-gray-500 text-sm">暂无模板</p>
          ) : (
            <div className="space-y-3">
              {templates.map(template => (
                <div key={template.id} className="p-3 bg-gray-700 rounded">
                  <div className="flex gap-2 mb-3">
                    <input
                      value={template.name}
                      onChange={e =>
                        updateTemplate(template.id, { name: e.target.value })
                      }
                      className="flex-1 bg-gray-600 text-white p-2 rounded text-sm"
                    />
                    <button
                      onClick={() => deleteTemplate(template.id)}
                      className="p-2 hover:bg-red-600/50 rounded"
                    >
                      <XIcon size={14} />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(template.dimensions || []).map(dimension => (
                      <div
                        key={dimension.id}
                        className="bg-gray-600 p-2 rounded"
                      >
                        <div className="flex gap-2 mb-2">
                          <input
                            value={dimension.name}
                            onChange={e =>
                              updateDimension(template.id, dimension.id, {
                                name: e.target.value,
                              })
                            }
                            placeholder="环节 / 评分项"
                            className="flex-1 bg-gray-500 text-white p-1 rounded text-xs"
                          />
                          <input
                            type="number"
                            value={dimension.time_limit}
                            onChange={e =>
                              updateDimension(template.id, dimension.id, {
                                time_limit: parseInt(e.target.value) || 0,
                              })
                            }
                            title="时间限制"
                            className="w-14 bg-gray-500 text-white p-1 rounded text-xs"
                          />
                          <input
                            type="number"
                            value={dimension.weight}
                            onChange={e =>
                              updateDimension(template.id, dimension.id, {
                                weight: parseInt(e.target.value) || 0,
                              })
                            }
                            title="权重"
                            className="w-14 bg-gray-500 text-white p-1 rounded text-xs"
                          />
                          <button
                            onClick={() =>
                              deleteDimension(template.id, dimension.id)
                            }
                            className="p-1 hover:bg-red-600/50 rounded"
                          >
                            <XIcon size={12} />
                          </button>
                        </div>
                        <textarea
                          value={dimension.description}
                          onChange={e =>
                            updateDimension(template.id, dimension.id, {
                              description: e.target.value,
                            })
                          }
                          placeholder="提问要点 / 评分说明..."
                          className="w-full bg-gray-500 text-white p-2 rounded text-xs resize-none h-16"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => addDimension(template.id)}
                    className="mt-2 w-full text-xs text-blue-400 hover:text-blue-300"
                  >
                    添加模板项
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {saveStatus && (
        <div className="fixed right-4 bottom-4 bg-green-600 text-white px-4 py-2 rounded shadow-lg text-sm">
          {saveStatus}
        </div>
      )}
    </div>
  );
}
