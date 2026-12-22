import { Database } from 'bun:sqlite'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

function parseArgs(args: string[]) {
  const mode = args.length === 2 ? 'train' : args.shift()
  if ((mode !== 'train' && mode !== 'test') || args.length !== 2)
    throw Error('用法：bun extract-word.ts [train|test] <from> <to>')

  const [from, to] = args.map(Number)
  if (!args.every(s => /^\d+$/.test(s) && Number.isSafeInteger(Number(s))) || from < 1 || from > to)
    throw Error('起止编号必须为正整数，且 from 不能大于 to。')
  return { mode, from, to }
}

function csvField(value: unknown) {
  const text = value == null ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function main() {
  const { mode, from, to } = parseArgs(Bun.argv.slice(2))
  using db = new Database(resolve(import.meta.dir, 'study/textbook.sqlite'), { readonly: true })
  const fields = mode === 'train' ? 'seq, word, chinese, reading' : 'seq, chinese, NULL AS answer'
  const query = db.query(`SELECT ${fields} FROM words WHERE seq BETWEEN ? AND ? ORDER BY seq`)
  const rows = query.values(from, to)
  if (rows.length !== to - from + 1) {
    const [[last]] = db.query('SELECT max(seq) FROM words').values()
    throw Error(`无法完整导出 ${from}–${to}，请检查编号范围（1–${last}）。`)
  }

  const lines = [
    query.columnNames.map(csvField).join(','),
    ...rows.map(row => row.map(csvField).join(',')),
  ]
  const file = mode === 'test' ? `${mode}-${from}-${to}-1.csv` : `${mode}-${from}-${to}.csv`
  // 同名文件可能是已经填写过的答卷。
  try {
    writeFileSync(file, '\uFEFF' + lines.join('\r\n'), { flag: 'wx' })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw Error(`${file} 已存在，请先移走或重命名已有文件。`)
    throw error
  }
  console.log(`已导出 ${rows.length} 条单词到 ${resolve(file)}`)
}

try {
  main()
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
}
