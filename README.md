# ZF Mail MiniApp（uni-app Vue 3 原生小程序 & H5 客户端）

基于 **uni-app + Vue 3 + Vite + Pinia + Vue I18n** 构建的 Cloud Mail 路线 B 原生小程序客户端，与网页端（`mail-vue`）保持功能 1:1 对齐，直接对接线上 Cloudflare Worker 后端接口（默认 `https://mail.popyq.com`）。

## 功能全景（与网页端 1:1 对齐）

- **认证与注册**：支持 7 套登录页视觉模板与自定义背景、域名后缀下拉选择、注册与注册密钥校验、H5 端 OAuth2（Google / GitHub / LinuxDo）登录绑定，支持运行时切换 API 节点。
- **收件箱与实时推送**：支持 `uni.connectSocket` 直连 Worker `/realtime` Durable Object Hub（心跳保活 + 指数退避重连 + 断线补拉）、验证码提取一键复制、多选批量标记已读与删除、两阶段加载（摘要先出 + 正文补全）。
- **多条件搜索**：按主题、摘要内容、发件人、发件人地址、收件人地址、用户、邮箱筛选，支持时间范围与状态过滤。
- **邮件详情与翻译**：内置 `mp-html` 原生节点树渲染邮件 HTML、安全 XSS 过滤、外链图片自动重写走 Worker `/proxy?url=...` 代理、附件在线预览与下载、10 语言邮件全文即时翻译条（对接 `/api/email/translate`）。
- **写信与草稿**：支持收件人/抄送/密送、合并发送与分别发送、富文本 `<editor>` 与纯文本切换、最近联系人选择器、图片与文件附件上传、本地持久化草稿箱、回复与转发引用。
- **星标与已发送**：星标同步取消与查看，已发送状态徽章（已投递 / 退信 / 投诉 / 延迟）与重新搜索。
- **多账号管理**：切换当前邮箱、一键开启/关闭「全部收取」、添加子邮箱、重命名、置顶、删除。
- **个人设置与外观**：7 套线性主题色（靛蓝、翠玉、天蓝、翡翠、琥珀、玫红、紫罗兰）、亮/暗色切换、中英文切换、修改昵称与密码、公告查看、自助销户。
- **管理员控制台（分包 `pkg-admin` & `pkg-analysis`）**：
  - 数据分析看板：收发总数/活跃与删除占比、今日发信进度、发件来源 Top 分布、近 7 天邮件与用户增长柱图（定时刷新）。
  - 全站邮件：实时推送、全站搜索、物理删除、条件批量清理。
  - 用户管理：状态与时间筛选、新增用户、改角色、改密码、重置发信次数、封禁/解封、恢复/删除、查看与管理名下子邮箱。
  - 权限控制：角色新增/编辑/删/设默认、权限树勾选、域名白名单、邮件拦截词、发信与邮箱配额设置。
  - 注册密钥：随机生成/创建、使用历史记录、一键清理无效密钥。
  - 系统设置：站点开关、外观主题与登录页模板、邮件收发与实时推送、Workers AI 验证码识别、Turnstile、公告、黑名单配置。

## 目录结构

```text
mail-miniapp/
├── src/
│   ├── api/                 # Cloudflare Worker API 封装（auth/my/account/email/admin/http）
│   ├── components/          # 公共组件（导航栏、邮件卡片、搜索栏、HTML 渲染、翻译条、公告弹窗）
│   ├── config/env.js        # API / WebSocket 节点解析（小程序直连 CF，H5 自动走同源反代）
│   ├── i18n/                # 完整中英文语言包
│   ├── pages/               # 主包页面（inbox/star/sent/more/login/detail/compose/draft/accounts/settings）
│   ├── pkg-admin/           # 分包：管理员页面（all-email/users/roles/reg-key/sys-setting）
│   ├── pkg-analysis/        # 分包：数据分析看板
│   ├── stores/              # Pinia 状态管理（user/setting/account/email/draft）
│   ├── styles/theme.scss    # Xi-Mail 设计系统与 7 套主题色变量
│   └── utils/               # WebSocket、HTML 清理与图片代理、日期时区、校验与存储
└── tests/                   # Vitest 单元测试
```

## 线上部署与预览

- **线上 H5 预览（dede 节点）**：[https://mail-app.zf.do](https://mail-app.zf.do)
- **后端 Cloudflare Worker**：`https://mail.popyq.com`（由 Nginx 同源反代 `/api`、`/realtime`、`/proxy`、`/attachments`、`/static`、`/oss`，小程序端直连 `https://mail.popyq.com` 与 `wss://mail.popyq.com`）
- **GitHub 仓库**：[https://github.com/yq-pop/mail-miniapp](https://github.com/yq-pop/mail-miniapp)

## 快速开发与构建

```bash
# 安装依赖
pnpm install

# 运行单元测试
pnpm test

# 本地启动 H5 预览（自动代理 /api 与 /realtime 至 https://mail.popyq.com）
pnpm dev:h5

# 构建 H5 生产包（产出 dist/build/h5）
pnpm build:h5

# 构建微信小程序原生包（产出 dist/build/mp-weixin，总包约 477 KB）
pnpm build:mp-weixin
```

## 导入微信开发者工具发布小程序

1. 在 `src/manifest.json` 的 `mp-weixin.appid` 中填入你的微信小程序 AppID。
2. 执行 `pnpm build:mp-weixin` 生成 `dist/build/mp-weixin`。
3. 打开 **微信开发者工具** -> 导入项目 -> 选择 `dist/build/mp-weixin` 目录。
4. 在微信公众平台后台 -> 开发管理 -> 服务器域名中配置：
   - `request` 合法域名：`https://mail.popyq.com`
   - `socket` 合法域名：`wss://mail.popyq.com`
   - `downloadFile` 合法域名：`https://mail.popyq.com`（及你配置的 R2 附件域名）
5. 如站点开启了登录/注册 Turnstile 人机验证，小程序登录需在系统设置中将其设为关闭或条件触发。
