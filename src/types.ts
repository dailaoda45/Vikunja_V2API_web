// 这里只描述前端需要用到的字段。Vikunja 返回的原始对象会保留在 raw 里，
// 更新任务时把改动合并回 raw 再提交，避免误删服务端上的其他字段。

export type ApiVersion = 'auto' | 'v2' | 'v1'

export interface Config {
  baseUrl: string
  token: string
  version: ApiVersion
}

export interface RawLabel {
  id: number
  title: string
  hex_color?: string | null
}

export interface RawReminder {
  reminder?: string | null
  relative_to?: string | null
  relative_period?: number | null
}

export interface RawTask {
  id: number
  title: string
  description?: string | null
  done?: boolean
  priority?: number | null
  percent_done?: number | null
  start_date?: string | null
  end_date?: string | null
  due_date?: string | null
  project_id?: number | null
  bucket_id?: number | null
  labels?: RawLabel[] | null
  repeat_after?: number | null
  repeat_mode?: number | null
  reminders?: RawReminder[] | null
  [key: string]: unknown
}

export interface Project {
  id: number
  title: string
  hex_color?: string | null
  parentId: number | null
}

export type RepeatKey = 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly'

export interface Task {
  id: number
  title: string
  desc: string
  done: boolean
  prio: number | null // null / 0 未设置，1 低，2 中，3 高
  progress: number | null // 0~100，null 表示未设置
  start: string | null
  end: string | null
  due: string | null
  projectId: number | null
  labelNames: string[]
  bucketId: number | null
  repeat: RepeatKey
  remind: string
  raw: RawTask
}

export interface TaskDraft {
  title: string
  prio: number | null
  progress: number | null
  start: string | null
  end: string | null
  due: string | null
  remind: string
  tags: string
  projectId: number | null
  repeat: RepeatKey
  desc: string
}

export type NavKey = '今天' | '明天' | '未来 7 天' | '全部任务' | '已完成' | string
export type ViewKey = 'list' | 'board' | 'cal' | 'gantt'
export type TimeState = '逾期' | '持续' | '今天' | '未来' | '无日期' | '已完成'

// Vikunja 0.24 起看板列（bucket）挂在项目视图上，不在项目上。
export interface ProjectView {
  id: number
  title: string
  view_kind?: string
  default_bucket_id?: number | null
  done_bucket_id?: number | null
  bucket_configuration_mode?: string
}

export interface RawBucket {
  id: number
  title: string
  position?: number
  count?: number
  tasks?: { id: number }[]
}

/** 一个看板列在前端对应的状态序号，以及它在视图里的顺序。 */
export interface BucketColumn {
  id: number
  title: string
  status: number
  position: number
}

/** 任务当前落在哪个看板列，用于反向推导状态。 */
export interface TaskBucket {
  bucketId: number
  viewId: number
  projectId: number
  status: number
}

export interface FilterState {
  [column: string]: string[]
}
