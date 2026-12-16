# GitHub 可用项目摘要（AIGC 视频创作大赛）

> 整理日期：2026-12-16｜用途：Ningathon CATL·AI 黑客松 AIGC 视频创作大赛（命题 2《我的 N 种充电方式》）赛前准备
> 筛选标准：有标准 SKILL.md、可直接装进 Claude Code / Codex、许可证允许使用、近期仍在更新
> 星数、许可证、更新时间均为 2026-12-16 查询结果，会变动

---

## 一、优先装（直接补 V2 逐镜表的短板）

### 1. dexhunter/seedance2-skill ★4.7k｜MIT｜2026-09-19
- 地址：https://github.com/dexhunter/seedance2-skill
- 内容：Seedance 2.0 提示词写法，含 `@Image1` 引用系统、首尾帧、运镜复用、音画节拍、视频延长与编辑。
- 为什么有用：V2 里用 `(REF-A)` 挂参考图，正好对应它的 `@` 语法；S06 换电、S12 航拍这类"英雄镜头"可改首尾帧 + 运镜参考，稳定性更高。
- 用法：把 SKILL.md 放进 `.claude/skills/` 或 Codex 的 skills 目录。

### 2. wuwangzhang1216/DirectorSKILL ★528｜MIT｜2026-08-31
- 地址：https://github.com/wuwangzhang1216/DirectorSKILL
- 内容：导演级分镜——镜头表、关键帧、图生视频运动提示词、连续性圣经、QC 修复；含 10 种导演风格叠加（斯皮尔伯格、王家卫、诺兰等）。
- 为什么有用：明确反对 "cinematic, 8K" 形容词堆砌，正好治 V2 里 cinematic 用得过滥的问题；QC 清单可覆盖"缺 no readable text、S18 未挂 REF-B、S31 三联窗灯对不上"等问题。
- 注意：风格叠加慎用，命题片要的是统一风格，不是导演模仿。

### 3. jnMetaCode/ai-shortfilm-prompts ★616｜MIT｜2026-12-14
- 地址：https://github.com/jnMetaCode/ai-shortfilm-prompts
- 内容：把点子转成 Sora / Kling / Veo / Seedance 可用的提示词，21 个类型模板、5 段式结构，有中文 README 和 cheatsheet。
- 为什么有用：适合比稿阶段快速出多版提示词，中文文档上手快。

### 4. cclank/lanshu-awesome-ai-video-kit ★486｜MIT｜2026-10-07
- 地址：https://github.com/cclank/lanshu-awesome-ai-video-kit
- 内容：企业 AI 视频工具包——411 条 prompt、15 个模型、7 个 Skill、14 篇方法论。
- 为什么有用：偏商业片/宣传片，和"品牌命题片"最接近，可参考其企业片结构。

---

## 二、剧本与分镜全流程（比稿阶段可选）

| 项目 | 星数 | 许可证 | 更新 | 说明 |
|---|---|---|---|---|
| [zenstory-ai/drama-skills](https://github.com/zenstory-ai/drama-skills) | 5.9k | MIT | 2026-12-15 | 小说改剧本、视觉设定、分镜、图/视频提示词、剪辑成片，13 个 skill |
| [eternityspring/shuohao-skills](https://github.com/eternityspring/shuohao-skills) | 7.7k | Apache-2.0 | 2026-12-16 | 拆角色、大纲、场景道具设定、剧本、切分镜 |
| [liangdabiao/Seedance2-Storyboard-Generator](https://github.com/liangdabiao/Seedance2-Storyboard-Generator) | 3.1k | 无 | 2026-12-12 | 剧本拆多集分镜 + Seedance 提示词；**无许可证，只参考思路，不要复制文件** |
| [UnderleveledBuilder/awesome-short-drama-skills](https://github.com/UnderleveledBuilder/awesome-short-drama-skills) | 3.5k | CC0-1.0 | 2026-12-15 | 121 个短剧 skill 索引，带三轮盲测排名，按"分镜/视觉资产/视频提示词"分类查 |

---

## 三、使用建议

1. **赛前装好**：12/17–12/18 在自己笔记本上装 `seedance2-skill` + `DirectorSKILL` 并跑通，比赛当天只做"套模板、出片"，不要现场装。
2. **不要全装**：`awesome-short-drama-skills` 里大部分是竖屏短剧/爽文套路，与"治愈｜可持续｜满电出发"命题不符，只挑"分镜、视觉资产"分类下 2–3 个。
3. **许可证红线**：`Seedance2-Storyboard-Generator`、`songguoxs/seedance-prompt-skill` 无许可证，比赛作品引用有版权风险；优先 MIT / Apache-2.0。
4. **风格统一**：DirectorSKILL 的导演风格叠加不要用，命题片需要统一视觉语言。

---

## 四、待办

- [ ] 拉取 `seedance2-skill` 的 SKILL.md，对照 V2 逐条给出"哪条提示词该怎么改"的清单
- [ ] 用 DirectorSKILL 的 QC 清单复查 V2 的 9 条缺 `no readable text`、S18 未挂 REF-B、S31 三联窗灯
