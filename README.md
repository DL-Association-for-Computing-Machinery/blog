# ECUT · 计协博客

面向东华理工大学计算机协会的技术博客。使用 **React + Express + Prisma + PostgreSQL**，图片存入独立的 S3 兼容对象存储。目录按 `fd / bd / db` 拆分。

视觉参考用户提供的[协会落地页 feat-reconstruct-lxw 分支](https://github.com/DL-Association-for-Computing-Machinery/association-website/tree/feat-reconstruct-lxw)：浅色点阵纸面、海军蓝标题、青蓝色强调、橙色点缀、终端与代码元素。这里重新设计了适合阅读的博客布局，插画由 CSS / SVG 构成。页面字体随应用自托管，无需访问外部字体服务。

## 已实现

- 首页文章流、五个分类、标签筛选、搜索、时间排序、分页、归档、协会介绍。
- Markdown / GFM 阅读，代码块、目录、封面、阅读时间、链接分享。
- 注册、登录、退出；作者维护自己的文章，管理员可管理文章和评论。
- 写作、预览、本机自动草稿、服务器草稿、发布、编辑、删除。
- 评论、回复、分页和作者删除；文章删除时级联删除评论。
- 封面和正文图片上传；PNG / JPEG / WebP，最大 8 MB，检查文件头。
- 本机收藏、深浅主题、键盘搜索、移动端单列阅读、减少动画偏好。

首页自带 6 篇原创示例文章和虚构示例作者，便于演示。活动文章明确标注为示例。正式运营时请替换为协会实际内容。示例作者使用随机密码，没有通用默认登录密码；可以直接注册自己的账号。

![桌面首页](docs/previews/home-desktop.png)

另见 [深色模式](docs/previews/home-dark.png)、[手机首页](docs/previews/home-mobile.png)、[文章页](docs/previews/article-desktop.png)。

## 项目架构与代码入口

```text
fd/                 React 19 + Vite + TypeScript
  src/              页面、组件、样式、API 调用
bd/                 Express 5 + TypeScript
  src/              路由、认证、权限、对象存储上传
  prisma/           Schema、迁移、示例数据和种子脚本
  test/             密码和文件校验测试
db/
  compose.yaml              PostgreSQL + 单节点 MinIO 开发环境
  compose.distributed.yaml  四节点、八数据卷 MinIO 配置
  storage-nginx.conf        分布式存储统一入口
  dev-services.mjs          无 Docker 时的本地联调工具
tests/              Playwright 浏览器和真实 API 集成测试
docs/previews/      实际运行截图
deploy/             同机 HTTPS 反向代理示例
```

## 启动

要求 Node.js 22.12+、npm；标准开发环境还需要启动 Docker Engine。以下命令从项目根目录执行，文件复制命令使用 Git Bash；PowerShell 可用 `Copy-Item bd/.env.example bd/.env`。

首次配置：

```bash
npm ci
cp bd/.env.example bd/.env
docker compose -f db/compose.yaml up -d
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

已有 `bd/.env` 时保留自己的配置。等待 PostgreSQL 就绪、`storage-init` 成功退出后再上传图片。

- 网页：<http://localhost:5173>
- API 健康检查：<http://localhost:4000/api/health>
- MinIO 控制台：<http://localhost:9001>（开发凭据见 `.env.example`）

Vite 固定监听 5173，将 `/api` 请求转发到本机 API。它和后端都优先使用进程环境中的 `PORT`，其次读取 `bd/.env`，默认 4000。改端口后重启开发服务。开发环境允许 localhost、127.0.0.1 和内网 IP 的 5173 端口访问。开发服务器离线时可以阅读示例或写本机草稿。生产构建遇到 API 故障会显示重试入口。

### 没有启动 Docker 时

提供了本地 PostgreSQL 17 和 S3rver 协议模拟器，用于开发联调。**S3rver 不是分布式存储，也不用于生产部署。** 与 Docker 方式二选一，避免端口冲突。

```bash
# 完成 npm ci 与 bd/.env 配置后，在第一个终端保持运行
npm run dev:services

# 在第二个终端执行
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

如果 5432 已被占用，在 `bd/.env` 的 `DATABASE_URL` 中指定一个空闲端口，例如 55432。本地工具会读取该端口。Docker 方式则需同时调整 PostgreSQL 的宿主机端口映射。

为兼容 Windows 中文项目路径，本地工具将 PostgreSQL 运行文件和数据库放到系统临时目录中的 `ecut-*` 子目录，启动时输出准确路径；模拟对象存放在项目 `.local/media`。这些数据仅用于开发，可被系统临时文件清理影响。需要长期保存的数据请使用 Docker 数据卷或独立 PostgreSQL。停止工具使用所在终端的 Ctrl+C。

## 数据与分布式文件存储

```mermaid
flowchart LR
  Browser[React 浏览器] -->|页面与同源 /api| Gateway[Vite 开发代理 / Nginx HTTPS]
  Gateway -->|页面与静态资源| Web[开发模块 / fd/dist]
  Gateway -->|保留 /api 路径| API[Express]
  API --> Prisma[Prisma]
  Prisma --> DB[(PostgreSQL)]
  API -->|上传图片| Storage[S3 接口 / MinIO 集群]
  Browser -->|图片 URL| Storage
```

关系模型使用独立的 User、Session、Post、Category、Tag、PostTag、Comment、Asset 表。文章和标签通过联合主键关联；评论有父评论关系；文章状态、发布时间、作者、分类、评论时间等查询字段建立索引。数据库迁移已经随代码提供。

| 要查的功能 | 从哪里读 |
| --- | --- |
| 页面入口、路由、会话、站内搜索 | `fd/src/main.tsx` → `App.tsx`、`context.ts`；HTTP 请求统一经过 `api.ts` |
| 文章列表、阅读、写作、归档与个人文章 | `fd/src/Home.tsx`、`Article.tsx`、`Editor.tsx`、`Pages.tsx` |
| 服务监听、鉴权、路由和上传 | `bd/src/index.ts` → `app.ts`；密码与文件签名校验在 `security.ts` |
| 数据关系与初始化 | `bd/prisma/schema.prisma`、`migrations/`、`seed.ts`。迁移创建基础分类，种子额外导入示例内容 |
| 启动、生产构建、回归用例 | 根目录及两个工作区的 `package.json`、`bd/test/` 与 `tests/blog.spec.ts` |

PostgreSQL 不保存图片字节或 Base64 图片。`Asset` 只记录对象 key、大小、MIME 和所有者；封面通过 `coverId` 关联，Markdown 正文使用存储服务提供的 URL。上传成功但数据库写入失败时会尝试删除刚上传的对象。

### 分布式模式

需要 Docker Engine 在线。先停止单节点 MinIO / 本地 S3 模拟器，再启动独立集群：

```bash
docker compose -f db/compose.yaml up -d postgres
docker compose -f db/compose.distributed.yaml up -d
```

这是 **4 个 MinIO 节点 × 2 个数据卷**，通过 Nginx 暴露统一的 9000 端口，应用层无需修改上传代码。该文件用于验证分布式模式；同一宿主机上的多个容器不具备跨主机容灾能力。正式部署需将节点和数据盘分散到独立机器，或接入已有 S3 兼容集群，并配置 TLS、备份及监控。

两种 MinIO 配置的 bucket 都为 `blog-media`，初始化为公开下载，适合公开博客图片。未发布文章的图片也可能通过 URL 访问；当前实现不提供私密附件权限。删除文章不会自动删除图片，以免破坏被其他 Markdown 文章引用的资源。

环境变量职责：

| 变量                              | 用途                                           |
| --------------------------------- | ---------------------------------------------- |
| `DATABASE_URL`                    | PostgreSQL 连接，密码含特殊字符时需 URL 编码   |
| `WEB_ORIGIN`                      | 正式站点的可信来源，用于 CORS 和写请求来源校验 |
| `S3_ENDPOINT`                     | 后端连接的存储接口，可用内网地址               |
| `S3_BUCKET` / `S3_REGION`         | 存储桶与区域                                   |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | 仅保存在后端的上传凭据                         |
| `S3_PUBLIC_URL`                   | 浏览器可访问的桶地址或 CDN 地址，无末尾斜杠    |
| `NODE_ENV`                        | 生产设置 `production`，会启用 Secure Cookie    |

生产应使用仅对博客桶授权的应用凭据。Compose 的变量来自 shell 或显式传入的 `--env-file`，不会自动读取 `bd/.env`；更改开发凭据时，可使用 `docker compose --env-file bd/.env -f db/compose.yaml up -d` 同步配置。

## 管理账号与内容

需要管理员时，在后端环境中设置 `SEED_ADMIN_EMAIL`、`SEED_ADMIN_PASSWORD`（至少 12 位），执行 `npm run db:seed`。若邮箱已存在，脚本提升角色并保留原密码；不会重置现有账号密码。初始化完成后移除种子密码配置。

当前开放注册，成员可以发布自己的文章。分类初始为前端开发、算法竞赛、开发工具、后端开发、协会动态，可在种子数据或数据库中维护；标签在写作时自动关联 / 创建，英文大小写统一匹配。当前未包含独立的分类后台、邮箱验证、找回密码及审核工作流。

账号密码采用带独立盐的 scrypt；会话令牌以哈希保存，Cookie 为 HttpOnly / SameSite，默认 7 天有效。写操作校验网页 Origin、输入和作者权限，认证与内容写入有速率限制。Markdown 不执行原始 HTML。

## 验证与构建

```bash
npm run check
npm test
npm run build

# 保持开发服务和数据库运行，用初始 6 篇示例数据验证
npm run test:e2e
```

浏览器测试默认使用本机 Microsoft Edge。没有 Edge 的环境可安装 Chromium，并在 Git Bash 执行：

```bash
npx playwright install chromium
PW_CHANNEL=chromium npm run test:e2e
```

测试包括筛选搜索、收藏、主题持久化、手机布局、实际注册和写作、编辑恢复、权限隔离、评论回复、伪造文件拒绝、图片存储和读取。集成测试会创建测试账号与图片，并删除其测试文章；请只对开发数据库运行。写入限流为每分钟 12 次，连续重跑遇到 429 时等待窗口结束即可。

本机验证覆盖空 PostgreSQL 数据库迁移（5 个分类、0 篇文章）、种子、S3rver 图片上传读取、桌面和手机页面。生产构建也通过了本机 Nginx 临时 HTTPS 站点的健康检查、Secure 会话 Cookie、文章深链接刷新、API 中断提示和恢复重试。两套 MinIO 配置通过 Compose 静态校验；Docker Engine 未启动，集群运行和节点故障切换仍需在目标环境验证。

## 单台 Linux 服务器部署

示例假定代码位于 `/srv/blog`，Nginx 直接接收浏览器 HTTPS 请求，Express 在同一台主机运行。部署前准备域名及证书、PostgreSQL 数据库、可公开读取图片的 S3 兼容桶，以及仅供后端使用的桶凭据。

| 项目 | 本地开发 | 服务器 |
| --- | --- | --- |
| 网页与 API | Vite 在 5173 提供页面并代理 `/api` | Nginx 提供 `fd/dist` 并转发 `/api/`；React 路由可直接刷新 |
| 后端监听 | `HOST` 默认 `0.0.0.0`，`PORT` 默认 4000 | `NODE_ENV=production` 时默认监听 `127.0.0.1`；修改 `PORT` 时也要改 Nginx 上游 |
| 来源与会话 | `WEB_ORIGIN=http://localhost:5173`，允许本地 HTTP | `WEB_ORIGIN=https://blog.example.org`，填写实际来源且不带末尾斜杠；登录 Cookie 仅通过 HTTPS 发送 |
| 客户端 IP | 默认使用直接连接的 IP | 同机 Nginx 覆盖转发头，API 设置 `TRUST_LOOPBACK_PROXY=true`，限流按访客 IP 计数 |
| 数据库与图片 | 开发 Compose 或本机 PostgreSQL + S3rver | `DATABASE_URL` 和 `S3_ENDPOINT` 从 API 所在主机可达；`S3_PUBLIC_URL` 是访客可访问的 HTTPS 桶地址或 CDN 前缀 |
| 内容初始化 | 可运行 `db:seed` 导入 6 篇示例 | 新站运行 `db:migrate` 后即有 5 个分类，可注册并发布第一篇文章。运行 `db:seed` 也会导入示例 |

1. 在项目根目录准备 `bd/.env`。可从 `bd/.env.example` 起步，按上表替换域名、数据库和存储配置，并限制文件读取权限。构建、生成 Prisma 客户端及迁移需要开发依赖。

   ```bash
   cd /srv/blog
   npm ci --include=dev
   npm run db:generate
   npm run build
   npm run db:migrate
   npm start -w bd
   ```

2. 正式运行时用进程管理器常驻后端。例如 systemd 服务的 `WorkingDirectory` 设为 `/srv/blog/bd`，`ExecStart` 使用服务器上 `command -v node` 的绝对路径加 `/srv/blog/bd/dist/src/index.js`，并设置 `Restart=on-failure`。该工作目录决定 dotenv 从哪里加载 `.env`。
3. 在 [Nginx 站点配置](deploy/blog.nginx.conf) 中替换域名、证书文件和静态目录，将配置放入 Nginx 已启用的站点目录。确保 Nginx 用户能读取构建产物，然后执行 `sudo nginx -t && sudo systemctl reload nginx`。示例为单层代理；前面另有 CDN 或负载均衡时，需要按实际可信代理配置客户端 IP。
4. 访问 `https://你的域名/api/health`，应返回 `{"status":"ok"}`，这会实际查询数据库。再刷新文章深链接，登录并上传一张图片，从浏览器打开图片地址，分别确认静态路由、Cookie 与存储读写。正文 Markdown 保存了上传时的完整图片地址，迁站时应保留旧地址或迁移正文链接。
