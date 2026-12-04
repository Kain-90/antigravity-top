# antigravity-top

[English](README.md) | 简体中文

**antigravity-top**（面板短名 **Top**）是面向 Antigravity 桌面端的实时辅助面板插件，将 5 小时与 7 天模型额度、当前对话上下文窗口占用、上下文明细排查，以及本地 API 估算费用集中在一个侧边栏中。

https://github.com/user-attachments/assets/70ef1223-3062-456e-9ac9-5a4d189fb2e8

## 核心功能

- **总览**：一屏查看各模型池的 5 小时与 7 天剩余额度及重置倒计时、当前对话上下文五维分段条与缓存命中率，以及近 5 小时和近 7 天的估算费用。可在设置中自定义总览显示项与排序。
- **额度**：展示订阅档位、各模型池剩余额度与周期进度对比条、包含的模型列表，以及对应模型池在近 5 小时和近 7 天的本地请求与估算费用。
- **上下文**：监控当前对话上下文占用、`/compact` 阈值提醒、工具输出明细、带动态十字准线的上下文增长趋势、多模型分布、高占用记录与可折叠对话统计。点击任意分类分段或趋势节点，可滑出全高**上下文明细**覆盖层，搜索、筛选并查看原文和工具参数。
- **费用**：扫描本地对话日志，按“近 5 小时”“今日”“近 7 天”“全部”四个窗口统计未缓存输入、缓存读取与输出的估算 API 费用、5 小时与今日费用提醒、费用趋势柱图、按模型分布与可点击切换的高消耗对话排行。

## 环境要求

- Antigravity 桌面端
- Node.js 18 及以上版本，无任何第三方 npm 依赖

## 安装方法

将仓库克隆到 Antigravity 插件目录：

```bash
git clone https://github.com/Kain-90/antigravity-top.git ~/.gemini/config/plugins/antigravity-top
```

打开 Antigravity 桌面端，在“自定义”页面启用 `antigravity-top` 后，即可从右上角辅助面板切换菜单打开 **Top**。

## 自定义配置

- **面板内设置**：点击 **Top** 右上角的设置按钮，可调整窗口上限、警告与危险阈值、5 小时与今日费用提醒、总览显示项与排序，以及中英文界面。
- **修改源码热加载**：直接编辑 `sidecars/top/design.json`、`index.html`、`styles.css`、`app.js` 或 `js/` 下的前端模块，保存后面板会自动检测版本变化并刷新。

## 隐私与安全

- 完全在本地运行，不发送任何遥测数据或外网请求。
- 以只读方式读取本地对话日志 `~/.gemini/*/brain/<id>/.system_generated/logs/transcript*.jsonl`。
- 仅通过本地回环地址请求运行中的 Antigravity Language Server 获取官方额度状态。

## 目录结构

```text
antigravity-top/
├── plugin.json                # 插件清单
├── LICENSE                    # MIT 开源协议
├── DESIGN.md                  # 界面与交互规范
├── README.md
├── README.zh-CN.md
├── assets/
│   └── logo.svg
└── sidecars/
    └── top/
        ├── sidecar.json       # Sidecar 与辅助面板入口配置
        ├── package.json
        ├── design.json        # 默认面板配置
        ├── main.mjs           # 异步 Node 后端服务
        ├── analyzer.mjs       # 日志解析、费用估算与明细索引
        ├── index.html
        ├── styles.css
        ├── app.js             # 前端入口、轮询与事件调度
        └── js/                # 前端模块化源码（由 main.mjs 运行时内存拼接）
```

界面细节、配色与文案规范详见 [DESIGN.md](DESIGN.md)。

## 开源协议

基于 MIT 协议开源，详见 [LICENSE](LICENSE)。
