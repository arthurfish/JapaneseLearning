import { writeFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import ExcelJS from 'exceljs'

function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return ''
  if (typeof value !== 'object') return String(value)
  if (value instanceof Date) return value.toISOString()
  if ('richText' in value) return value.richText.map(part => part.text).join('')
  if ('hyperlink' in value) return value.text
  if ('error' in value) return value.error
  return cellText(value.result)
}

function csvField(text: string) {
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

async function main() {
  const args = Bun.argv.slice(2)
  if (args.length !== 1 || extname(args[0]).toLowerCase() !== '.xlsx')
    throw Error('用法：bun excel-to-csv.ts <Excel 文件路径.xlsx>')

  const input = resolve(args[0])
  const output = input.slice(0, -extname(input).length) + '.csv'
  const book = new ExcelJS.Workbook()
  await book.xlsx.readFile(input)
  const sheet = book.worksheets[0]
  if (!sheet) throw Error('Excel 文件中没有工作表。')

  // 按整张表的列数补齐每行，保留自测表末尾的空答案列。
  const width = sheet.columnCount
  const lines: string[] = []
  sheet.eachRow({ includeEmpty: true }, row => {
    const fields = Array.from({ length: width }, (_, i) =>
      csvField(cellText(row.findCell(i + 1)?.value)))
    lines.push(fields.join(','))
  })

  try {
    writeFileSync(output, '\uFEFF' + lines.join('\r\n'), { flag: 'wx' })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw Error(`${output} 已存在，请先移走或重命名已有文件。`)
    throw error
  }
  console.log(`已导出工作表「${sheet.name}」到 ${output}`)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
