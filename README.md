# CF Temp Share · Cloudflare 临时文件分享

基于 **Cloudflare Workers + R2 + KV** 的轻量临时文件分享服务。

- 前台 `/`：登录并取得 user 或 admin 权限后可单文件上传，限制 **最多 10 个文件 / 100MB / 最多 7 天 / 最多 10 次下载**
- 后台 `/admin`：通过 1017K 登录，获得本应用 admin 角色及 admin 权限后可管理全部文件，管理上传无有效期与次数限制（仍受 CF Free 请求体 100MB 限制）
- 访客无需登录即可通过有效分享链接下载文件，上传需登录并获得授权。
- 文件存 R2，管理上传及旧文件元数据存 KV；新公开文件的限额与计数由现有 R2 桶内的条件写入记录维护，定时清理过期文件
- 纯前端 + 单 Worker，无构建步骤，适合直接绑定 GitHub 仓库部署

## 功能

| 功能 | 普通上传 | 管理上传 |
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

服务端 SDK `src/1017k.js` 与浏览器账号组件 `src/assets/1017k-ui.js` 均取自 1017K 提交 `c4abf1990a2ea552e8184321233deb059ee02667`。管理页面和所有管理 API 均要求应用角色 `admin` 和应用权限 `admin`，普通上传、管理写入及退出操作还要求同源 CSRF 令牌。升级后可删除旧的 `ADMIN_PASSWORD` Secret。前台及后台采用同源 `key1017-account` 组件展示登录入口、头像、用户名、账号菜单和退出选项；退出本应用后进入公开 `/signed-out` 页面。

#### 角色与权限

1017K 中只使用三种授权等级。在服务管理 → 临时文件分享 → 授予或更新用户权限中，管理员和普通用户的角色与应用权限填写同一值，访客权限留空。

| 应用角色 | 应用权限 | 可执行操作 |
|------|------|------|
| `admin` | `admin` | 查看、编辑、删除全部文件；管理上传可设置永久有效及不限下载次数 |
| `user` | `user` | 登录账号，按普通限额上传和下载分享文件 |
| `guest` | 留空 | 通过有效分享链接下载文件（匿名访客无需在 1017K 登记） |

首页的上传表单、上传凭证申请和上传接口均要求已登录账号的 `user` 或 `admin` 角色和对应权限，写入请求需通过同源 CSRF 校验。持有有效分享链接的访客仍可直接下载。管理页面和所有管理 API 都独立验证 `admin` 角色及 `admin` 权限。
从旧的 `files.*` 权限升级时，先为原有完整管理员添加 `admin` 权限，部署后将其权限改为单独的 `admin`。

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

本地认证测试需连接测试认证中心，配置独立应用登记、HTTPS origin、AUTH Service Binding 及 `.dev.vars` 中的两个测试 Secret。普通上传同样需要测试认证会话，也可使用本地 R2/KV 模拟存储。公开上传凭证使用现有事务密钥派生独立加密密钥；未配置事务密钥时使用现有私有 R2 桶中自动生成的随机密钥，无需新增 Secret、绑定、存储桶或部署步骤。

## API 简述

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/` | 登录入口或普通上传页面 |
| GET | `/admin` | 管理上传页面 |
| POST | `/api/upload-ticket` | 申请普通上传凭证（JSON，需登录） |
| POST | `/api/upload` | 使用普通上传凭证上传文件（multipart，需登录） |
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

普通上传（要求 `user` 或 `admin` 角色及对应权限）：

1. 登录，从 `/auth/csrf` 获取令牌，通过 `X-CSRF-Token` 请求头和同源会话向 `/api/upload-ticket` 提交 JSON `{"size": 文件字节数, "days": 7, "maxDownloads": 10}`。服务端验证实际配置允许的选项并生成短期、不透明、一次性凭证。
2. 向 `/api/upload` 发送 `multipart/form-data`，表单只需包含一个 `file`；请求头 `X-Upload-Ticket` 使用上一步返回的 `ticket`，同时提交 `X-CSRF-Token`。
3. Worker 再次校验账号权限、CSRF、凭证、文件真实大小和普通文件名额。上传失败可重新申请凭证后重试。

管理员上传使用带有 `admin` 权限的 1017K 管理员会话和 `X-CSRF-Token` 请求头，提交 `file`、`days` 与 `maxDownloads`（0 表示不限）。原 `/api/upload` 的 `admin=1` 管理员调用在通过同样鉴权后仍可使用。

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

