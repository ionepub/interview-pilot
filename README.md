# Interview Pilot - 本地面试管理助手

一个轻量级、零配置的本地面试管理工具，帮助面试官高效管理岗位、简历和面试笔记。

## 特性

- 📁 **岗位管理** - 创建和管理招聘岗位，支持自定义岗位要求和面试框架
- 📄 **简历预览** - 上传并预览 PDF 简历，支持缩放、滚动和面试草稿记录
- ✅ **面试框架** - 预设面试流程，每个环节可设置时间限制
- ⏱️ **计时提醒** - 实时显示已用时间，超时环节自动标红提醒
- 📝 **自动保存笔记** - 面试笔记和 PDF 草稿自动保存，与候选人关联
- 🔗 **简历链接恢复** - 选中简历后 URL 自动记录，刷新后可恢复当前简历
- 🔒 **完全本地化** - 所有数据存储在本地，无需云端服务
- 📊 **智能排序** - 简历列表按面试时间倒序排列，最新面试优先显示

## 技术栈

| 组件 | 技术选型 |
|------|----------|
| 后端 | Express.js |
| 数据库 | SQLite (better-sqlite3) |
| 前端 | React + Vite |
| 状态管理 | Zustand |
| PDF 渲染 | react-pdf |
| 样式 | Tailwind CSS |
| 图标 | lucide-react |

## 快速开始

### 环境要求

- Node.js >= 16.0
- npm 或 yarn

### 安装

```bash
# 克隆项目
git clone <repository-url>
cd interview-pilot

# 安装依赖
npm install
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

### 6. 超时提醒

当某个环节用时超过预设时间限制时，该环节会显示红色背景提醒。

## 项目结构

```
interview-pilot/
├── server.js              # Express 后端入口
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
│       ├── Sidebar.jsx          # 左侧岗位/简历管理
│       ├── PDFViewer.jsx        # 中间 PDF 查看器
│       └── InterviewPanel.jsx   # 右侧面试辅助面板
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

## 作者

Lan Zhaolong