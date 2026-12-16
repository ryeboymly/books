# books

个人藏书与自撰文章仓库，兼存放工作探索脚本与电子书排版工具。

## 入口（先读这里）

1. 不知道从哪开始：读 `cold-start-guide.md`，里面有仓库导航、旧文件去向表和全部命令。
2. 找某份报告或脚本：读 `explore(工作探索)/README.md` 索引。
3. 仓根只索引、不放正文；正文一律在 `explore(工作探索)/docs/` 与 `scripts/`。

## 目录结构

| 路径 | 内容 |
|------|------|
| `cold-start-guide.md` | 3122 冷启动引导：仓库导航 + 恢复上下文全流程 |
| `originals/` | 自撰文章 |
| `collected/` | 藏书成品，一书三格式同名：`<NN_书名>.md/.html/.epub` |
| `explore(工作探索)/docs/` | 工作报告与技术文档 |
| `explore(工作探索)/scripts/` | 探索脚本（cagent / khm / relay / vdrive） |
| `tools/bookkit/` | 排版工具：md → html/epub |
| `ai黑客松/` | AIGC 视频创作大赛（赛道二）比赛材料：比赛要求、逐镜表与提示词、角色三视图 |

## ai黑客松

AIGC 视频创作大赛（赛道二《我的 N 种充电方式》）比赛材料，独立成档。

| 文件 | 内容 |
|------|------|
| `AIGC视频创作大赛-比赛要求.md` | 赛事规则、命题、奖项、群公告 Q1–Q12 速查 |
| `花式回血满电出发_逐镜表_AI提示词_V2.md` | 32 镜 / 170 秒逐镜表与全套 AI 生成提示词 |
| `三视图/` | 老陈、小夏、小林角色三视图（`原始带水印/` 为生成原图） |

## 藏书

| 书 | 文件 |
|----|------|
| 01 毒教育 | `collected/01_毒教育/01_毒教育.{md,html,epub}` |
| 02 社会操控术 | `collected/02_社会操控术/02_社会操控术.{md,html,epub}` |
| 03 红尘破 | `collected/03_红尘破/03_红尘破.{md,html,epub}` |
| 04 通透大脑 | `collected/04_通透大脑/04_通透大脑.{md,html,epub}` |

原书为 OCR 文本，经 `tools/bookkit` 重排：断句分段、清噪校错、白底 EPUB 与双端 HTML。文字内容以 Markdown 版为准。

推书进度与待推书单见 `collected/推书台账.md`（源目录 15 项：已推 4、待推 10、课程包 2 套不排入）。

## bookkit

```bash
python tools/bookkit/bookkit.py <spec.yml>
```

用法见 `tools/bookkit/README.md`。

## 约定

1. 报告进 `explore(工作探索)/docs/`，脚本进 `explore(工作探索)/scripts/`，根目录只留 README/.gitignore 与 `cold-start-guide.md`（唯一例外，入口文件）
2. 中间产物（`chunks_b64/`、`*.b64`）与测试大文件不入库
3. 新增文档/脚本时在 `explore(工作探索)/README.md` 索引表加一行——只增行，不写"共 N 个"
