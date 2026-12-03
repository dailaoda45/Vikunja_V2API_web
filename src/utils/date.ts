// 所有界面时间按浏览器本地时区显示，提交给 API 时转成带时区的 ISO 字符串。

export function pad(n: number): string {
  return String(n).padStart(2, '0')
}

// Vikunja 用 0001-01-01T00:00:00Z 表示「未录入时间」，浏览器按本地时区解析后会显示 01 08:05。
// 统一在这里把它当作空值，避免误显示为有效时间。
export function apiDate(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const v = value.trim()
  if (!v || /^0001-01-01/.test(v) || /^0000-/.test(v)) return null
  return v
}

export function localDate(iso: string | null | undefined): Date | null {
  const clean = apiDate(iso)
  if (!clean) return null
  const d = new Date(clean)
  return Number.isNaN(d.getTime()) ? null : d
}

export function dayKey(value: string | Date | null | undefined): string {
  if (!value) return ''
  const d = typeof value === 'string' ? localDate(value) : value
  if (!d) return ''
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayKey(): string {
  return dayKey(new Date())
}

export function shiftDay(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(y, m - 1, d + days)
  return dayKey(dt)
}

export function weekday(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export function monthLabel(year: number, month: number): string {
  return `${year}年${month + 1}月`
}

export function isoFromParts(y: number, m: number, d: number, h: number, minute: number): string {
  return new Date(y, m - 1, d, h, minute, 0, 0).toISOString()
}

export function isoAt(key: string, h: number, minute: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return isoFromParts(y, m, d, h, minute)
}

export function fmtFull(iso: string | null | undefined): string {
  const d = localDate(iso)
  if (!d) return ''
  return `${dayKey(d).replace(/-/g, '/')} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fmtShort(iso: string | null | undefined): string {
  const d = localDate(iso)
  if (!d) return '—'
  const k = dayKey(d)
  return `${k.slice(5).replace('-', '/')} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fmtClock(iso: string | null | undefined): string {
  const d = localDate(iso)
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : ''
}

export function parseLocalInput(value: string): string | null {
  const m = value.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/)
  if (!m) return null
  return isoFromParts(+m[1], +m[2], +m[3], +(m[4] || 9), +(m[5] || 0))
}

export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  return Math.round((new Date(by, bm - 1, bd).getTime() - new Date(ay, am - 1, ad).getTime()) / 86400000)
}

export function monthDays(year: number, month: number): { key: string; day: number; out: boolean }[] {
  const first = new Date(year, month, 1)
  const lead = (first.getDay() + 6) % 7
  const start = new Date(year, month, 1 - lead)
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    return { key: dayKey(d), day: d.getDate(), out: d.getMonth() !== month }
  })
}
