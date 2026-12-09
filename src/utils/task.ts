import type { RawTask, RawReminder, RepeatKey, Task, TaskBucket, TaskDraft, TimeState } from '../types'
import { apiDate, dayKey, fmtFull, todayKey } from './date'
import type { ParsedQuick } from './quickAdd'

export const STATUS_NAMES = ['待办', '进行中', '等待', '完成']
/** 「等待」标签的规范名：前端拖拽到等待列、或用户手动加标签，都用这一个。 */
export const WAIT_LABEL = '等待'
/** 视为「等待」的标签名（小写比较），中文/英文/Vikunja 常见写法都收。 */
export const WAIT_LABELS = [WAIT_LABEL, 'waiting', 'wait', 'hold', 'on hold', 'onhold', 'paused', 'blocked', 'pending', '暂停', '挂起', '阻塞', '搁置']
export const PRIORITY_NAMES = ['未设置', '低', '中', '高']
export const STATE_ORDER: TimeState[] = ['逾期', '持续', '今天', '未来', '无日期', '已完成']
export const FILTER_LABELS: Record<string, string> = {
  state: '时间',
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

/**
 * 看板列名 → 状态序号。Vikunja 默认三列是 To-Do / Doing / Done，
 * 中文实例常见 待办 / 进行中 / 已完成，也有用 Backlog、Waiting。
 * 认不出名字就按列顺序推断：第一列待办、第二列进行中、其余等待。
 */
export function bucketToStatus(title: string, index: number, isDoneBucket = false): number {
  if (isDoneBucket) return 3
  const t = (title || '').toLowerCase()
  if (/done|complete|finish|完成|已结|结束/.test(t)) return 3
  if (/wait|pending|await|block|hold|暂停|等待|阻塞|搁置|待定|待确认|待回复/.test(t)) return 2
  if (/doing|progress|active|review|进行|正在|处理中|开发|排查|推进/.test(t)) return 1
  if (/todo|to-do|backlog|open|inbox|new|待办|未开始|计划|需求/.test(t)) return 0
  return index === 0 ? 0 : index === 1 ? 1 : 2
}

/** 任务是否带「等待」类标签（跨项目通用，不需要每个项目都建 Waiting 列）。 */
export function hasWaitLabel(task: Task): boolean {
  return task.labelNames.some((name) => WAIT_LABELS.includes(String(name).trim().toLowerCase()))
}

/**
 * 状态序号：完成 → 等待标签 → 看板列 → 本地兜底。
 * 「等待」优先用标签表达，看板列只是可选的另一条路。
 */
export function taskStatus(
  task: Task,
  statusMap: Record<string, number>,
  bucketOf?: Record<number, TaskBucket>,
): number {
  if (task.done) return 3
  if (hasWaitLabel(task)) return 2
  // 项目的看板列是服务端真相，`statusMap` 只是没有看板视图时的本地兜底。
  const bucket = bucketOf?.[task.id]
  if (bucket) return bucket.status
  return statusMap[task.id] ?? 0
}

/**
 * 任务日期是否覆盖今天：
 * - 同时有开始与结束（或截止）：开始 ≤ 今天 ≤ 结束；
 * - 只有开始：开始日就是今天；
 * - 只有结束 / 截止：截止日就是今天。
 * 完全没有日期的任务返回 false，不参与「今天」。
 */
export function spansToday(task: Task): boolean {
  const now = todayKey()
  const start = task.start ? dayKey(task.start) : null
  const end = task.end ? dayKey(task.end) : task.due ? dayKey(task.due) : null
  if (!start && !end) return false
  if (start && end) return start <= now && end >= now
  if (start) return start === now
  return end === now
}

/** 是否属于「今天」清单：日期覆盖今天，且状态为待办 / 进行中。 */
export function isTodayTask(
  task: Task,
  statusMap: Record<string, number>,
  todayIds: number[] = [],
  bucketOf?: Record<number, TaskBucket>,
): boolean {
  if (!task.start && !task.end && !task.due) return false
  const status = taskStatus(task, statusMap, bucketOf)
  if (status !== 0 && status !== 1) return false
  return spansToday(task) || todayIds.includes(task.id)
}

/**
 * 是否逾期：优先看**截止时间**（`due`），没有截止才退回**结束时间**（`end`）。
 * 精确到时刻判断，今天 18:00 截止的任务在 18:05 才算逾期。
 */
export function isOverdue(task: Task): boolean {
  if (task.done) return false
  const deadline = task.due || task.end
  if (!deadline) return false
  return new Date(deadline).getTime() < Date.now()
}

export function timeState(task: Task): TimeState {
  const now = todayKey()
  if (task.done) return '已完成'
  if (isOverdue(task)) return '逾期'
  const started = task.start ? dayKey(task.start) : null
  const ended = task.end ? dayKey(task.end) : null
  const due = task.due ? dayKey(task.due) : null
  // 取结束与截止里更晚的一天作为「最后一个时间点」，避免结束早于截止时判断错位。
  let last: string | null = null
  for (const key of [ended, due]) if (key && (!last || key > last)) last = key
  if (!last && !started) return '无日期'
  if (last === now) return '今天'
  if (last && last > now) return started && started < now ? '持续' : '未来'
  if (last && last < now) return '持续'
  if (started === now) return '今天'
  if (started && started < now) return '持续'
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
