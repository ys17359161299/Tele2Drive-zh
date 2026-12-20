<p align="center">
  <img src="assets/icon.png" width="128" alt="Tele2Drive 图标">
</p>

<h1 align="center">Tele2Drive 中文版</h1>

<p align="center">
  <b>把 Telegram 变成 Windows 上的无限网盘。</b><br>
  资源管理器里会出现一个盘符（例如 <code>T:</code>），文件存在你自己账号的私有频道里。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.12.0%20beta-2AABEE?style=for-the-badge" alt="Version 0.12.0 beta">
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-2B2B2B?style=for-the-badge&logo=windows" alt="Windows 10 和 11">
  <img src="https://img.shields.io/badge/界面-简体中文-3DFF9A?style=for-the-badge" alt="简体中文界面">
  <img src="https://img.shields.io/github/actions/workflow/status/ys17359161299/Tele2Drive-zh/build.yml?style=for-the-badge" alt="GitHub 编译">
</p>

> [!IMPORTANT]
> **这是非官方中文二次开发版。** 基于 [dimzfrantic/Tele2Drive](https://github.com/dimzfrantic/Tele2Drive)（英语版），
> 原作是 **Xerife Tech** 的 [Xerife TeleDisco](https://github.com/XerifeTech-code/xerife-teledisco)。
> 原程序的功劳归于 Xerife Tech。本项目与 Xerife Tech、Telegram 均无隶属关系。

> [!WARNING]
> **测试版：请只用来存放你另有备份的文件。** 程序可能仍有未发现的问题。
> 不要把家庭照片、个人证件或任何唯一副本放进来。重要文件请另外再存一份。

---

## 这是什么

Tele2Drive 会把 Telegram 挂成 Windows 上的一块**磁盘**。登录后，资源管理器里出现一个盘符，用法和 U 盘一样：复制、打开、重命名、删除都按平常操作。后台会把每个文件变成你账号里名为 **Tele2Drive** 的私有频道中的一条消息。

Telegram 不限制总容量，只限制单个文件 2 GB。更大的文件会被自动拆分，所以对你来说是**无限空间、没有文件大小上限**。

## 下载

GitHub Actions 每次推送到 `main` 或打 `v*` 标签都会自动编译公开版。编译完成后可在 [Actions](../../actions) 下载产物；打标签后也会出现在 [Releases](../../releases)。

| 文件 | 说明 |
|---|---|
| [**Tele2Drive-Public-Setup.exe**](../../releases/latest/download/Tele2Drive-Public-Setup.exe) | 安装版，带快捷方式，可随 Windows 启动，并安装 WinFsp |
| [**Tele2Drive-Public-Portable.exe**](../../releases/latest/download/Tele2Drive-Public-Portable.exe) | 免安装；数据放在 exe 旁边的 `Tele2Drive-dados` 文件夹 |

两份构建都**不含 Telegram 应用密钥**：首次运行请到 [my.telegram.org](https://my.telegram.org)（*API development tools*）填入你自己的 `api_id` / `api_hash`。

系统要求：Windows 10 或 11（64 位）和 Telegram 账号。如果 Windows 提示「已保护你的电脑」，点 **更多信息 › 仍要运行**（程序没有付费代码签名证书）。

## 功能

- **登录方便：** 默认二维码，也可用手机号，支持两步验证。
- **记住登录：** 启动和重启后自动登录；没网时会重试，不会丢掉会话。
- **资源管理器磁盘：** 自选盘符，自动挂载。
- **直接上传，不占满 C 盘：** 复制到磁盘的文件直接发往 Telegram，不走临时副本，也不占磁盘缓存。可能更慢，但本机不占空间。如果想要快速复制（以及直接编辑文件），打开 **选项 › 使用磁盘缓存**，并选择缓存大小和文件夹，也可以放到其他盘。
- **可选加密：** 在选项中打开后，每个文件会在本机用 AES-256 加密再发到 Telegram。那边只剩随机文件名的乱码——谁都打不开，包括 Telegram 自己。只能通过 Tele2Drive、用你的账号和密码打开。默认关闭。
- **同步计划：** 从每 5 分钟到每天一次，或每天定时。
- **任意大小文件：** 自动拆成不超过 2 GB 的分块。
- **移动、重命名、复制不重新上传：** 只改索引。
- **导入 Telegram 里已有的文件：** 从收藏夹、群组和频道拉取，整理到照片、视频、音乐、文档、程序、压缩包和其他，不额外占空间。
- **文件夹 = 私有频道：** 磁盘里新建的文件夹会变成私有频道，手机上新建的私有频道也会变成文件夹。双向同步，包括重命名。
- **多台电脑：** 用同一账号在另一台电脑登录，磁盘内容相同；改动会合并，不会互相覆盖。
- **快速图标和缩略图：** 可调大小的读取缓存（关闭到 10 GB），后台预加载照片、视频、PDF、文档和程序图标。
- **系统托盘：** 关掉窗口不会卸载磁盘；程序继续在后台运行。
- **更新提示：** 每天最多向 GitHub 询问一次是否有新版本，并显示带链接的横幅。不会自动下载或安装。
- **日志文件**（数据文件夹里的 `registro.log`）方便排查问题。

## 工作原理

```
Windows 资源管理器 ──► T:（WinFsp + rclone；直接上传，无磁盘缓存）
                          │ WebDAV 在 127.0.0.1（随机端口 + 令牌）
                          ▼
                 内置服务器（src/webdav.js）
                   │ 索引：文件夹/文件 → 消息   （src/index-store.js）
                   ▼
                 Telegram — 私有频道「Tele2Drive」   （src/telegram.js，GramJS/MTProto）
```

- 每个文件变成私有频道里的一条消息（文档）；超过 1.9 GB 会拆分。
- **流式上传：** Windows 复制的字节以 512 KB 分块并发发往 Telegram，不写临时文件。Telegram 确认后才进入索引。
- **加密（可选）：** 每个文件 AES-256-CTR，随机主密钥。索引里只保存用密码包装过的密钥（scrypt + AES-256-GCM）；本机由 Windows DPAPI 保护。CTR 模式可以从任意位置打开（视频、缩略图），不必下载整个文件。
- **索引** 存在 `dados\indice.json`，也存在频道里（置顶消息）。新电脑登录后会找到频道并恢复索引；两台电脑之间做三路合并。
- 读取按需进行：打开视频不会下载整个文件。图标和缩略图只读文件开头（`.exe` 还会读图标段）。
- 本地服务器只接受 `127.0.0.1`，每次挂载都会换新令牌。

## Telegram 应用密钥（api_id / api_hash）

Tele2Drive 通过 [GramJS](https://github.com/gram-js/gramjs) 使用 **Telegram 官方 API**。使用前需要在 [my.telegram.org](https://my.telegram.org)（*API development tools*）注册应用，会得到：

| 值 | 含义 |
|---|---|
| `api_id` | 向 Telegram 标识这个应用的数字 |
| `api_hash` | 与 `api_id` 配套的密钥 |

两种提供方式：

1. **内置** — `src/chave-api.dat` 打进安装包，安装后只需登录。个人构建是这样。
2. **你自己的** — *选项 › Telegram 应用密钥 › 使用我自己的 api_id 和 api_hash*。**公开版**不含密钥，启动就会打开这个表单。hash 用 Windows DPAPI 加密后存在 `config.json`，保存后不再显示。更换密钥会退出登录，因为会话属于旧的 `api_id`。

**仓库里没有密钥：** API 条款要求开发者保密 `api_hash`。`src/chave-api.dat` 和 `.apikey.txt` 都在 gitignore 里。从源码编译时，请注册自己的应用并写入：

```
node build/definir-chave.js <api_id> <api_hash>
```

不要使用官方 Telegram 客户端（Android、iPhone、Desktop）的密钥：违反条款，可能导致账号被封。

> Tele2Drive 使用官方 API，但不是 Telegram 出品，也与 Telegram 无隶属关系。

## 用 GitHub 编译

本仓库已配置 GitHub Actions（`.github/workflows/build.yml`），在 **windows-latest** 上自动编译公开版安装包和便携版。

1. Fork 或把代码推到你的 GitHub 仓库。
2. 打开仓库的 **Actions** 页，运行工作流 **「编译 Windows 安装包」**。
3. 也可以直接推送到 `main`，或打标签 `v0.12.0`：
   - 推送到 `main`：编译并上传 Artifacts。
   - 打 `v*` 标签，或在手动运行时勾选「同时发布到 GitHub Releases」：编译并发布安装包。
4. 编译大约 10–20 分钟。完成后在 Actions 的产物或 Releases 里下载：
   - `Tele2Drive-Public-Setup.exe`
   - `Tele2Drive-Public-Portable.exe`

公开版**不会**打包 Telegram 应用密钥。个人版（内置密钥）只适合本机 `npm run dist:personal`，不要公开发布。

## 从源码编译

需要 **Node.js 20+** 和 Windows。

```
git clone https://github.com/ys17359161299/Tele2Drive-zh.git
cd Tele2Drive-zh
npm install
node build/baixar-vendor.js
```

1. **Telegram 应用密钥：** 在 [my.telegram.org](https://my.telegram.org) → *API development tools* 创建应用，并保存 `api_id` / `api_hash`（加密写入 `src/chave-api.dat`，不进仓库）：

   ```
   node build/definir-chave.js <api_id> <api_hash>
   ```

2. **配套二进制** 在 `vendor/`（仓库不收录，由上面的脚本下载）：
   - `vendor/rclone.exe` — [rclone Windows 64 位](https://rclone.org/downloads/)（MIT）
   - `vendor/winfsp.msi` — [WinFsp 2.x](https://github.com/winfsp/winfsp/releases)（GPLv3 + FLOSS 例外）
3. 运行和打包：
   - `rodar.bat` — 开发模式打开
   - `npm run test:ci` — 离线测试（完整 `npm test` 需要已安装 WinFsp）
   - `npm run dist:personal` — 安装包 + 便携版到 `dist\`（内置应用密钥）
   - `npm run dist:public` — 安装包 + 便携版到 `dist-public\`（无应用密钥，由用户自行填写）
   - `npm run dist` — 两个都打

## 项目结构

| 文件夹 / 文件 | 作用 |
|---|---|
| `main.js`、`preload.js` | Electron 主进程、托盘、通向界面的安全桥 |
| `renderer/` | 界面（HTML、CSS、JS），简体中文 |
| `src/engine.js` | 把登录、索引、服务器、挂载、同步串起来 |
| `src/telegram.js` | Telegram 连接（GramJS）、分块上传下载、预览缓存 |
| `src/webdav.js` | 磁盘使用的本地 WebDAV 服务器 |
| `src/index-store.js` | 文件夹和文件索引 |
| `src/mount.js` | 用 rclone + WinFsp（或 `net use`）挂载 |
| `src/sync.js`、`src/pastas.js` | 会话同步；文件夹 = 私有频道 |
| `src/previas.js`、`src/miniaturas.js` | 读取缓存和图标/缩略图预加载 |
| `src/cifra.js` | 可选文件加密（密码保险库，AES-256） |
| `src/chave-api.js` | 读写内置 Telegram 应用密钥 |
| `test/` | 自动化测试（`npm test`） |
| `build/` | 图标、安装脚本（WinFsp）、密钥写入、校验、下载 vendor |
| `.github/workflows/build.yml` | GitHub Actions：Windows 公开版编译 |

重要代码规则：主进程里不要对盘符使用 `fs.*Sync`。它自己在服务磁盘文件，同步调用会把一切冻住。请用 `fs.promises`。

频道识别标记 `CHANNEL_MARK = '#teledisco-v1'` **不能改**：改了会新建第二个频道，并忽略已有数据。

## 安全与隐私

- **每个人用自己的账号。** 频道、索引和会话都留在使用者的机器和账号上。
- **会话由 Windows 加密**（DPAPI，通过 Electron 的 `safeStorage`），配置文件有备份。电脑丢了？在手机 **设置 › 设备** 里结束会话。
- **可选文件加密** 用你自己的密码：连 Telegram 也打不开内容。
- **程序从不询问账号密码**，只要 Telegram 验证码，或你开启了两步验证时的云密码。
- **没有遥测**，中间没有第三方服务器：电脑直接和 Telegram 通信。
- **测试版：** Tele2Drive 仍在测试。不要把它当作重要文件的唯一存放处。Telegram 也不是备份服务：任何不可替代的东西都请多处保存。

## 许可证和致谢

可免费用于个人和工作；见 [LICENSE](LICENSE)（英语）和原版 [LICENCA.txt](LICENCA.txt)（葡萄牙语，以它为准）。与 Telegram 无隶属关系。

原程序 **Xerife TeleDisco** © 2026 **Xerife Tech** · [youtube.com/@xerifetech](https://www.youtube.com/@xerifetech) · [github.com/XerifeTech-code/xerife-teledisco](https://github.com/XerifeTech-code/xerife-teledisco)

英语版与更名：**dimzfrantic** · [github.com/dimzfrantic/Tele2Drive](https://github.com/dimzfrantic/Tele2Drive)

简体中文二次开发：基于上述英语版。

使用了 [Electron](https://www.electronjs.org/)、[GramJS](https://github.com/gram-js/gramjs)（MIT）、[rclone](https://rclone.org/)（MIT）和 [WinFsp](https://winfsp.dev/)（GPLv3 + FLOSS 例外；见 `vendor/LICENSE-winfsp.txt`）。
