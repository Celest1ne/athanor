# Athanor — 长篇轻小说 → 角色 SKILL / 角色卡 工作台

v0.1（2026-12-21）。把「按台词蒸馏角色」这套流程做成可用软件：读入整本轻小说 txt，切章/场景/「」台词，给台词标说话人，按角色蒸馏统计，生成 SKILL 角色技能（CSP 六层改编）并通过质量门与引语核实，最后导出 CCv3 / CCv2 / Ooba 角色卡（json + png + charx）。

## 启动

双击 `app\start.bat`，或命令行：

```
"C:\Program Files\nodejs\node.exe" "E:\Athanor\app\server.mjs"
```

然后浏览器打开 http://127.0.0.1:1733 （server 启动后会打印同样地址）。

## 使用流程（左侧新建项目，右侧步骤）

1. **新建项目**：填项目名、作品名、角色表（每行：主名 别名1 别名2）、选原文 txt → 自动切分。
2. **切分**：得到章 / 场景 / 台词计数（例：vol1 = 9 章 / 106 场景 / 1,553 条）。
3. **教师标注**（台词 → 说话人 + 置信度）：
   - 填 Base URL / API Key / Model，点「LLM 标注全部章」（OpenAI 兼容 chat completions 接口，逐章调用）；
   - 或导入现成 `teacher.json`（如 `books/vol_teacher.json`）。
4. **蒸馏**：按角色汇总台词、每章条数、风格统计（平均句长 / 疑问 / 停顿 / 感叹 / 短句）。
5. **SKILL 生成 + 检验**：选角色 → 生成 SKILL（SKILL.md + manifest.json + references/sources.json + distillation.md + research/01–06），自动做 9 项质量门；「全量现检」做引语核实（「」短语逐条比对原文，0 编造）与质量门复检。
6. **导出角色卡**：ccv3.json / ccv2.json / ooba.json / ccv3.png（tEXt `ccv3` 块）/ .charx。

## 比照验证（演示项目 vol1 = book_1206_vol1.txt）

- 切分：9 章 / 106 场景 / 1,553 台词（与 Python 原型逐章一致）
- 教师导入：1,553 / 1,549 已标（4 条无标）
- 蒸馏：志藤 709 / 乙咲 374 / 美亚 123 / 夏音 95 / 同学 70 / 优月老师 38 / 稻叶雪绪 37 / 其他…
- SKILL：乙咲玲、志藤凛太郎、优月老师、稻叶雪绪 均 9/9，引语核实 0 编造
- 卡：4 个角色 json/png/charx 全部写出（pNG magic / tEXt / ccv3 已检）

## 目录

- `app\server.mjs` — 本地 HTTP 服务（标准 Node.js，端口 1733）
- `app\core.mjs` — 切分、教师对齐/导入、LLM 教师调用、蒸馏、SKILL 生成、质量门、引语核实、卡片数据
- `app\cards.mjs` — CCv3/CCv2/Ooba 构建、PNG(tEXt) 嵌入、CHARX 打包/读取、CRC32
- `app\ui\index.html` — 单页界面
- `projects\<slug>\` — 项目数据：project.json / source.txt / pack.json / teacher.json / distill/ / skellss/ / cards/
- `books\` — 原型数据（切章、vol_pack、vol_teacher、vol_distil）

## 打包

- **便携版（dist）**：`node E:\Athanor\app\build_exe.mjs` → `dist\Athanor\Athanor.exe`（用 Electron 运行时 + `resources\app` 文件）
- **安装包 / 发布包（pkg）**：`node E:\Athanor\app\build_pkg.mjs` → 一条命令完成：同步 app 源到 pkg（server/core/cards/ui）、重打 `pkg\release\win-unpacked\resources\app.asar`、把图标用 resedit 写进 exe、重压 `pkg\release\Athanor-<version>-win64.zip`（纯 JS zip，不依赖 PowerShell）
- **图标**：`python E:\Athanor\tmp_icon\build_icon.py`（从 `ui_ref\icon_source_942.png` 生成 app/ui 与 pkg/build 的 png/ico）
- 注：`electron-builder` 在 DSH 沙箱里无法跑（它 spawn `app-builder.exe` 被命名管道限制拦下），所以 pkg 发布用 `build_pkg.mjs`；沙箱外仍可用 electron-builder，但 yml 里 `signAndEditExecutable: false`，exe 图标需由 `build_pkg.mjs`（或 `tmp_icon\patch_exe_icon.mjs`）补上。

## 已知限制（v0.1）

- SKILL 目前是**统计模板自动生成**（≥ 9/9 质量门），尚未接 LLM 语义润色（行为动态/社会认知/决策逻辑仍是模板骨架）。
- LLM 教师标注调用代码已写但未在本机实测（无 API key）；目前用导入 teacher.json 验证全链路。
- 已可打包为便携 exe（`dist\Athanor\Athanor.exe`）与发布 zip（`pkg\release`）；日常开发仍可直接用 `start.bat` 启动（Node.js 在 `C:\Program Files\nodejs\node.exe`）。
- 分支 2（本地小模型训练 / 对话）未开始。
