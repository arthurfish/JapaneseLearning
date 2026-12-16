# AGENTS.md

本项目用于日语 N5 自学与默写。完整项目结构、SQLite 数据表、学习路线与工具用法见 [README.md](./README.md)（教材索引见 [resources/note.md](./resources/note.md)）。

## 硬性约定

1. **标准文件格式**：所有新建或导出的学习表、默写卷必须使用 **UTF-8 with BOM**（`\uFEFF`）编码、**CRLF（`\r\n`）** 换行、RFC 4180 转义的 `.csv`；暂不生成 `.xlsx` 等 Excel 文件。
2. **`study/` 命名与字段**：
   - 学习表：`train-<from>-<to>.csv`（`seq,word,reading,chinese`）
   - 默写卷：`test-<from>-<to>-<轮次>.csv`（`seq,chinese,answer`，保留末尾空答案列）
3. **批改与重测**：判定分 `正确`、`可接受`、`需订正` 三档，直接在对话中反馈，不生成批改文件；生成重测卷时仅抽取上一轮 `需订正` 的题目，并新建下一轮编号文件（如 `-2.csv`、`-3.csv`）。
4. **禁止覆盖答卷**：不得覆盖用户已填写的默写卷或修改原答卷内容。
