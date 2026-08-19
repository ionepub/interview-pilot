# Interview Pilot - 本地面试管理助手

一个轻量级、零配置的本地面试管理工具，帮助面试官高效管理岗位、简历和面试笔记。

## 特性

- 📁 **岗位管理** - 创建和管理招聘岗位，支持自定义岗位要求和面试框架
- 📄 **简历预览** - 上传并预览 PDF 简历，支持缩放、滚动和面试草稿记录
- ✨ **AI 简历摘要** - 本地 Ollama 模型自动生成候选人画像卡片（教育背景、技能栈、亮点与风险点），面试前 30 秒进入状态
- ✅ **面试框架** - 预设面试流程，每个环节可设置时间限制
- ⏱️ **计时提醒** - 实时显示已用时间，超时环节自动标红提醒
- 📝 **自动保存笔记** - 面试笔记和 PDF 草稿自动保存，与候选人关联
- 🔗 **简历链接恢复** - 选中简历后 URL 自动记录，刷新后可恢复当前简历
- 🔒 **完全本地化** - 所有数据（含 AI 推理）均在本机完成，简历内容不出本机
- 📊 **智能排序** - 简历列表按面试时间倒序排列，最新面试优先显示

## 技术栈

| 组件 | 技术选型 |
|------|----------|
| 后端 | Express.js |
| 数据库 | SQLite (better-sqlite3) |
| 前端 | React + Vite |
| 状态管理 | Zustand |
| PDF 渲染 | react-pdf |
| PDF 文本抽取 | pdfjs-dist（服务端） |
| AI 推理 | Ollama（本地大模型） |
| 样式 | Tailwind CSS |
| 图标 | lucide-react |

## 快速开始

### 环境要求

- Node.js >= 16.0
- npm 或 yarn
- Ollama（AI 摘要功能需要，可选用更大模型替换）

### 安装

```bash
# 克隆项目
git clone <repository-url>
cd interview-pilot

# 安装依赖
npm install

# 安装 Ollama 并拉取模型（AI 摘要功能）
# 参考 https://ollama.com
ollama pull deepseek-r1:1.5b   # 或其他模型，如 qwen2.5:7b（效果更好）
```

### 启动

```bash
# 开发模式（推荐）
npm run dev

# 访问应用
open http://localhost:5173
```

开发模式下会同时启动：
- Express 后端服务（端口 3000）
- Vite 前端开发服务器（端口 5173）

### 生产部署

```bash
# 构建前端
npm run build

# 启动生产服务
npm start
```

## 使用说明

### 1. 创建岗位

点击左侧边栏的「新建岗位」按钮，输入岗位名称（如「高级前端工程师」）

### 2. 设置岗位要求

选中岗位后，在右侧边栏的「岗位要求」区域粘贴 JD 或输入要求内容。内容会自动保存。

### 3. 配置面试框架

在右侧边栏的「面试框架」区域，点击「+」按钮添加面试环节：

- 环节名称（如「自我介绍」、「项目深挖」）
- 时间限制（分钟）

示例框架：
```
1. 自我介绍 - 5分钟
2. 项目经验深挖 - 20分钟
3. 算法与数据结构 - 15分钟
4. 反问环节 - 10分钟
```

### 4. 上传简历

1. 展开岗位，点击「上传简历」
2. 填写候选人姓名和面试时间
3. 选择 PDF 文件并上传

### 5. 开始面试

1. 点击候选人姓名查看简历，页面 URL 会记录当前简历，刷新后自动恢复
2. 点击右侧「开始面试计时」
3. 按框架逐项进行面试，勾选已完成项
4. 每个环节下方可添加面试笔记，实时自动保存
5. PDF 底部可记录面试草稿和灵感，失焦或每 30 秒自动保存

### 6. AI 简历摘要

1. 选中候选人后，点击 PDF 工具栏右上角的「✨ AI 摘要」按钮
2. 首次点击会自动调用本地 Ollama 生成结构化摘要（教育背景、工作年限、技能栈、经历概述、亮点、风险/待确认点），通常需要 10~60 秒
3. 摘要生成后自动保存，下次打开直接显示；可点「重新生成」强制刷新
4. 摘要弹窗右上角绿色圆点表示该候选人已有摘要缓存

> 提示：`deepseek-r1:1.5b` 为轻量模型，效果有限。若机器配置允许，推荐 `ollama pull qwen2.5:7b` 或更大模型，质量提升明显。

### 7. 超时提醒

当某个环节用时超过预设时间限制时，该环节会显示红色背景提醒。

## 项目结构

```
interview-pilot/
├── server.js              # Express 后端入口
├── ai.js                  # AI 服务：PDF 文本抽取 + Ollama 调用 + 摘要生成
├── database/
│   └── schema.sql         # 数据库建表语句
│   └── interview.db       # SQLite 数据库文件（自动生成）
├── data/
│   └── pdfs/              # 上传的 PDF 简历存储目录
├── src/
│   ├── main.jsx           # React 应用入口
│   ├── App.jsx            # 主应用组件
│   ├── store.js           # Zustand 状态管理
│   ├── api/
│   │   └── client.js      # API 调用封装
│   └── components/
│       ├── Sidebar.jsx              # 左侧岗位/简历管理
│       ├── PDFViewer.jsx            # 中间 PDF 查看器
│       ├── InterviewPanel.jsx       # 右侧面试辅助面板
│       ├── PositionConfigPanel.jsx  # 岗位配置面板
│       └── ResumeSummaryModal.jsx   # AI 简历摘要弹窗
├── index.html             # HTML 模板
├── vite.config.js         # Vite 配置
├── tailwind.config.js     # Tailwind CSS 配置
└── package.json           # 项目配置
```

## 数据存储

- **数据库**：`database/interview.db` (SQLite)
- **文件**：`data/pdfs/` 目录下存储所有上传的 PDF 简历

所有数据均为本地存储，不上传至任何云端服务。

## API 接口

### 岗位管理

| 方法 | 端点 | 功能 |
|------|------|------|
| GET | `/api/positions` | 获取所有岗位 |
| POST | `/api/positions` | 创建新岗位 |
| PUT | `/api/positions/:id` | 更新岗位信息 |
| DELETE | `/api/positions/:id` | 删除岗位 |
| PUT | `/api/positions/:id/requirements` | 更新岗位要求 |
| PUT | `/api/positions/:id/framework` | 更新面试框架 |

### 简历管理

| 方法 | 端点 | 功能 |
|------|------|------|
| GET | `/api/resumes` | 获取简历列表（支持按岗位过滤） |
| POST | `/api/resumes` | 上传简历 (multipart/form-data) |
| GET | `/api/resumes/:id` | 获取单个简历详情 |
| DELETE | `/api/resumes/:id` | 删除简历 |
| PUT | `/api/resumes/:id/notes` | 更新面试笔记 |
| PUT | `/api/resumes/:id/draft` | 更新面试草稿 |

### 文件服务

| 方法 | 端点 | 功能 |
|------|------|------|
| GET | `/files/:filename` | 读取 PDF 文件 |

### AI 服务

| 方法 | 端点 | 功能 |
|------|------|------|
| GET | `/api/ai/status` | 检查 Ollama 服务与模型可用性 |
| POST | `/api/resumes/:id/summary` | 生成/获取简历摘要（body: `{force: true}` 强制重新生成） |

## AI 配置（环境变量）

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Ollama 服务地址 |
| `OLLAMA_MODEL` | `deepseek-r1:1.5b` | 使用的本地模型名 |
| `AI_TIMEOUT_MS` | `180000` | 模型生成超时（毫秒） |
| `AI_MAX_TEXT_CHARS` | `6000` | 送入模型的简历文本最大字符数 |
| `RESUME_DETECT_THRESHOLD` | `3` | 内容预检阈值：提取的文本得分 >= 此值才视为简历（防止幻觉） |
| `PORT` | `3000` | 后端服务端口 |

## 开发说明

### 添加新功能

1. **后端 API** - 在 `server.js` 中添加路由
2. **前端组件** - 在 `src/components/` 创建新组件
3. **状态管理** - 在 `src/store.js` 中扩展状态和方法
4. **API 调用** - 在 `src/api/client.js` 中封装请求

### 样式定制

使用 Tailwind CSS 类名，所有样式均为深色模式，基于 `gray-800/900` 色系。

### 数据库修改

编辑 `database/schema.sql`，删除现有的 `database/interview.db`，重启服务会自动重新创建数据库。

## 许可证

MIT License