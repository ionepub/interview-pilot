const BASE_URL = '/api';

export const api = {
  async getPositions() {
    const res = await fetch(`${BASE_URL}/positions`);
    return res.json();
  },

  async createPosition(data) {
    const res = await fetch(`${BASE_URL}/positions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async updatePosition(id, data) {
    const res = await fetch(`${BASE_URL}/positions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async deletePosition(id) {
    const res = await fetch(`${BASE_URL}/positions/${id}`, {
      method: 'DELETE',
    });
    return res.json();
  },

  async updateRequirements(id, requirements_text) {
    const res = await fetch(`${BASE_URL}/positions/${id}/requirements`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requirements_text }),
    });
    return res.json();
  },

  async updateFramework(id, interview_framework) {
    const res = await fetch(`${BASE_URL}/positions/${id}/framework`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interview_framework }),
    });
    return res.json();
  },

  async updateScoringTemplates(id, scoring_templates) {
    const res = await fetch(`${BASE_URL}/positions/${id}/scoring-templates`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scoring_templates }),
    });
    return res.json();
  },

  async getResumes(position_id) {
    const url = position_id
      ? `${BASE_URL}/resumes?position_id=${position_id}`
      : `${BASE_URL}/resumes`;
    const res = await fetch(url);
    return res.json();
  },

  async getResumeById(id) {
    const res = await fetch(`${BASE_URL}/resumes/${id}`);
    if (!res.ok) throw new Error('Resume not found');
    return res.json();
  },

  async createResume(formData) {
    const res = await fetch(`${BASE_URL}/resumes`, {
      method: 'POST',
      body: formData,
    });
    return res.json();
  },

  async deleteResume(id) {
    const res = await fetch(`${BASE_URL}/resumes/${id}`, {
      method: 'DELETE',
    });
    return res.json();
  },

  async updateNotes(resumeId, notes) {
    const res = await fetch(`${BASE_URL}/resumes/${resumeId}/notes`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes }),
    });
    return res.json();
  },

  async updateCheckedFrameworkItems(resumeId, checkedFrameworkItems) {
    const res = await fetch(
      `${BASE_URL}/resumes/${resumeId}/checked-framework-items`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checked_framework_items: checkedFrameworkItems,
        }),
      }
    );
    return res.json();
  },

  async updateResumeScoring(resumeId, data) {
    const res = await fetch(`${BASE_URL}/resumes/${resumeId}/scoring`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async updateConclusion(resumeId, interview_conclusion) {
    const res = await fetch(`${BASE_URL}/resumes/${resumeId}/conclusion`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interview_conclusion }),
    });
    return res.json();
  },

  async updateResumeDraft(resumeId, resume_draft_text) {
    const res = await fetch(`${BASE_URL}/resumes/${resumeId}/draft`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resume_draft_text }),
    });
    return res.json();
  },

  async getAiStatus() {
    const res = await fetch(`${BASE_URL}/ai/status`);
    return res.json();
  },

  async getResumeSummary(resumeId, force = false) {
    const res = await fetch(`${BASE_URL}/resumes/${resumeId}/summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '摘要生成失败');
    return data;
  },

  async createFeedback({
    resume_id,
    candidate_name,
    summary_snapshot,
    feedback_text,
  }) {
    const res = await fetch(`${BASE_URL}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resume_id,
        candidate_name,
        summary_snapshot,
        feedback_text,
      }),
    });
    return res.json();
  },

  async getFeedbackList() {
    const res = await fetch(`${BASE_URL}/feedback`);
    return res.json();
  },

  async deleteFeedback(id) {
    const res = await fetch(`${BASE_URL}/feedback/${id}`, {
      method: 'DELETE',
    });
    return res.json();
  },
};

export const getFileUrl = filename => `/files/${filename}`;
