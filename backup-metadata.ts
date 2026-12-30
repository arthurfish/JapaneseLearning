import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

interface MetadataRow {
  file: string
  created_at: string
  modified_at: string
  sha256: string
}

const STUDY_DIR = resolve(import.meta.dir, 'study')
const META_FILE = resolve(STUDY_DIR, 'metadata.csv')
const HEADER = 'file,created_at,modified_at,sha256'

function formatLocalIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const offsetMin = -date.getTimezoneOffset()
  const sign = offsetMin >= 0 ? '+' : '-'
  const absMin = Math.abs(offsetMin)
  const tz = `${sign}${pad(Math.floor(absMin / 60))}:${pad(absMin % 60)}`
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${tz}`
  )
}

function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      fields.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  fields.push(cur)
  return fields
}

function loadExisting(): Map<string, MetadataRow> {
  const map = new Map<string, MetadataRow>()
  if (!existsSync(META_FILE)) return map
  const text = readFileSync(META_FILE, 'utf8').replace(/^\uFEFF/, '')
  const lines = text.split(/\r?\n/).filter(l => l.length > 0)
  for (const line of lines.slice(1)) {
    const [file, created_at, modified_at, sha256] = parseCsvLine(line)
    if (file && sha256) {
      map.set(file, { file, created_at, modified_at, sha256 })
    }
  }
  return map
}

function sha256Of(path: string): string {
  const bytes = readFileSync(path)
  return new Bun.CryptoHasher('sha256').update(bytes).digest('hex')
}

function main() {
  const existing = loadExisting()
  const files = readdirSync(STUDY_DIR)
    .filter(name => name.toLowerCase().endsWith('.csv') && name.toLowerCase() !== 'metadata.csv')
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))

  let added = 0
  let updated = 0
  let kept = 0

  const rows: MetadataRow[] = files.map(file => {
    const fullPath = resolve(STUDY_DIR, file)
    const sha256 = sha256Of(fullPath)
    const prev = existing.get(file)

    if (prev && prev.sha256 === sha256) {
      kept++
      return prev
    }

    const st = statSync(fullPath)
    const createdAt = formatLocalIso(st.birthtime.getTime() > 0 ? st.birthtime : st.mtime)
    const modifiedAt = formatLocalIso(st.mtime)

    if (prev) {
      updated++
      return {
        file,
        created_at: prev.created_at || createdAt,
        modified_at: modifiedAt,
        sha256,
      }
    }

    added++
    return {
      file,
      created_at: createdAt,
      modified_at: modifiedAt,
      sha256,
    }
  })

  const lines = [
    HEADER,
    ...rows.map(r => [r.file, r.created_at, r.modified_at, r.sha256].map(csvField).join(',')),
  ]
  writeFileSync(META_FILE, '\uFEFF' + lines.join('\r\n'), 'utf8')
  console.log(
    `已同步 study/metadata.csv：共 ${rows.length} 条（新增 ${added}，更新 ${updated}，锁定未变 ${kept}）`,
  )
}

main()
