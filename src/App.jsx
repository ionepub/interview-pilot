import { useCallback, useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import PDFViewer from './components/PDFViewer';
import InterviewPanel from './components/InterviewPanel';
import PositionConfigPanel from './components/PositionConfigPanel';
import { api } from './api/client';
import { useStore } from './store';

export default function App() {
  const [resume, setResume] = useState(null);
  const { positions, appMode, setSelectedPosition, setAppMode } = useStore();

  const removeResumeIdFromUrl = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('resumeId');
    window.history.replaceState({}, '', url);
  }, []);

  const loadResumeById = useCallback(
    async resumeId => {
      if (!resumeId) return false;
      if (resume?.id === resumeId) {
        setAppMode('interview');
        return true;
      }

      try {
        const selected = await api.getResumeById(resumeId);
        setAppMode('interview');
        setResume(selected);
        return true;
      } catch {
        setResume(null);
        removeResumeIdFromUrl();
        return false;
      }
    },
    [removeResumeIdFromUrl, resume?.id, setAppMode]
  );

  const handleResumeSelect = async resumeId => {
    const loaded = await loadResumeById(resumeId);
    if (!loaded) return;

    const url = new URL(window.location.href);
    url.searchParams.set('resumeId', resumeId);
    window.history.pushState({ resumeId }, '', url);
  };

  useEffect(() => {
    const resumeId = new URLSearchParams(window.location.search).get(
      'resumeId'
    );
    if (resumeId) loadResumeById(resumeId);
  }, [loadResumeById]);

  useEffect(() => {
    const handlePopState = () => {
      const resumeId = new URLSearchParams(window.location.search).get(
        'resumeId'
      );
      if (resumeId) {
        loadResumeById(resumeId);
      } else {
        setResume(null);
        setAppMode('interview');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [loadResumeById, setAppMode]);

  useEffect(() => {
    if (!resume || !positions.length) return;

    const position = positions.find(p => p.id === resume.position_id);
    if (position) setSelectedPosition(position);
  }, [positions, resume, setSelectedPosition]);

  return (
    <div className="flex h-screen bg-gray-900 text-white">
      <Sidebar
        onResumeSelect={handleResumeSelect}
        selectedResumeId={resume?.id}
        selectedResumePositionId={resume?.position_id}
      />
      <PDFViewer resume={resume} />
      {appMode === 'positionConfig' ? (
        <PositionConfigPanel />
      ) : (
        <InterviewPanel resume={resume} />
      )}
    </div>
  );
}
