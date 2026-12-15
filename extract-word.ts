import { Database } from 'bun:sqlite'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ExcelJS from 'exceljs'

function parseArgs(args: string[]) {
  const mode = args.length === 2 ? 'train' : args.shift()
  if ((mode !== 'train' && mode !== 'test') || args.length !== 2)
    throw Error('用法：bun extract-word.ts [train|test] <from> <to>')

  const [from, to] = args.map(Number)
  if (!args.every(s => /^\d+$/.test(s) && Number.isSafeInteger(Number(s))) || from < 1 || from > to)
    throw Error('起止编号必须为正整数，且 from 不能大于 to。')
  return { mode, from, to }
}

async function main() {
  const { mode, from, to } = parseArgs(Bun.argv.slice(2))
  using db = new Database(resolve(import.meta.dir, 'study/textbook.sqlite'), { readonly: true })
  const fields = mode === 'train' ? 'seq, word, reading, chinese' : 'seq, chinese, NULL AS answer'
  const query = db.query(`SELECT ${fields} FROM words WHERE seq BETWEEN ? AND ? ORDER BY seq`)
  const rows = query.values(from, to)
  if (rows.length !== to - from + 1) {
    const [[last]] = db.query('SELECT max(seq) FROM words').values()
    throw Error(`无法完整导出 ${from}–${to}，请检查编号范围（1–${last}）。`)
  }

  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet(mode, { views: [{ state: 'frozen', ySplit: 1 }] })
  sheet.columns = query.columnNames.map(header => ({
    header,
    width: header === 'seq' ? 9 : header === 'chinese' ? 42 : 36,
    style: { font: { name: 'Yu Gothic', size: 12 }, alignment: { vertical: 'middle' } },
  }))
  sheet.addRows(rows)
  sheet.eachRow((row, index) => {
    row.height = index === 1 ? 28 : 24
  })
  const header = sheet.getRow(1)
  header.font = { name: 'Yu Gothic', size: 12, bold: true, color: { argb: 'FFFFFFFF' } }
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF205764' } }
  if (mode === 'test') sheet.getColumn(3).numFmt = '@'

  const file = `${mode}-${from}-${to}.xlsx`
  const data = await book.xlsx.writeBuffer()
  // 同名文件可能是已经填写过的答卷。
  try {
    writeFileSync(file, new Uint8Array(data), { flag: 'wx' })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw Error(`${file} 已存在，请先移走或重命名已有文件。`)
    throw error
  }
  console.log(`已导出 ${rows.length} 条单词到 ${resolve(file)}`)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
