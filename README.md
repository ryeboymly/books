# books

个人藏书、自撰文章和 AI 视频创作资料。

## 目录

| 入口 | 内容 |
|------|------|
| [藏书](collected/) | 每本书提供 Markdown、HTML 和 EPUB 三种格式 |
| [自撰文章](originals/) | 随笔与投资思考 |
| [排版工具](tools/bookkit/README.md) | 从 Markdown 生成 HTML 和 EPUB |
| [AI 视频制作指南](ai-video-guide.html) | 下载后在浏览器中打开 |
| [AI 黑客松](ai黑客松/) | 赛事规则、逐镜表、提示词和角色素材 |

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
