import { useState } from 'react';
import Sidebar from './components/Sidebar';
import PDFViewer from './components/PDFViewer';
import InterviewPanel from './components/InterviewPanel';
import PositionConfigPanel from './components/PositionConfigPanel';
import { api } from './api/client';
import { useStore } from './store';

export default function App() {
  const [resume, setResume] = useState(null);
  const { positions, appMode, setSelectedPosition, setAppMode } = useStore();

  const handleResumeSelect = async resumeId => {
    const selected = await api.getResumeById(resumeId);
    const position = positions.find(p => p.id === selected.position_id);
    if (position) setSelectedPosition(position);
    setAppMode('interview');
    setResume(selected);
  };

  return (
    <div className="flex h-screen bg-gray-900 text-white">
      <Sidebar onResumeSelect={handleResumeSelect} />
      <PDFViewer resume={resume} />
      {appMode === 'positionConfig' ? (
        <PositionConfigPanel />
      ) : (
        <InterviewPanel resume={resume} />
      )}
    </div>
  );
}
