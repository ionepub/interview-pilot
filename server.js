const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const Database = require('better-sqlite3');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const ai = require('./ai');

const app = express();
const PORT = process.env.PORT || 3000;

const dbPath = path.join(__dirname, 'database', 'interview.db');
const uploadsDir = path.join(__dirname, 'data', 'pdfs');

async function initDB() {
  await fs.mkdir(path.dirname(dbPath), { recursive: true });
  await fs.mkdir(uploadsDir, { recursive: true });

  const schema = await fs.readFile(
    path.join(__dirname, 'database', 'schema.sql'),
    'utf-8'
  );
  const db = new Database(dbPath);
  db.exec(schema);
  const addColumnIfMissing = (table, column, definition) => {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some(existingColumn => existingColumn.name === column)) {
      db.prepare(
        `ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`
      ).run();
    }
  };
  addColumnIfMissing('positions', 'scoring_templates', "TEXT DEFAULT '[]'");
  addColumnIfMissing('resumes', 'checked_framework_items', "TEXT DEFAULT '[]'");
  addColumnIfMissing('resumes', 'interview_round', 'INTEGER DEFAULT 1');
  addColumnIfMissing('resumes', 'interview_direction', "TEXT DEFAULT ''");
  addColumnIfMissing('resumes', 'custom_scoring_template', 'TEXT');
  addColumnIfMissing('resumes', 'scores', "TEXT DEFAULT '[]'");
  addColumnIfMissing('resumes', 'interview_conclusion', "TEXT DEFAULT ''");
  addColumnIfMissing('resumes', 'resume_draft_text', "TEXT DEFAULT ''");
  addColumnIfMissing('resumes', 'ai_summary', 'TEXT');
  addColumnIfMissing('resumes', 'ai_summary_generated_at', 'INTEGER');
  addColumnIfMissing('resumes', 'ai_summary_error', 'TEXT');
  db.close();
  console.log('Database initialized');
}

initDB();

const db = new Database(dbPath);

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    await fs.mkdir(uploadsDir, { recursive: true });
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({ storage });

app.use(express.json());

app.get('/api/positions', (req, res) => {
  const positions = db.prepare('SELECT * FROM positions ORDER BY name').all();
  positions.forEach(p => {
    p.interview_framework = JSON.parse(p.interview_framework || '[]');
    p.scoring_templates = JSON.parse(p.scoring_templates || '[]');
  });
  res.json(positions);
});

app.post('/api/positions', (req, res) => {
  const { name, description = '' } = req.body;
  const id = uuidv4();
  const stmt = db.prepare(`
    INSERT INTO positions (id, name, description, requirements_text, interview_framework, scoring_templates)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(id, name, description, '', '[]', '[]');
  res.json({
    id,
    name,
    description,
    requirements_text: '',
    interview_framework: [],
    scoring_templates: [],
  });
});

app.put('/api/positions/:id', (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;
  const stmt = db.prepare(
    'UPDATE positions SET name = ?, description = ? WHERE id = ?'
  );
  stmt.run(name, description, id);
  res.json({ success: true });
});

app.delete('/api/positions/:id', (req, res) => {
  const { id } = req.params;
  db.prepare('DELETE FROM resumes WHERE position_id = ?').run(id);
  db.prepare('DELETE FROM positions WHERE id = ?').run(id);
  res.json({ success: true });
});

app.put('/api/positions/:id/requirements', (req, res) => {
  const { id } = req.params;
  const { requirements_text } = req.body;
  const stmt = db.prepare(
    'UPDATE positions SET requirements_text = ? WHERE id = ?'
  );
  stmt.run(requirements_text, id);
  res.json({ success: true });
});

app.put('/api/positions/:id/framework', (req, res) => {
  const { id } = req.params;
  const { interview_framework } = req.body;
  const stmt = db.prepare(
    'UPDATE positions SET interview_framework = ? WHERE id = ?'
  );
  stmt.run(JSON.stringify(interview_framework), id);
  res.json({ success: true });
});

app.put('/api/positions/:id/scoring-templates', (req, res) => {
  const { id } = req.params;
  const { scoring_templates } = req.body;
  const stmt = db.prepare(
    'UPDATE positions SET scoring_templates = ? WHERE id = ?'
  );
  stmt.run(JSON.stringify(scoring_templates), id);
  res.json({ success: true });
});

app.get('/api/resumes', (req, res) => {
  const { position_id } = req.query;
  let query = 'SELECT * FROM resumes';
  let params = [];

  if (position_id) {
    query += ' WHERE position_id = ?';
    params.push(position_id);
  }

  query += ' ORDER BY interview_time DESC';

  const resumes = db.prepare(query).all(...params);
  resumes.forEach(r => {
    r.notes = JSON.parse(r.notes || '[]');
    r.checked_framework_items = JSON.parse(r.checked_framework_items || '[]');
    r.custom_scoring_template = r.custom_scoring_template
      ? JSON.parse(r.custom_scoring_template)
      : null;
    r.scores = JSON.parse(r.scores || '[]');
    r.resume_draft_text = r.resume_draft_text || '';
    r.ai_summary = r.ai_summary ? JSON.parse(r.ai_summary) : null;
  });
  res.json(resumes);
});

app.post('/api/resumes', upload.single('pdf'), (req, res) => {
  const {
    position_id,
    candidate_name,
    interview_time,
    interview_round = '1',
    interview_direction = '',
  } = req.body;
  const id = uuidv4();
  const pdf_path = path.relative(__dirname, req.file.path);
  const round = Math.min(Math.max(parseInt(interview_round) || 1, 1), 4);
  const interviewTime = new Date(interview_time).getTime();

  const stmt = db.prepare(`
    INSERT INTO resumes (
      id,
      position_id,
      candidate_name,
      interview_time,
      pdf_path,
      notes,
      checked_framework_items,
      interview_round,
      interview_direction,
      custom_scoring_template,
      scores,
      interview_conclusion,
      resume_draft_text
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    position_id,
    candidate_name,
    interviewTime,
    pdf_path,
    '[]',
    '[]',
    round,
    interview_direction,
    null,
    '[]',
    '',
    ''
  );

  res.json({
    id,
    position_id,
    candidate_name,
    interview_time: interviewTime,
    pdf_path,
    notes: [],
    checked_framework_items: [],
    interview_round: round,
    interview_direction,
    custom_scoring_template: null,
    scores: [],
    interview_conclusion: '',
    resume_draft_text: '',
  });
});

app.get('/api/resumes/:id', (req, res) => {
  const { id } = req.params;
  const resume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(id);
  if (resume) {
    resume.notes = JSON.parse(resume.notes || '[]');
    resume.checked_framework_items = JSON.parse(
      resume.checked_framework_items || '[]'
    );
    resume.custom_scoring_template = resume.custom_scoring_template
      ? JSON.parse(resume.custom_scoring_template)
      : null;
    resume.scores = JSON.parse(resume.scores || '[]');
    resume.resume_draft_text = resume.resume_draft_text || '';
    resume.ai_summary = resume.ai_summary
      ? JSON.parse(resume.ai_summary)
      : null;
    res.json(resume);
  } else {
    res.status(404).json({ error: 'Resume not found' });
  }
});

app.delete('/api/resumes/:id', (req, res) => {
  const { id } = req.params;
  const resume = db
    .prepare('SELECT pdf_path FROM resumes WHERE id = ?')
    .get(id);
  if (resume) {
    const filePath = path.join(__dirname, resume.pdf_path);
    fs.unlink(filePath).catch(() => {});
  }
  db.prepare('DELETE FROM resumes WHERE id = ?').run(id);
  res.json({ success: true });
});

app.put('/api/resumes/:id/notes', (req, res) => {
  const { id } = req.params;
  const { notes } = req.body;
  const stmt = db.prepare('UPDATE resumes SET notes = ? WHERE id = ?');
  stmt.run(JSON.stringify(notes), id);
  res.json({ success: true });
});

app.put('/api/resumes/:id/checked-framework-items', (req, res) => {
  const { id } = req.params;
  const { checked_framework_items } = req.body;
  const stmt = db.prepare(
    'UPDATE resumes SET checked_framework_items = ? WHERE id = ?'
  );
  stmt.run(JSON.stringify(checked_framework_items), id);
  res.json({ success: true });
});

app.put('/api/resumes/:id/scoring', (req, res) => {
  const { id } = req.params;
  const {
    interview_direction = '',
    custom_scoring_template = null,
    scores = [],
  } = req.body;
  const stmt = db.prepare(`
    UPDATE resumes
    SET interview_direction = ?, custom_scoring_template = ?, scores = ?
    WHERE id = ?
  `);
  stmt.run(
    interview_direction,
    custom_scoring_template ? JSON.stringify(custom_scoring_template) : null,
    JSON.stringify(scores),
    id
  );
  res.json({ success: true });
});

app.put('/api/resumes/:id/conclusion', (req, res) => {
  const { id } = req.params;
  const { interview_conclusion = '' } = req.body;
  const stmt = db.prepare(
    'UPDATE resumes SET interview_conclusion = ? WHERE id = ?'
  );
  stmt.run(interview_conclusion, id);
  res.json({ success: true });
});

app.put('/api/resumes/:id/draft', (req, res) => {
  const { id } = req.params;
  const { resume_draft_text = '' } = req.body;
  const stmt = db.prepare(
    'UPDATE resumes SET resume_draft_text = ? WHERE id = ?'
  );
  stmt.run(resume_draft_text, id);
  res.json({ success: true });
});

app.get('/api/ai/status', async (req, res) => {
  try {
    res.json(await ai.getAiStatus());
  } catch (err) {
    res.status(500).json({ available: false, error: err.message });
  }
});

// 生成（或返回缓存的）候选人简历摘要
app.post('/api/resumes/:id/summary', async (req, res) => {
  const { id } = req.params;
  const { force = false } = req.body || {};
  const resume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(id);
  if (!resume) {
    return res.status(404).json({ error: 'Resume not found' });
  }

  if (!force && resume.ai_summary) {
    return res.json({
      summary: JSON.parse(resume.ai_summary),
      generated_at: resume.ai_summary_generated_at,
      cached: true,
      error: resume.ai_summary_error,
    });
  }

  try {
    const { content } = await ai.generateResumeSummary(
      resume.pdf_path,
      resume.candidate_name
    );
    const now = Date.now();
    db.prepare(
      'UPDATE resumes SET ai_summary = ?, ai_summary_generated_at = ?, ai_summary_error = NULL WHERE id = ?'
    ).run(JSON.stringify(content), now, id);
    res.json({
      summary: content,
      generated_at: now,
      cached: false,
      error: null,
    });
  } catch (err) {
    const status =
      err.code === 'NO_TEXT' || err.code === 'NOT_RESUME' ? 422 : 502;
    db.prepare('UPDATE resumes SET ai_summary_error = ? WHERE id = ?').run(
      err.message.slice(0, 500),
      id
    );
    res.status(status).json({ error: err.message });
  }
});

// 提交反馈（摘要准确性问题）
app.post('/api/feedback', (req, res) => {
  const { resume_id, candidate_name, summary_snapshot, feedback_text } =
    req.body;
  if (!resume_id || !feedback_text) {
    return res
      .status(400)
      .json({ error: '缺少必要字段 resume_id 或 feedback_text' });
  }
  const id = uuidv4();
  db.prepare(
    'INSERT INTO feedbacks (id, resume_id, candidate_name, summary_snapshot, feedback_text, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    id,
    resume_id,
    candidate_name || '',
    JSON.stringify(summary_snapshot || null),
    feedback_text,
    Date.now()
  );
  res.json({ success: true, id });
});

// 获取反馈列表
app.get('/api/feedback', (req, res) => {
  const items = db
    .prepare('SELECT * FROM feedbacks ORDER BY created_at DESC')
    .all();
  items.forEach(f => {
    f.summary_snapshot = f.summary_snapshot
      ? JSON.parse(f.summary_snapshot)
      : null;
  });
  res.json(items);
});

// 删除反馈（已处理）
app.delete('/api/feedback/:id', (req, res) => {
  db.prepare('DELETE FROM feedbacks WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

app.get('/files/:filename', (req, res) => {
  const { filename } = req.params;
  const filePath = path.join(uploadsDir, filename);
  res.sendFile(filePath);
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static('dist'));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    }
  });
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
