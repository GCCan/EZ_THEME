# Orbit

Orbit 是一套基于 Vue 3、Vite 和 Pinia 的面板用户端主题。默认对接 XBoard，提供 V2Board 和 Xiao-V2board 的接口适配选项。仓库提供前端和可选的 Cloudflare Pages 同域代理，登录、订阅、下单和支付等功能需要配套的面板后端。

本项目基于 [EZ THEME](https://github.com/EZTHEME/EZ_THEME) 开发，感谢原作者与上游贡献者。

## 快速开始

准备 Node.js 和 npm。仓库未固定 Node.js 版本，本次验证使用 Node.js 26 和 npm 11。

```bash
npm install
```

默认品牌为 Orbit，API 使用当前站点的 `/api/v1`。部署到 Cloudflare Pages 时可以直接使用下方的生产环境变量。其他部署方式请先修改 [src/config/index.js](src/config/index.js)。

以下示例适用于前端和 API 分开部署的 XBoard 站点。在原配置中修改对应字段，保留其余设置。

```js
PANEL_TYPE: 'Xboard',
API_CONFIG: {
  urlMode: 'static',
  staticBaseUrl: ['https://api.example.com/api/v1'],
  showCheckBackend: true,
  autoConfig: {
    useSameProtocol: true,
    appendApiPath: true,
    apiPath: '/api/v1'
  }
},
AUTHORIZED_DOMAINS: ['localhost', '127.0.0.1', 'portal.example.com'],
```

- **前后端同源**时，保留默认的 `urlMode: 'auto'`。按上例配置，前端会用当前协议、主机和端口拼接 `/api/v1`。本地 Vite 没有配置 API 代理，开发时通常使用 `'static'`。
- **前后端跨域**时，在后端允许实际的前端来源，包括开发环境的端口。
- **域名检查**默认开启，按 `window.location.hostname` 精确匹配。白名单填写前端主机名或 IP，不带协议、端口或路径。仓库默认包含 `localhost` 和 `127.0.0.1`。用手机访问开发机时，也要加入开发机的局域网 IP。

```bash
npm run dev
```

打开 [http://localhost:5173/](http://localhost:5173/)，实际端口以终端输出为准。`npm run serve` 同样启动 Vite 开发服务器。开发服务器默认监听 `0.0.0.0`。

## 页面与功能

项目使用 Hash 路由。默认从 `#/` 进入落地页，关闭 `DEFAULT_CONFIG.enableLandingPage` 后默认进入登录页。部分入口取决于登录状态、站点配置和后端能力。

| 页面 | 路由 | 功能 |
| --- | --- | --- |
| 落地页 | `#/landing` | 日出地球、全球节点地图、访客套餐展示 |
| 账号 | `#/login`、`#/register`、`#/forgot-password` | 登录、注册、找回密码 |
| 用户中心 | `#/dashboard`、`#/profile` | 订阅信息、个人设置 |
| 购买与支付 | `#/shop`、`#/order-confirm`、`#/payment`、`#/orders` | 选择套餐、确认订单、支付状态检查、订单记录 |
| 网络与用量 | `#/nodes`、`#/trafficlog` | 节点列表、流量记录 |
| 支持与账户服务 | `#/docs`、`#/tickets`、`#/invite`、`#/wallet/deposit` | 使用文档、工单、邀请、钱包充值 |

### 落地页的数据从哪里来

下表中的接口路径相对于 `API_CONFIG` 配置的基础地址。

| 内容 | 数据来源与更新方式 |
| --- | --- |
| 访客地图 | 默认使用 [nodeRegions.js](src/views/landing/composables/nodeRegions.js) 中的 14 座城市、25 条线路。上海和深圳是两个示意入口。线路数量来自静态清单，距离为城市间大圆距离，不代表实测延迟或在线状态。 |
| 已登录地图 | 在有登录令牌时请求 `GET /user/server/fetch`，按可识别的地区汇总节点。地图可见时约每 60 秒刷新一次，切到后台或地图离开视口时暂停定时刷新。 |
| 访客套餐 | 先显示 [landingPlansSnapshot.json](src/views/landing/composables/landingPlansSnapshot.json) 中的快照，再用 `GET /guest/plan/fetch` 的结果替换。请求失败时保留快照并显示重试入口。 |

**换站部署时请同步更新套餐快照和访客地图。** 如果暂时没有自己的套餐快照，可将快照文件内容改为 `[]`，避免接口加载期间或请求失败时展示旧价格。访客点击落地页购买按钮会进入登录流程。

地球支持拖动、选择城市和切换入口。移动端可横向旋转地球、纵向滚动页面。WebGL 不可用时显示静态地球，仍可使用城市列表。页面也会响应系统的“减少动态效果”设置。

## 常用配置

站点配置集中在 [src/config/index.js](src/config/index.js)。修改配置对象中的字段即可，保留 `window.EZ_CONFIG` 这个运行时接口名。

| 配置项 | 用途 |
| --- | --- |
| `PANEL_TYPE` | 可选 `'Xboard'`、`'V2board'`、`'Xiao-V2board'`，注意大小写 |
| `SITE_CONFIG` | `siteName`、`siteDescription`、`copyright`、`showLogo` 和各语言的 `landingText` |
| `SITE_CONFIG.nodeRegions` | 访客地图覆盖范围，例如 `['HKG', 'TYO', 'LAX']`。空数组使用默认清单 |
| `SITE_CONFIG.customLandingPage` | 自定义落地页相对于 `public/` 的路径，留空使用内置页面 |
| `DEFAULT_CONFIG` | 默认语言、主题、主色和落地页开关。内置落地页固定使用深色 |
| `AUTH_LAYOUT_CONFIG.layoutType` | `'center'` 居中布局，或 `'split'` 左右分栏布局 |
| `AUTH_CONFIG`、`CAPTCHA_CONFIG` | 账号表单、验证码提示和人机验证 |
| `SHOP_CONFIG`、`ORDER_CONFIG`、`PAYMENT_CONFIG` | 套餐、订单与支付。默认开启支付状态自动检查，间隔 5000 毫秒，最多 60 次 |
| `SECURITY_CONFIG.enableFrontendDomainCheck`、`AUTHORIZED_DOMAINS` | 前端域名检查开关与允许访问的主机名列表 |
| `CUSTOMER_SERVICE_CONFIG`、`NAVIGATION_CONFIG` | 客服与导航入口 |

更换品牌时，还要修改 [index.html](index.html) 的初始 `<title>`，替换 [public/images/logo.png](public/images/logo.png)。界面版本号由 [package.json](package.json) 的 `version` 注入，落地页隐藏版本号。

语言文件位于 [src/i18n/locales](src/i18n/locales)，登录和落地页的独立文案位于 [auth](src/i18n/locales/auth)，地图文案位于 [nodeMap.js](src/i18n/nodeMap.js)。当前提供简体中文、繁体中文、英语、日语、韩语、越南语、俄语和波斯语。

## Cloudflare Pages 同域代理

使用 Git 集成从仓库根目录构建，命令为 `npm run build`，输出目录为 `dist`。在 Pages 的 Settings → Variables and secrets 中配置 Production 环境，保存后重新部署。

| 变量 | 类型 | 示例 |
| --- | --- | --- |
| `ORBIT_API_ORIGIN` | Secret | `https://panel.example.com`，仅填写 HTTPS 源站，不含路径 |
| `VITE_SITE_NAME` | Text | `Example Portal` |
| `VITE_SITE_DOMAINS` | Text | `portal.example.com,example.pages.dev`，替换默认白名单 |

保留 `urlMode: 'auto'` 并关闭加密中间件。浏览器向当前域名请求 `/api/v1`，Pages Function 转发 `guest`、`passport` 和 `user` 下的 GET 和 POST 请求。代理使用 Authorization 鉴权，仅接受 JSON 和空的 204 响应，不转发 Cookie、重定向或管理接口。仅上传静态文件时需自行提供同域代理。

不要给上游地址加 `VITE_` 前缀。前端变量公开可读，白名单仅控制页面展示。后端仍需独立鉴权，并检查订阅链接、支付链接和错误信息中是否包含源站地址。预览环境应配置独立测试源站，未设置上游时代理返回 503。

## 测试与部署

```bash
npm test
npm run build
```

`npm test` 运行 [Vitest 测试](tests)，覆盖地球投影、节点刷新、套餐展示与翻译、支付状态和 404 页面等逻辑。上线前还需用目标面板验证登录、套餐价格、下单和支付回跳。

构建方式由 [.env.production](.env.production) 和 [vite.config.js](vite.config.js) 控制。

| 变量 | 默认值 | 作用 |
| --- | --- | --- |
| `VUE_APP_CONFIGJS` | `true` | 生成独立的运行时配置脚本。关闭后配置随应用打包，修改配置需要重新构建 |
| `VUE_APP_OBFUSCATION` | `false` | 混淆独立配置脚本，仅在生成该文件时生效 |
| `VUE_APP_DEBUGGING` | `false` | 设为 `true` 时生产环境启用反调试功能 |

1. 构建后检查 `dist/index.html`、`dist/static/` 和 `dist/images/`。默认还会在 `dist/` 根目录生成一个随机文件名的 JavaScript 配置脚本，文件名见构建日志或生成的 HTML。
2. 将 **整个 `dist/` 的内容** 同步到静态站点根目录。确保 HTML 和它引用的配置脚本来自同一次构建。不要只上传 `static/`。
3. 打开站点，确认配置脚本加载成功、站点名称正确、接口指向自己的面板。独立配置模式下可以直接更新已部署的配置脚本，记得同步修改源码配置，以免下次发布覆盖。

前端配置会随站点发送给浏览器。不要在其中放入管理员令牌、支付私钥或后端凭据。

### 常见问题

| 现象 | 优先检查 |
| --- | --- |
| 页面空白或无法操作 | 核对当前主机名与 `AUTHORIZED_DOMAINS`，再检查 HTML 引用的配置脚本是否返回有效 JavaScript |
| 请求发往前端的 5173 端口 | 检查是否启用了 `auto`。后端独立运行时改用 `static` 并配置完整的 API 基础地址 |
| 访客看到旧套餐或错误价格 | 检查公开套餐接口、跨域配置和本地快照 |
| 更新后仍显示旧配置 | 核对当前 HTML 引用的随机脚本文件名，并检查浏览器或 CDN 缓存 |
