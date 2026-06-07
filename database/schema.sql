-- 岗位表
CREATE TABLE IF NOT EXISTS positions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    requirements_text TEXT,
    interview_framework TEXT
);

-- 简历表
CREATE TABLE IF NOT EXISTS resumes (
    id TEXT PRIMARY KEY,
    position_id TEXT NOT NULL,
    candidate_name TEXT NOT NULL,
    interview_time INTEGER NOT NULL,
    pdf_path TEXT NOT NULL,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_resumes_position ON resumes(position_id);
CREATE INDEX IF NOT EXISTS idx_resumes_time ON resumes(interview_time DESC);