/**
 * AI 服务模块：PDF 文本抽取 + 本地 Ollama 模型调用 + 简历摘要生成
 *
 * 设计约束（与 PRD 一致）：
 * - 默认走本地 Ollama，简历内容不出本机；
 * - 通过环境变量可配置模型与地址，未来扩展"脱敏后外呼"模式时只需替换 callLLM。
 */
const path = require('path');
const fs = require('fs').promises;
const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');

const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'deepseek-r1:1.5b';
const AI_TIMEOUT_MS = parseInt(process.env.AI_TIMEOUT_MS || '180000', 10);
const MAX_TEXT_CHARS = parseInt(process.env.AI_MAX_TEXT_CHARS || '6000', 10);

/** 从 PDF 文件中抽取文本（按页拼接，压缩空白）。扫描件返回空字符串。 */
async function extractPdfText(pdfPath) {
  const data = new Uint8Array(await fs.readFile(pdfPath));
  const doc = await pdfjs.getDocument({
    data,
    useSystemFonts: true,
    verbosity: 0, // 抑制 Node 环境下与渲染相关的警告
  }).promise;

  try {
    const pages = [];
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map(item => (typeof item.str === 'string' ? item.str : ''))
        .join(' ');
      pages.push(pageText);
      page.cleanup();
    }
    return pages.join('\n').replace(/\s+/g, ' ').trim();
  } finally {
    await doc.destroy();
  }
}

/** 调用本地 Ollama 生成接口，返回原始文本输出。 */
async function callLLM(prompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const res = await fetch(`${OLLAMA_HOST}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt,
        stream: false,
        format: 'json', // 请求 JSON 输出模式
        options: { temperature: 0.3 },
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Ollama 返回错误 ${res.status}: ${detail.slice(0, 200)}`);
    }

    const data = await res.json();
    return typeof data.response === 'string' ? data.response : '';
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(
        `本地模型生成超时（${Math.round(AI_TIMEOUT_MS / 1000)}秒），请检查 Ollama 状态后重试`
      );
    }
    if (err instanceof TypeError && err.cause?.code === 'ECONNREFUSED') {
      throw new Error(
        `无法连接本地 Ollama 服务（${OLLAMA_HOST}），请确认已运行 \`ollama serve\``
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** 剥离推理模型（如 deepseek-r1）输出的思考块。 */
function stripThinkBlocks(text) {
  return text
    .replace(/[\s\S]*?<\/think>/g, '')
    .replace(/<think>/g, '')
    .trim();
}

/** 宽松 JSON 提取：优先整体解析，失败则抓取第一个 {...} 块。 */
function extractJson(text) {
  const clean = stripThinkBlocks(text);
  try {
    return JSON.parse(clean);
  } catch {
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * 启发式检测提取的文本是否像简历，返回评分与判断结论。
 * 通过扫描时间段、章节标题、联系方式、技能列表、工作动词等特征综合判断。
 */
const RESUME_DETECT_THRESHOLD = parseInt(
  process.env.RESUME_DETECT_THRESHOLD || '3',
  10
);

function detectIfResume(text) {
  const signals = [];
  let score = 0;

  // 1. 时间段模式（高置信度，每条 2 分）
  const datePatterns = [
    /\d{4}\s*[-–]\s*\d{4}/,
    /\d{4}\s*[-–]\s*(?:Present|至今)/i,
    /\d{4}\s*年\s*[-–]\s*(?:\d{4}\s*年|至今)/,
  ];
  for (const pattern of datePatterns) {
    const matches = text.match(pattern);
    if (matches) {
      score += 2 * matches.length;
      signals.push(`时间段 x${matches.length}`);
    }
  }

  // 2. 简历章节标题（高置信度，每条 2 分）
  const sectionHeaders = [
    /\b(?:EXPERIENCE|EDUCATION|SKILLS|PROJECTS|EMPLOYMENT|WORK\s*HISTORY|PROFESSIONAL\s*EXPERIENCE|TECHNICAL\s*SKILLS|SUMMARY|CAREER)\b/i,
    /(?:工作经历|教育背景|项目经验|专业技能|个人简介|工作履历|项目经历|教育经历|自我评价|职业技能)/,
  ];
  for (const pattern of sectionHeaders) {
    const matches = text.match(pattern);
    if (matches) {
      score += 2 * matches.length;
      signals.push(`章节标题 x${matches.length}`);
    }
  }

  // 3. 联系方式（中置信度，每项 1 分）
  if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(text)) {
    score += 1;
    signals.push('邮箱');
  }
  if (/\d{3}-?\d{4}-?\d{4}/.test(text)) {
    // 宽松手机/电话格式
    score += 1;
    signals.push('电话');
  }
  if (/Phone|电话|手机|Contact|联系方式/.test(text)) {
    score += 1;
    signals.push('联系方式字段');
  }

  // 4. 技能列表特征（中置信度，命中 2 分）
  if (
    /(?:Skills?|技能|技术栈|专长|专业技能)\s*[:：].*(?:,|，|、)/i.test(text)
  ) {
    score += 2;
    signals.push('技能列表');
  }

  // 5. 工作相关动作动词（低置信度，>=2 个得 1 分）
  const workVerbs =
    /(?:负责|参与|设计|实现|开发|优化|维护|搭建|lead|built|developed|managed|designed|implemented|created)/gi;
  const verbMatches = text.match(workVerbs);
  if (verbMatches && verbMatches.length >= 2) {
    score += 1;
    signals.push(`工作动词 x${verbMatches.length}`);
  }

  return {
    isResume: score >= RESUME_DETECT_THRESHOLD,
    score,
    threshold: RESUME_DETECT_THRESHOLD,
    signals,
  };
}

const SUMMARY_PROMPT = (
  text,
  name
) => `你是一名资深技术面试官。下面是候选人${name}的简历文本，请为面试官生成一份面试准备用的结构化简历摘要。

要求：
1. 只输出一个 JSON 对象，不要输出任何其他文字、解释或 Markdown 代码块。
2. JSON 字段定义如下：
{
  "education": "教育背景（学校、学历、专业）；简历未提及则写'未提及'",
  "work_years": "估算的工作年限（如'5年'）；无法估算则写'未知'",
  "skills": ["技能栈，必须拆分为数组，每个元素只含一个技能或技能短语，共3-8项"],
  "experience": "工作经历概述：几段经历、岗位方向、所在公司类型（不要写具体公司名）、跳槽频率",
  "highlights": ["2-4条项目或能力亮点，每条一句话，包含具体技术关键词"],
  "risks": ["2-4条风险点或面试中待确认的点，例如频繁跳槽、空窗期、技能与岗位匹配存疑、简历描述含糊等；如确实没有明显风险点则写'无显著风险点'"],
  "summary": "一句话总体评价，50字以内"
}
3. 只基于简历原文判断，不要编造简历中不存在的信息；无法确定的在对应字段注明'待确认'。
4. 输出语言与简历语言一致（简历是中文则输出中文，英文则输出英文）。

简历文本：
${text}`;

/**
 * 生成简历摘要。
 * @param {string} pdfPath 相对项目根的 PDF 路径
 * @param {string} candidateName 候选人姓名（用于 prompt）
 * @returns {Promise<{content: object, raw: string, textLength: number}>}
 */
async function generateResumeSummary(pdfPath, candidateName = '该候选人') {
  const fullPath = path.join(__dirname, pdfPath);
  const text = await extractPdfText(fullPath);

  if (!text || text.length < 20) {
    const error = new Error(
      '无法从该 PDF 中提取有效文本（可能是扫描件或加密文件），请确认简历为可复制的文本型 PDF'
    );
    error.code = 'NO_TEXT';
    throw error;
  }

  // 内容预检：判断是否像简历，防止将非简历内容送入 LLM 产生幻觉
  const { isResume, score, threshold, signals } = detectIfResume(text);
  if (!isResume) {
    const errorDetail = { score, threshold, signals };
    const error = new Error(
      `该 PDF 内容未检测到足够的简历特征（得分 ${score}/${threshold}），无法生成摘要。请确认上传的是候选人简历 PDF。\n检测到的线索：${signals.length ? signals.join('、') : '无'}`
    );
    error.code = 'NOT_RESUME';
    error.detail = errorDetail;
    throw error;
  }

  const truncated = text.slice(0, MAX_TEXT_CHARS);
  const raw = await callLLM(SUMMARY_PROMPT(truncated, candidateName));
  const content = extractJson(raw);

  if (!content) {
    const error = new Error(
      '本地模型未能返回可解析的结构化结果，请重试或检查模型输出'
    );
    error.code = 'PARSE_FAILED';
    error.raw = raw.slice(0, 500);
    throw error;
  }

  return { content, raw, textLength: text.length };
}

/** 检查 Ollama 服务与模型是否可用。 */
async function getAiStatus() {
  try {
    const res = await fetch(`${OLLAMA_HOST}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok)
      return {
        available: false,
        host: OLLAMA_HOST,
        model: OLLAMA_MODEL,
        error: `HTTP ${res.status}`,
      };
    const data = await res.json();
    const installed = (data.models || []).some(m => m.name === OLLAMA_MODEL);
    return {
      available: true,
      host: OLLAMA_HOST,
      model: OLLAMA_MODEL,
      modelInstalled: installed,
      error: installed
        ? null
        : `模型 ${OLLAMA_MODEL} 未安装，请运行: ollama pull ${OLLAMA_MODEL}`,
    };
  } catch (err) {
    return {
      available: false,
      host: OLLAMA_HOST,
      model: OLLAMA_MODEL,
      error: `无法连接本地 Ollama（${OLLAMA_HOST}），请确认已运行 \`ollama serve\``,
    };
  }
}

module.exports = {
  extractPdfText,
  callLLM,
  generateResumeSummary,
  getAiStatus,
};
