import type { RepeatKey } from '../types'
import { isoAt, shiftDay, todayKey, weekday } from './date'

export interface QuickChip {
  label: string
  value: string
}

export interface ParsedQuick {
  title: string
  chips: QuickChip[]
  prio: number | null
  tags: string[]
  project: string | null
  start: string | null
  end: string | null
  due: string | null
  repeat: RepeatKey
  remind: string
}

const PRIO_MAP: Record<string, number> = { 无: 0, 低: 1, 中: 2, 高: 3 }
const WD_MAP: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 }

function weekdayKey(name: string, nextWeek: boolean): string {
  const target = WD_MAP[name] ?? 1
  const cur = weekday(todayKey())
  const targetIndex = (target + 6) % 7 // 周一=0
  const curIndex = (cur + 6) % 7
  const delta = nextWeek ? 7 - curIndex + targetIndex : (targetIndex - curIndex + 7) % 7
  return shiftDay(todayKey(), delta)
}

/** 中文快速添加解析：今天 09:00-11:00 交报告 !高 #工作 +工作 */
export function parseQuickAdd(input: string): ParsedQuick {
  let rest = input.trim()
  const chips: QuickChip[] = []
  const result: ParsedQuick = {
    title: '',
    chips,
    prio: null,
    tags: [],
    project: null,
    start: null,
    end: null,
    due: null,
    repeat: 'none',
    remind: '',
  }

  function take(re: RegExp, fn: (m: RegExpMatchArray) => void) {
    const m = rest.match(re)
    if (!m) return
    rest = rest.replace(m[0], ' ')
    fn(m)
  }

  let targetDay = ''
  take(/今天|明天|后天|大后天|下周[一二三四五六日天]|周[一二三四五六日天]/, (m) => {
    const word = m[0]
    chips.push({ label: '日期', value: word })
    if (word === '今天') targetDay = todayKey()
    else if (word === '明天') targetDay = shiftDay(todayKey(), 1)
    else if (word === '后天') targetDay = shiftDay(todayKey(), 2)
    else if (word === '大后天') targetDay = shiftDay(todayKey(), 3)
    else if (word.startsWith('下周')) targetDay = weekdayKey(word.slice(2), true)
    else targetDay = weekdayKey(word.slice(1), false)
  })

  take(/(\d{1,2}):(\d{2})\s*[-~至到]\s*(\d{1,2}):(\d{2})/, (m) => {
    const text = `${m[1]}:${m[2]}-${m[3]}:${m[4]}`
    chips.push({ label: '时间段', value: text })
    const day = targetDay || todayKey()
    result.start = isoAt(day, +m[1], +m[2])
    result.end = isoAt(day, +m[3], +m[4])
  })

  if (!result.start) {
    take(/\d{1,2}:\d{2}/, (m) => {
      chips.push({ label: '时间', value: m[0] })
      const [h, minute] = m[0].split(':').map(Number)
      const day = targetDay || todayKey()
      result.due = isoAt(day, h, minute)
    })
  }

  if (targetDay && !result.start && !result.due) {
    result.due = isoAt(targetDay, 18, 0)
  }

  take(/每两周|每天|每周|每月/, (m) => {
    chips.push({ label: '重复', value: m[0] })
    result.repeat = ({ 每天: 'daily', 每周: 'weekly', 每两周: 'biweekly', 每月: 'monthly' } as Record<string, RepeatKey>)[m[0]] || 'none'
  })

  take(/!(高|中|低|无)/, (m) => {
    chips.push({ label: '优先级', value: m[0] })
    result.prio = PRIO_MAP[m[1]] ?? null
  })

  take(/提前\s*(\d+)\s*(分钟|小时|天)/, (m) => {
    chips.push({ label: '提醒', value: m[0] })
    result.remind = `提前 ${m[1]} ${m[2]}`
  })

  const tagMatches = rest.match(/#[^\s#]+/g) || []
  tagMatches.forEach((tag) => chips.push({ label: '标签', value: tag }))
  result.tags = tagMatches.map((tag) => tag.slice(1)).filter(Boolean)
  rest = rest.replace(/#[^\s#]+/g, ' ')

  const projectMatch = rest.match(/\+[^\s+]+/)
  if (projectMatch) {
    chips.push({ label: '项目', value: projectMatch[0] })
    result.project = projectMatch[0].slice(1)
    rest = rest.replace(projectMatch[0], ' ')
  }

  result.title = rest.replace(/\s+/g, ' ').trim()
  return result
}
