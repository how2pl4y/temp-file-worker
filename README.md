# CF Temp Share · Cloudflare 临时文件分享

基于 **Cloudflare Workers + R2 + KV** 的轻量临时文件分享服务。

- 前台 `/`：单文件上传，限制 **最多 10 个文件 / 100MB / 最多 7 天 / 最多 10 次下载**
- 后台 `/admin`：通过 1017K 登录，按本应用 admin 角色及独立文件管理权限开放功能；获不限额上传权限时无有效期与次数限制（仍受 CF Free 请求体 100MB 限制）
- 文件存 R2，管理上传及旧文件元数据存 KV；新公开文件的限额与计数由现有 R2 桶内的条件写入记录维护，定时清理过期文件
- 纯前端 + 单 Worker，无构建步骤，适合直接绑定 GitHub 仓库部署

## 功能

| 功能 | 公开上传 | 管理上传 |
|------|----------|----------|
| 单文件大小 | ≤ 100 MB | ≤ 100 MB（CF Free 限制） |
| 有效期 | 1–7 天 | 任意天数，0 = 永不过期 |
| 下载次数 | 1–10 次 | 任意次数，0 = 无限 |
| 自动过期清理 | ✓ | ✓ |
| 下载后计数 + 用尽删除 | ✓ | ✓ |

## 快速部署

### 1. 准备 Cloudflare 资源

首次部署时，创建 R2 桶 `temp-share`，并在 Cloudflare 控制台的 **Workers KV** 页面创建名为 `TEMPFILES` 的命名空间。已有这些资源时直接复用。

```bash
# 登录
npx wrangler login

# 创建 R2 桶
npx wrangler r2 bucket create temp-share
```

### 2. 配置 `wrangler.toml`

Worker 通过 `env.FILES` 访问 `TEMPFILES`。项目已配置 `TEMPFILES` 的命名空间 ID。部署到其他账号时，将 `id` 替换为该账号下 `TEMPFILES` 的 ID。

```toml
name = "temp-file-worker"
main = "src/worker.js"
compatibility_date = "2024-09-23"
compatibility_flags = ["nodejs_compat"]
workers_dev = true
preview_urls = true
routes = [{ pattern = "temp.10171017.xyz", custom_domain = true }]

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "temp-share"

[[kv_namespaces]]
binding = "FILES"
id = "3a18e850fb9a44d2b2e54cfd44fb51bf"

[[services]]
binding = "AUTH"
service = "1017-key"
entrypoint = "AuthService"

[triggers]
crons = ["0 * * * *"]         # 每小时清理过期

[[rules]]
type = "Text"
globs = ["**/1017k-ui.js"]
fallthrough = true

[vars]
APP_ID = "temp-file-worker"
APP_ORIGIN = "https://temp.10171017.xyz"
AUTH_ORIGIN = "https://key.10171017.xyz"
MAX_FILE_SIZE = "104857600"
PUBLIC_MAX_DAYS = "7"
PUBLIC_MAX_DOWNLOADS = "10"
PUBLIC_MAX_FILES = "10"
```

### 3. 配置 1017K 统一通行证

业务 Worker 与认证中心必须在同一 Cloudflare 账户。认证中心登记以下应用信息，并启用应用、按需授予用户应用角色及对应权限项。

| 字段 | 值 |
|------|-----|
| 应用 ID | `temp-file-worker` |
| 显示名称 | 临时文件分享 |
| 服务地址 | https://temp.10171017.xyz/ |
| 回调地址 | https://temp.10171017.xyz/auth/callback |

将认证中心登记时生成的 32 字节 base64url 密钥及业务端独立生成的事务密钥写入 Worker Secret。

```bash
npx wrangler secret put APP_SECRET
npx wrangler secret put TX_SECRET
```

服务端 SDK `src/1017k.js` 与浏览器账号组件 `src/assets/1017k-ui.js` 均取自 1017K 提交 `c4abf1990a2ea552e8184321233deb059ee02667`。管理页面和所有管理 API 均要求应用角色 `admin` 及下表对应权限，管理写入及退出操作还要求同源 CSRF 令牌。升级后可删除旧的 `ADMIN_PASSWORD` Secret。前台及后台采用同源 `key1017-account` 组件展示登录入口、头像、用户名、账号菜单和退出选项；退出本应用后进入公开 `/signed-out` 页面。

#### 角色与权限

匿名访问者和普通用户（例如 `user` 或 `member`）均可在首页按公开限额上传，持有分享链接即可下载。普通用户无需额外应用权限。

管理员需使用应用角色 `admin`，在 1017K 服务管理 → 临时文件分享 → 授予或更新用户权限中填写所需的权限项（逗号分隔）。

| 权限项 | 可执行操作 |
|------|------|
| `files.list` | 查看全站文件列表、复制已有分享链接 |
| `files.upload.unlimited` | 管理上传，可设置永久有效及不限下载次数 |
| `files.update` | 修改文件有效期及下载次数 |
| `files.delete` | 删除文件 |

完整管理员授权：`files.list,files.upload.unlimited,files.update,files.delete`。
后台页面至少需要其中一项权限，列表中的编辑和删除按钮按授权显示（通过后台列表编辑或删除时还需 `files.list`）。管理 API 会独立验证其对应权限。
升级前，请先为现有管理员在 1017K 中填写原有操作对应的权限项，以便继续访问管理功能。

### 4. 部署

如果从旧 KV 命名空间切换且需要保留现有下载链接，请在部署前把对应的文件元数据迁移到 `TEMPFILES`。切换绑定时，旧 KV 数据不会自动迁移。

```bash
npx wrangler deploy
```

部署成功后访问：

- 前台：`https://temp.10171017.xyz/`
- 管理：`https://temp.10171017.xyz/admin`

### 5. 绑定 GitHub 仓库（可选）

1. 把本仓库推到 GitHub
2. Cloudflare Dashboard → Workers & Pages → 创建 → Connect to Git
3. 选择仓库，构建命令留空，输出目录留空（直接用 Worker）
4. 确认 Worker 的绑定中，R2 的变量名为 `BUCKET`，桶为 `temp-share`，KV 的变量名为 `FILES`，命名空间为 `TEMPFILES`。确认 AUTH Service Binding 指向 `1017-key` 的 `AuthService`，并配置 `APP_SECRET` 和 `TX_SECRET`。

> 若使用 Pages + Worker 绑定，请按 Cloudflare 文档把 R2/KV 绑定到对应 Worker。

## 本地开发

```bash
# 需要本地 R2/KV 模拟（可选）
npx wrangler dev
```

本地认证测试需连接测试认证中心，配置独立应用登记、HTTPS origin、AUTH Service Binding 及 `.dev.vars` 中的两个测试 Secret。公开上传可使用本地 R2/KV 模拟。公开上传凭证使用现有事务密钥派生独立加密密钥；未配置事务密钥时使用现有私有 R2 桶中自动生成的随机密钥，无需新增 Secret、绑定、存储桶或部署步骤。

## API 简述

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/` | 公开上传页面 |
| GET | `/admin` | 管理上传页面 |
| POST | `/api/upload-ticket` | 申请公开上传凭证（JSON） |
| POST | `/api/upload` | 使用公开上传凭证上传文件（multipart） |
| POST | `/api/admin/upload` | 管理员上传文件（multipart） |
| GET | `/signed-out` | 本应用退出后的公开页面 |
| GET | `/assets/1017k-ui.js` | 1017K 浏览器账号组件 |
| GET | `/auth/login` | 1017K 登录跳转 |
| GET | `/auth/callback` | 认证中心回调 |
| GET | `/auth/csrf` | 获取当前会话的 CSRF 令牌 |
| POST | `/auth/logout` | 退出本应用 |
| GET | `/api/admin/list` | 管理文件列表 |
| POST | `/api/admin/update` | 更新文件属性 |
| POST | `/api/admin/delete` | 删除文件 |
| GET | `/d/:id` | 下载文件 |
| GET | `/api/info?id=` | 查询文件元信息 |

公开上传：

1. 向 `/api/upload-ticket` 提交 JSON `{"size": 文件字节数, "days": 7, "maxDownloads": 10}`。服务端验证实际配置允许的选项并生成短期、不透明、一次性凭证。
2. 向 `/api/upload` 发送 `multipart/form-data`，表单只需包含一个 `file`；请求头 `X-Upload-Ticket` 使用上一步返回的 `ticket`。
3. Worker 再次校验凭证、文件真实大小和公开文件名额。上传失败可重新申请凭证后重试。

管理员上传使用带有 `files.upload.unlimited` 权限的 1017K 管理员会话和 `X-CSRF-Token` 请求头，提交 `file`、`days` 与 `maxDownloads`（0 表示不限）。原 `/api/upload` 的 `admin=1` 管理员调用在通过同样鉴权后仍可使用。

公开名额通过现有 R2 桶中的 `_upload/slots/` 记录原子预留，防止同时上传时重复占用名额。一次性凭证的使用状态位于 `_upload/used/`，过期记录由现有定时任务清理。现有文件及其分享链接继续使用原有 KV/R2 数据，新的公开文件与计数记录使用同一个 R2 桶。限制仍由 `wrangler.toml` 中原有变量控制。

## 目录结构

```
.
├── README.md
├── wrangler.toml
└── src
    ├── 1017k.js
    ├── assets
    │   └── 1017k-ui.js
    ├── ui.js
    ├── ui-shared.js
    ├── upload-policy.js
    ├── public-upload-guard.js
    └── worker.js
```

