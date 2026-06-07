import { useState } from 'react';
import Sidebar from './components/Sidebar';
import PDFViewer from './components/PDFViewer';
import InterviewPanel from './components/InterviewPanel';
import { api } from './api/client';

export default function App() {
  const [resume, setResume] = useState(null);

  const handleResumeSelect = async resumeId => {
    const selected = await api.getResumeById(resumeId);
    setResume(selected);
  };

  return (
    <div className="flex h-screen bg-gray-900 text-white">
      <Sidebar onResumeSelect={handleResumeSelect} />
      <PDFViewer resume={resume} />
      <InterviewPanel resume={resume} />
    </div>
  );
}
