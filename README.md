# Athanor — 长篇轻小说 → 角色 SKILL / 角色卡 工作台

v0.1.0（2026-12-21）。把「按台词蒸馏角色」这套流程做成可用软件：读入整本轻小说 txt，切章/场景/「」台词，给台词标说话人，按角色蒸馏统计，生成 SKILL 角色技能（CSP 六层改编）并通过质量门与引语核实，最后导出 CCv3 / CCv2 / Ooba 角色卡（json + png + charx）。

## 下载

- **Release**：[v0.1.0](https://github.com/Celest1ne/athanor/releases) — `Athanor-0.1.0-win64.zip`（Windows x64，解压后运行 `Athanor.exe`）。
- **源码运行**：`node app/server.mjs`，然后浏览器打开 http://127.0.0.1:1733 （server 启动后会打印同样地址）。
  - 注：源码使用本机 Node.js 运行时（`import … from 'node:http'` 方言）；在标准 Node 下需改用对应模块，或直接使用上面的打包版。

## 使用流程（左侧新建项目，右侧步骤）

1. **新建项目**：填项目名、作品名、角色表（每行：主名 别名1 别名2）、选原文 txt → 自动切分。
2. **切分**：得到章 / 场景 / 台词计数（例：vol1 = 9 章 / 106 场景 / 1,553 条）。
3. **教师标注**（台词 → 说话人 + 置信度）：
   - 填 Base URL / API Key / Model，点「LLM 标注全部章」（OpenAI 兼容 chat completions 接口，逐章调用）；
   - 或导入现成 `teacher.json`。
4. **蒸馏**：按角色汇总台词、每章条数、风格统计（平均句长 / 疑问 / 停顿 / 感叹 / 短句）。
5. **SKILL 生成 + 检验**：选角色 → 生成 SKILL（SKILL.md + manifest.json + references/sources.json + distillation.md + research/01–06），自动做 9 项质量门；「全量现检」做引语核实（「」短语逐条比对原文，0 编造）与质量门复检。
6. **导出角色卡**：ccv3.json / ccv2.json / ooba.json / ccv3.png（tEXt `ccv3` 块）/ .charx。

## 目录

- `app/server.mjs` — 本地 HTTP 服务（标准 Node，端口 1733）
- `app/core.mjs` — 切分、教师对齐/导入、LLM 教师调用、蒸馏、SKILL 生成、质量门、引语核实、卡片数据
- `app/cards.mjs` — CCv3/CCv2/Ooba 构建、PNG(tEXt) 嵌入、CHARX 打包/读取、CRC32
- `app/ui/` — 单页界面（index.html / app.js / ui.css）
- `pkg/` — 打包配置（electron-builder.yml / main.mjs / build/icon.*）
- `projects/<slug>/` — 项目数据（project.json / source.txt / pack.json / teacher.json / distill/ / skells/ / cards/）。**本仓库不分发示例原著文本与角色数据**；这些目录在本地运行时自动生成，并已被 `.gitignore` 排除
- `app/build_exe.mjs`、`app/build_pkg.mjs` — 打包脚本

## 打包

- **便携版（dist）**：`node app/build_exe.mjs` → `dist\Athanor\Athanor.exe`（Electron 运行时 + `resources\app` 文件）
- **安装包 / 发布包（pkg）**：`node app/build_pkg.mjs` → 一条命令完成：同步 app 源到 pkg（server/core/cards/ui）、重打 `pkg\release\win-unpacked\resources\app.asar`、把图标写进 exe、重压 `pkg\release\Athanor-<version>-win64.zip`
- 注：`electron-builder` 在 DSH 沙箱里无法跑（spawn `app-builder.exe` 被命名管道限制拦下），所以 pkg 发布用 `build_pkg.mjs`；该脚本里含本机路径（如 `E:\awe\node_modules\…`），换机需按实际路径调整。

## 已知限制（v0.1）

- SKILL 目前是**统计模板自动生成**（≥ 9/9 质量门），尚未接 LLM 语义润色（行为动态 / 社会认知 / 决策逻辑仍是模板骨架）。
- LLM 教师标注调用代码已写但未在本机实测（无 API key）；目前用导入 teacher.json 验证全链路。
- 已可打包为便携 exe（`dist\Athanor\Athanor.exe`）与发布 zip（`pkg\release`）；日常开发仍可直接用 `app\start.bat` 启动。
- 分支 2（本地小模型训练 / 对话）未开始。

## 许可证

MIT © Celest1ne，详见 [LICENSE](LICENSE)。
