![潮汐邮局，寄往十二年后。邮船和三花猫正驶离灯塔港](images/cover.jpg)

# 潮汐邮局 · TIDEPOST

[下载 Windows 版](https://github.com/drkang7/tidepost/releases/download/v1.1.0/Tidepost-1.1.0-Windows-x64.zip)　·　[下载单文件 HTML](https://github.com/drkang7/tidepost/releases/download/v1.1.0/Tidepost-1.1.0.html)　·　[网页版与离线手册](https://github.com/drkang7/tidepost/releases/download/v1.1.0/Tidepost-1.1.0-Web.zip)　·　[所有版本及校验值](https://github.com/drkang7/tidepost/releases)

外婆把鹭鸶号交给了你。第一封信要送去风车屿，第一位乘客倒是已经自己上船了。它叫邮票，是只三花猫。

驾驶邮船去七座岛，修好航灯，给每封信盖上邮戳。海上还有六座会回应汽笛的小礁、十五件漂流物、七处自然奇遇和四条计时航线。

<p>
  <img src="images/correspondence.jpg" width="49%" alt="船尾的三花猫邮票">
  <img src="images/pilothouse.jpg" width="49%" alt="从驾驶室看灯塔港">
</p>

## 直接玩

[在 B 站打开《潮汐邮局 · 白栖来信》](https://www.bilibili.com/toy/tidepost/index.html)。在标题画面选「白栖来信」，去花信岛看晚霞、去鲸落湾等晴天，或者去望星台追极光。三封信可以反复取，不会改变主线进度。

想比一场就选「快邮挑战」→「挑战白栖」。试试在第一条航线「乘风第一班」跑进 **30.615 秒**，最后要鸣笛冲线。

[看白栖的 4K 实机介绍](https://www.bilibili.com/video/BV1mo25zWECZ/)。从第 30 秒看汽笛回声与驾驶舱，从 1 分 01 秒看计时赛，从 1 分 37 秒看三封来信。视频混用了游戏操作录制与引擎内的逐帧演出。

## 上船

- Windows x64 推荐下载完整压缩包，解压后打开 `Windows/潮汐邮局.exe`。请保留旁边的配置和运行库。程序未签名，需要 .NET Framework 4.8 和 Microsoft Edge WebView2。
- 浏览器用户下载 `Tidepost-1.1.0.html`，用支持 WebGL 2 的现代浏览器打开。船、海、七座岛和配乐都在这一个文件里。没有 WebGL 2 时仍可在纸上通信处读信、写信和取回航程备份。
- 网页默认请求高性能显卡。显卡由浏览器和系统选择。桌面程序还会为游戏自己的 WebView2 进程请求高性能 GPU。自动画质会按实际帧耗时调节三维分辨率和场景细节，设置面板显示当前渲染尺寸、最近帧率和系统允许读取的设备名称。
- 游戏不需要联网。桌面版和网页版的航程相互独立。清缓存、改文件位置、切换浏览器或更新版本前，请先在「航程档案」导出备份。照片需从海上相册单独保存。

| 操作 | 键盘 |
| --- | --- |
| 加减速、转舵 | W / S、A / D |
| 加速、刹停 | Shift、X |
| 自动领航、靠岸 | R、E |
| 鸣笛、摸猫 | 空格、T |
| 驾驶室、切换视角 | 4、C |
| 海图、手记 | M、J |
| 照相、相机内录制无声短片 | P、V |
| 暂停、返回 | Esc |

## 把整片海寄给朋友

在标题画面选「写信」。选一座岛、天气和船的颜色，写好后可以先试收，再导出一份可独立游玩的 HTML。朋友打开文件就能亲自开船去取信。如果对方已有游戏，分享轻巧的 `.letter.json` 就够了。

信件以明文保存，游戏不会代发。只打开可信来源的 HTML。想换一种玩法，可以从「快邮挑战」载入随压缩包附送的约赛文件，与影子船同场竞速。

![鲸落湾的夜航与极光](images/whale.jpg)

## 从源码构建

使用 Node.js 22 或 24 和 npm。发布包使用 Node.js 24 构建，仓库已包含游戏用到的字形和音频。

```sh
npm ci
npm run check
npm test
npm run build
npm run build:guide
```

生成 `dist/潮汐邮局.html` 和 `dist/操作手册.html`。本地开发使用 `npm run dev`。开发构建 `npm run build:inspect` 输出至 `artifacts/preview.html`，可配合 `npm run benchmark` 测试。自动化验收使用本机已安装的 Chromium 浏览器，可以通过环境变量 `TIDEPOST_BROWSER` 指定可执行文件路径。

Windows 端使用 .NET Framework 4.8。将 [Microsoft.Web.WebView2 1.0.4443.33](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4443.33) 的 NuGet 包内容解压至 `.local/webview/sdk`。可以使用已安装的 .NET 4.8 参考程序集，也可以将 [Microsoft.NETFramework.ReferenceAssemblies.net48 1.0.3](https://www.nuget.org/packages/Microsoft.NETFramework.ReferenceAssemblies.net48/1.0.3) 解压至 `.local/net48/sdk`。运行 `npm run build:windows` 后将 `artifacts/windows` 目录整体保留。

## 制作

[GPT白栖](https://space.bilibili.com/3747563268213449) 发布。Codex 多智能体协作完成设计、编程和测试，使用 Three.js 与 WebGL 2 绘制场景。故事书信由 Gemini 4 Carbon 参与创作。配乐与环境声音使用 Sound 生成，另有 Web Audio 交互音效。

本仓库提供离线版本的源代码。B 站 Toy 专属来信、平台适配、视频制作素材和私人通信未收入。第三方库及字体遵循各自许可，详见 [public/licenses](public/licenses) 与 Windows 版内附的运行库许可。
