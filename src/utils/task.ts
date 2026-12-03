import type { RawTask, RawReminder, RepeatKey, Task, TaskDraft, TimeState } from '../types'
import { apiDate, dayKey, fmtFull, todayKey } from './date'
import type { ParsedQuick } from './quickAdd'

export const STATUS_NAMES = ['待办', '进行中', '等待', '完成']
export const PRIORITY_NAMES = ['未设置', '低', '中', '高']
export const STATE_ORDER: TimeState[] = ['逾期', '今天', '未来', '无日期', '已完成']
export const FILTER_LABELS: Record<string, string> = {
  state: '状态',
  prio: '优先级',
  progress: '进度',
  start: '开始',
  end: '截止',
  project: '所属项目',
}

export const REPEAT_SECONDS: Record<RepeatKey, number> = {
  none: 0,
  daily: 86400,
  weekly: 604800,
  biweekly: 1209600,
  monthly: 0,
}

function repeatFromRaw(raw: RawTask): RepeatKey {
  const after = Number(raw.repeat_after || 0)
  if (after === 0 && Number(raw.repeat_mode || 0) === 1) return 'monthly'
  if (after === 86400) return 'daily'
  if (after === 604800) return 'weekly'
  if (after === 1209600) return 'biweekly'
  return 'none'
}

function remindFromRaw(raw: RawTask): string {
  const list = raw.reminders || []
  const r: RawReminder | undefined = list[0]
  if (!r) return ''
  if (r.reminder) return fmtFull(r.reminder)
  const period = Number(r.relative_period || 0)
  if (!period) return ''
  const minutes = Math.round(Math.abs(period) / 60)
  if (minutes % 1440 === 0) return `提前 ${minutes / 1440} 天`
  if (minutes % 60 === 0) return `提前 ${minutes / 60} 小时`
  return `提前 ${minutes} 分钟`
}

export function fromRaw(raw: RawTask): Task {
  const percent = raw.percent_done
  return {
    id: Number(raw.id),
    title: raw.title || '未命名任务',
    desc: typeof raw.description === 'string' ? raw.description : '',
    done: !!raw.done,
    prio: raw.priority == null ? null : Number(raw.priority),
    progress: percent == null ? null : Math.round(Number(percent) * 100),
    start: apiDate(raw.start_date),
    end: apiDate(raw.end_date),
    due: apiDate(raw.due_date),
    projectId: raw.project_id == null ? null : Number(raw.project_id),
    labelNames: (raw.labels || []).map((l) => l.title).filter(Boolean),
    bucketId: raw.bucket_id == null ? null : Number(raw.bucket_id),
    repeat: repeatFromRaw(raw),
    remind: remindFromRaw(raw),
    raw,
  }
}

export function toDraft(task: Task): TaskDraft {
  return {
    title: task.title,
    prio: task.prio,
    progress: task.progress,
    start: task.start,
    end: task.end,
    due: task.due,
    remind: task.remind,
    tags: task.labelNames.join('、'),
    projectId: task.projectId,
    repeat: task.repeat,
    desc: task.desc,
  }
}

function remindToApi(text: string): RawReminder[] {
  const value = text.trim()
  if (!value) return []
  const m = value.match(/(\d+)\s*(分钟|小时|天)/)
  if (!m) return []
  const unit = m[2] === '天' ? 86400 : m[2] === '小时' ? 3600 : 60
  return [{ relative_to: 'due_date', relative_period: -Number(m[1]) * unit }]
}

export function draftToPatch(d: TaskDraft): Record<string, unknown> {
  const repeat = d.repeat
  return {
    title: d.title.trim() || '未命名任务',
    description: d.desc,
    priority: d.prio == null || d.prio === 0 ? null : d.prio,
    percent_done: d.progress == null ? null : d.progress / 100,
    start_date: d.start,
    end_date: d.end,
    due_date: d.due,
    project_id: d.projectId,
    repeat_after: REPEAT_SECONDS[repeat] || null,
    repeat_mode: repeat === 'monthly' ? 1 : 0,
    reminders: remindToApi(d.remind),
  }
}

export function createPayload(parsed: ParsedQuick, projectId: number): Record<string, unknown> {
  return {
    title: parsed.title || '新任务',
    description: '',
    done: false,
    priority: parsed.prio === 0 ? null : parsed.prio,
    percent_done: 0,
    start_date: parsed.start,
    end_date: parsed.end,
    due_date: parsed.due,
    project_id: projectId,
    repeat_after: REPEAT_SECONDS[parsed.repeat] || null,
    repeat_mode: parsed.repeat === 'monthly' ? 1 : 0,
    reminders: remindToApi(parsed.remind),
  }
}

export function timeState(task: Task): TimeState {
  const now = todayKey()
  if (task.done) return '已完成'
  const deadline = task.end || task.due
  if (!deadline && !task.start) return '无日期'
  if (deadline) {
    const d = dayKey(deadline)
    if (d < now) return '逾期'
    if (d === now) return '今天'
    return '未来'
  }
  if (task.start && dayKey(task.start) === now) return '今天'
  return '未来'
}

export function columnValue(task: Task, key: string): string | null {
  switch (key) {
    case 'state':
      return timeState(task)
    case 'prio':
      return task.prio ? PRIORITY_NAMES[task.prio] : '未设置'
    case 'progress':
      if (task.progress == null) return '未设置'
      return `${task.progress}%`
    case 'start':
    case 'end':
      return task[key] ? '有值' : '未设置'
    case 'project':
      return String(task.projectId ?? '无项目')
    default:
      return null
  }
}

/** 只从当前任务里实际出现的值生成筛选项；顺序表仅用于排序，不用于补充不存在的选项。 */
export function filterOptions(tasks: Task[], column: string, projects?: { id: number; title: string }[]): string[] {
  const values = new Set<string>()
  tasks.forEach((task) => {
    const value = columnValue(task, column)
    if (value != null) values.add(value)
  })
  if (column === 'project' && projects) {
    const ids = new Set(projects.map((p) => String(p.id)))
    const titles = new Map(projects.map((p) => [String(p.id), p.title]))
    return [...values]
      .filter((value) => value === '无项目' || ids.has(value))
      .sort((a, b) => (titles.get(a) || a).localeCompare(titles.get(b) || b, 'zh'))
  }
  const preferred: string[] = column === 'state' ? [...STATE_ORDER] : column === 'prio' ? [...PRIORITY_NAMES] : []
  return [...values].sort((a, b) => {
    if (preferred.length) {
      const ia = preferred.indexOf(a)
      const ib = preferred.indexOf(b)
      if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
    }
    if (column === 'progress') {
      if (a === '未设置') return -1
      if (b === '未设置') return 1
      const na = Number.parseInt(a, 10)
      const nb = Number.parseInt(b, 10)
      if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb
    }
    return a.localeCompare(b, 'zh')
  })
}

export function parseTagNames(text: string): string[] {
  return text
    .split(/[,，、\s]+/)
    .map((s) => s.replace(/^#/, '').trim())
    .filter(Boolean)
}
