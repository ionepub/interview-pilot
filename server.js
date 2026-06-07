const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const Database = require('better-sqlite3');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;

const dbPath = path.join(__dirname, 'database', 'interview.db');
const uploadsDir = path.join(__dirname, 'data', 'pdfs');

async function initDB() {
  await fs.mkdir(path.dirname(dbPath), { recursive: true });
  await fs.mkdir(uploadsDir, { recursive: true });

  const schema = await fs.readFile(path.join(__dirname, 'database', 'schema.sql'), 'utf-8');
  const db = new Database(dbPath);
  db.exec(schema);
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
  }
});

const upload = multer({ storage });

app.use(express.json());

app.get('/api/positions', (req, res) => {
  const positions = db.prepare('SELECT * FROM positions ORDER BY name').all();
  positions.forEach(p => {
    p.interview_framework = JSON.parse(p.interview_framework || '[]');
  });
  res.json(positions);
});

app.post('/api/positions', (req, res) => {
  const { name, description = '' } = req.body;
  const id = uuidv4();
  const stmt = db.prepare(`
    INSERT INTO positions (id, name, description, requirements_text, interview_framework)
    VALUES (?, ?, ?, ?, ?)
  `);
  stmt.run(id, name, description, '', '[]');
  res.json({ id, name, description, requirements_text: '', interview_framework: [] });
});

app.put('/api/positions/:id', (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;
  const stmt = db.prepare('UPDATE positions SET name = ?, description = ? WHERE id = ?');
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
  const stmt = db.prepare('UPDATE positions SET requirements_text = ? WHERE id = ?');
  stmt.run(requirements_text, id);
  res.json({ success: true });
});

app.put('/api/positions/:id/framework', (req, res) => {
  const { id } = req.params;
  const { interview_framework } = req.body;
  const stmt = db.prepare('UPDATE positions SET interview_framework = ? WHERE id = ?');
  stmt.run(JSON.stringify(interview_framework), id);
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
  });
  res.json(resumes);
});

app.post('/api/resumes', upload.single('pdf'), (req, res) => {
  const { position_id, candidate_name, interview_time } = req.body;
  const id = uuidv4();
  const pdf_path = path.relative(__dirname, req.file.path);

  const stmt = db.prepare(`
    INSERT INTO resumes (id, position_id, candidate_name, interview_time, pdf_path, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(id, position_id, candidate_name, new Date(interview_time).getTime(), pdf_path, '[]');

  res.json({
    id,
    position_id,
    candidate_name,
    interview_time: new Date(interview_time).getTime(),
    pdf_path,
    notes: []
  });
});

app.get('/api/resumes/:id', (req, res) => {
  const { id } = req.params;
  const resume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(id);
  if (resume) {
    resume.notes = JSON.parse(resume.notes || '[]');
    res.json(resume);
  } else {
    res.status(404).json({ error: 'Resume not found' });
  }
});

app.delete('/api/resumes/:id', (req, res) => {
  const { id } = req.params;
  const resume = db.prepare('SELECT pdf_path FROM resumes WHERE id = ?').get(id);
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