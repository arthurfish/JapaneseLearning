# JapaneseLearning

用本地《万词对策 N5》和《TRY! N5》做日语 N5 学习与自测。核心教材链接、章节音频索引、阶段验收、核对记录及全部本地资料目录已拆分至 [resources/note.md](./resources/note.md)。

## 学习路线

1. **单词**：看中文先口答，再用日语输入法打出假名，对照原词、读音和录音标出不熟词。
2. **词伙**：从短搭配练到带地点、时间或对象的扩展短语，错用助词连同动词一起复习。
3. **语法**：按《TRY!》情境遮住例句独立造句，再回原页核对。
4. **综合输出**：完成[阶段验收](./resources/note.md#学习与阶段验收)，掌握后进入 N4。

## 数据

[study/textbook.sqlite](./study/textbook.sqlite) 共 8 张表、4,641 条记录，与 [data/](./data/) 中的 8 份 CSV 一致：

| 内容 | 表名 | 记录数 | 主要字段 |
| --- | --- | ---: | --- |
| [单词](./data/单词.csv) | `words` | 1,324 | `seq`, `word`, `reading`, `chinese`, `category`, `source` |
| [词伙](./data/词伙.csv) | `collocations` | 1,597 | `seq`, `collocation`, `reading`, `chinese`, `category`, `source` |
| [语法](./data/语法.csv) | `grammar` | 453 | `seq`, `form`, `usage`, `category`, `example`, `source`, `notes` |
| [固定表达](./data/固定表达.csv) | `fixed_expressions` | 25 | `seq`, `chapter`, `original_item`, `form`, `usage`, `original_example`, `notes` |
| [数词读音](./data/数词读音.csv) | `number_readings` | 328 | `seq`, `chapter`, `category`, `written_form`, `reading` |
| [例句与问答](./data/例句.csv) | `example_sentences` | 679 | `seq`, `chapter`, `original_number`, `japanese`, `chinese` |
| [原注](./data/原注.csv) | `original_notes` | 35 | `seq`, `chapter`, `original_number`, `note`, `source_file` |
| [章末练习](./data/练习.csv) | `exercises` | 200 | `seq`, `chapter`, `question_number`, `question`, `answer`, `option_1`–`option_4` |

`exercises` 与 `original_notes` 按 `(source_file, seq)` 定位，其余六表按 `seq`（从 1 开始）定位；回查原书看 `source` 或 `chapter` + `original_number`。

## 工具

需要 [Bun](https://bun.sh/)，首次使用运行 `bun install --frozen-lockfile`。

- **导出单词表**（[extract-word.ts](./extract-word.ts)，当前 `words.seq` 范围 1–1324，输出带 BOM 的 UTF-8 CSV）：
  - `bun extract-word.ts <from> <to>` → 输出 `train-<from>-<to>.csv`（`seq`、`word`、`chinese`、`reading`）
  - `bun extract-word.ts test <from> <to>` → 输出 `test-<from>-<to>-1.csv`（`seq`、`chinese`、`answer`）
  - 文件保存在当前工作目录，同名文件已存在时会停止，避免覆盖答卷。
- **Excel 转 CSV**（[excel-to-csv.ts](./excel-to-csv.ts)，历史 `.xlsx` 转换用）：
  - `bun excel-to-csv.ts <path.xlsx>` → 在同目录生成带 BOM 的 UTF-8 同名 `.csv`，保留空答案列与换行。
- **备份学习文件元数据**（[backup-metadata.ts](./backup-metadata.ts)）：
  - `bun backup-metadata.ts` → 扫描 `study/*.csv` 增量更新 `study/metadata.csv`（`file,created_at,modified_at,sha256`）；内容哈希未变的行自动锁定原时间戳，避免重新克隆覆盖历史时间。
- **MiniMax 日语语音合成**：已配置本地 `resources/Minimax-api-key.txt`（`t2a_v2` 接口），模型单价、计费规则、音色推荐与日语批量生成避坑详见 [resources/tts.md](./resources/tts.md)。

## 练习文件与批改规范

- **标准格式**：本项目所有学习表和默写卷统一采用 **UTF-8 with BOM** 编码、**CRLF（`\r\n`）** 换行、RFC 4180 转义的 `.csv`，暂不使用 Excel 格式。
- **`study/` 命名规范**：
  - 学习表：`train-<from>-<to>.csv`（字段：`seq,word,chinese,reading`）
  - 默写卷：`test-<from>-<to>-<轮次>.csv`（字段：`seq,chinese,answer`）；第 1 轮为全量默写，第 2 轮起为上一轮错题重测。
  - 元数据清单：`metadata.csv`（字段：`file,created_at,modified_at,sha256`，由 [backup-metadata.ts](./backup-metadata.ts) 维护），用于补充 Git 不保存的文件创建/修改时间（ISO 8601 带时区）；增量同步时若已有文件 `sha256` 未变化则锁定原时间戳，仅在新增或内容变更时更新，防止重新克隆覆盖历史时间。
- **默写与重测规则**：
  - 默写只填假名（外来语用片假名），多读音可用 `・` 或 `／` 分隔，不会留空或填 `？`。
  - 批改判定分三档：`正确`、`可接受`、`需订正`；批改直接在对话中给出，不额外落盘批改文件；下一轮重测仅抽取 `需订正` 题目，新建下一轮编号文件，不覆盖已有答卷。

## 同步与备份

- 日常练习直接以 UTF-8 BOM `.csv` 存入 `study/` 提交（Git 忽略 `.xlsx` 等 Excel 文件）。
- `data/`、`study/textbook.sqlite`、`resources/note.md` 与 `resources/tts.md` 随仓库提交；`resources/` 下的教材 PDF、音频与本地 API 密钥文件（如 `Minimax-api-key.txt`）被 Git 忽略，需单独备份且不得提交。
