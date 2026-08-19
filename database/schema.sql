-- 岗位表
CREATE TABLE IF NOT EXISTS positions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    requirements_text TEXT,
    interview_framework TEXT,
    scoring_templates TEXT DEFAULT '[]'
);

-- 简历表
CREATE TABLE IF NOT EXISTS resumes (
    id TEXT PRIMARY KEY,
    position_id TEXT NOT NULL,
    candidate_name TEXT NOT NULL,
    interview_time INTEGER NOT NULL,
    pdf_path TEXT NOT NULL,
    notes TEXT,
    checked_framework_items TEXT DEFAULT '[]',
    interview_round INTEGER DEFAULT 1,
    interview_direction TEXT DEFAULT '',
    custom_scoring_template TEXT,
    scores TEXT DEFAULT '[]',
    interview_conclusion TEXT DEFAULT '',
    resume_draft_text TEXT DEFAULT '',
    ai_summary TEXT,
    ai_summary_generated_at INTEGER,
    ai_summary_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_resumes_position ON resumes(position_id);
CREATE INDEX IF NOT EXISTS idx_resumes_time ON resumes(interview_time DESC);

-- AI 摘要反馈表
CREATE TABLE IF NOT EXISTS feedbacks (
    id TEXT PRIMARY KEY,
    resume_id TEXT NOT NULL,
    candidate_name TEXT NOT NULL,
    summary_snapshot TEXT,
    feedback_text TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feedbacks_resume ON feedbacks(resume_id);
CREATE INDEX IF NOT EXISTS idx_feedbacks_time ON feedbacks(created_at DESC);