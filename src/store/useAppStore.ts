import { create } from 'zustand'
import { api, ApiError, detectVersion, normalizeBase } from '../api/client'
import type { BucketColumn, Config, FilterState, NavKey, Project, RawLabel, RawTask, Task, TaskBucket, TaskDraft, ViewKey } from '../types'
import { dayKey, isoAt, shiftDay, todayKey } from '../utils/date'
import { parseQuickAdd } from '../utils/quickAdd'
import { bucketToStatus, columnValue, createPayload, draftToPatch, fromRaw, hasWaitLabel, isTodayTask, parseTagNames, STATUS_NAMES, taskStatus, timeState, WAIT_LABEL, WAIT_LABELS } from '../utils/task'

const KEY = 'vk-web:'

function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(KEY + key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(KEY + key, JSON.stringify(value))
  } catch {
    // 隐私模式下 localStorage 可能不可写，忽略即可
  }
}

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return '操作失败'
}

function shiftIso(iso: string | null, days: number): string | null {
  if (!iso) return null
  const d = new Date(iso)
  d.setDate(d.getDate() + days)
  return d.toISOString()
}

// ?demo=1 时使用本地样例数据预览界面，不需要连接服务器。
function demoData() {
  const at = (offset: number, hour: number, minute = 0) => isoAt(shiftDay(todayKey(), offset), hour, minute)
  const raw = (id: number, title: string, extra: Partial<RawTask> = {}): RawTask => ({
    id,
    title,
    description: '',
    done: false,
    priority: null,
    percent_done: null,
    start_date: null,
    end_date: null,
    due_date: null,
    project_id: 1,
    labels: [],
    ...extra,
  })
  const tasks: RawTask[] = [
    raw(1, '重构 API 客户端错误处理', { priority: 3, percent_done: 0.6, start_date: at(-2, 9), end_date: at(3, 18), project_id: 1, labels: [{ id: 1, title: '工作' }], description: '统一请求封装的错误类型与重试逻辑。' }),
    raw(2, '回复客户报价邮件', { start_date: at(-1, 10), end_date: at(0, 12), project_id: 1, labels: [{ id: 2, title: '紧急' }, { id: 5, title: '等待' }] }),
    raw(3, '确认设计原型', { priority: 3, percent_done: 0.5, start_date: at(0, 9), end_date: at(0, 17), due_date: at(0, 18), project_id: 1, labels: [{ id: 1, title: '工作' }], description: '确认四视图的字段与交互密度，再进入开发。' }),
    raw(4, '晨间复盘', { priority: 1, percent_done: 1, done: true, start_date: at(0, 7, 30), end_date: at(0, 8), project_id: 2, repeat_after: 86400, repeat_mode: 0 }),
    raw(5, '15:00 周会准备材料', { priority: 2, percent_done: 0.2, start_date: at(0, 14), end_date: at(0, 15), project_id: 1, labels: [{ id: 1, title: '工作' }] }),
    raw(6, '买咖啡豆', { priority: 1, start_date: at(0, 18), project_id: 2, labels: [{ id: 3, title: '个人' }] }),
    raw(7, '整理浏览器书签', { project_id: 2 }),
    raw(8, '研究日历拖拽方案', { project_id: 3, labels: [{ id: 4, title: '学习' }] }),
    raw(9, '提交周报', { priority: 2, start_date: at(1, 9), end_date: at(1, 11), project_id: 1, repeat_after: 604800, repeat_mode: 0 }),
    raw(10, 'sprint 规划', { priority: 3, start_date: at(5, 10), end_date: at(5, 12), project_id: 1, reminders: [{ relative_to: 'due_date', relative_period: -3600 }] }),
    raw(11, '月度复盘', { priority: 2, start_date: at(3, 9), end_date: at(4, 17), project_id: 2, repeat_after: 0, repeat_mode: 1 }),
  ]
  return {
    tasks: tasks.map(fromRaw),
    projects: [
      { id: 1, title: '工作', hex_color: '#8b7cff', parentId: null },
      { id: 2, title: '个人', hex_color: '#22d3ee', parentId: null },
      { id: 3, title: '学习', hex_color: '#f472b6', parentId: 1 },
    ],
    labels: [
      { id: 1, title: '工作' },
      { id: 2, title: '紧急' },
      { id: 3, title: '个人' },
      { id: 4, title: '学习' },
      { id: 5, title: '等待' },
    ] as RawLabel[],
  }
}

export interface ToastItem {
  id: number
  text: string
  undo?: () => void | Promise<void>
}

interface AppStore {
  config: Config | null
  version: 'v2' | 'v1' | null
  connected: boolean
  loading: boolean
  error: string
  tasks: Task[]
  projects: Project[]
  labels: RawLabel[]
  nav: NavKey
  view: ViewKey
  search: string
  selectedId: number | null
  detailOpen: boolean
  theme: 'dark' | 'light'
  sort: { key: string; dir: 1 | -1 } | null
  filters: FilterState
  showDone: boolean
  todayIds: number[]
  statusMap: Record<string, number>
  /** taskId → 它在 Vikunja 看板里所在的列，用来把状态对回服务端。 */
  bucketOf: Record<number, TaskBucket>
  /** viewId → 该看板视图的列（含映射后的状态与列序）。 */
  bucketsByView: Record<number, BucketColumn[]>
  /** projectId → 该项目的看板视图（Vikunja 0.24+ 看板列挂在视图上）。 */
  kanbanViews: Record<number, { viewId: number; doneBucketId: number | null }>
  bucketSync: 'idle' | 'loading' | 'done'
  settingsOpen: boolean
  toast: ToastItem | null

  init: () => void
  connect: (config: Config) => Promise<void>
  refresh: () => Promise<void>
  openSettings: () => void
  closeSettings: () => void
  setNav: (nav: NavKey) => void
  setView: (view: ViewKey) => void
  setSearch: (value: string) => void
  selectTask: (id: number) => void
  closeDetail: () => void
  setTheme: (theme: 'dark' | 'light') => void
  setSort: (key: string) => void
  toggleFilter: (column: string, value: string) => void
  clearFilter: (column: string) => void
  clearFilters: () => void
  toggleShowDone: () => void
  showToast: (text: string, undo?: () => void | Promise<void>) => void
  hideToast: () => void
  quickAdd: (text: string) => Promise<void>
  patchTask: (id: number, patch: Record<string, unknown>) => Promise<void>
  saveDetail: (id: number, draft: TaskDraft) => Promise<void>
  deleteTask: (id: number) => Promise<void>
  toggleDone: (id: number) => Promise<void>
  toggleToday: (id: number) => Promise<void>
  setStatus: (id: number, status: number) => Promise<void>
  applyWaitLabel: (id: number, want: boolean) => Promise<void>
  syncBuckets: () => Promise<void>
  moveDates: (id: number, days: number) => Promise<void>
}

export const useAppStore = create<AppStore>((set, get) => ({
  config: null,
  version: null,
  connected: false,
  loading: false,
  error: '',
  tasks: [],
  projects: [],
  labels: [],
  nav: (() => {
    // ?nav= 深链：可直接打开「今天 / 待办 / 进行中」等清单。
    const param = new URLSearchParams(window.location.search).get('nav')
    return (param || '今天') as NavKey
  })(),
  view: (() => {
    // 支持 ?view= 深链，首屏就渲染正确的视图，避免切换时闪一下列表。
    const param = new URLSearchParams(window.location.search).get('view')
    const views: ViewKey[] = ['list', 'board', 'cal', 'gantt']
    return views.includes(param as ViewKey) ? (param as ViewKey) : read<ViewKey>('view', 'list')
  })(),
  search: '',
  selectedId: null,
  detailOpen: false,
  theme: read<'dark' | 'light'>('theme', 'dark'),
  sort: null,
  filters: {},
  showDone: read<boolean>('showDone', false),
  todayIds: read<number[]>('today', []),
  statusMap: read<Record<string, number>>('status', {}),
  bucketOf: {},
  bucketsByView: {},
  kanbanViews: {},
  bucketSync: 'idle',
  settingsOpen: false,
  toast: null,

  init() {
    const params = new URLSearchParams(window.location.search)
    if (params.get('demo') === '1') {
      const data = demoData()
      const viewParam = params.get('view')
      const views = ['list', 'board', 'cal', 'gantt']
      const detailId = Number(params.get('detail'))
      const themeParam = params.get('theme')
      set({
        ...data,
        connected: true,
        version: 'v2',
        settingsOpen: false,
        todayIds: [3, 5],
        statusMap: { 3: 1, 5: 1, 2: 2, 4: 3 },
        bucketOf: {},
        bucketsByView: {},
        kanbanViews: {},
        bucketSync: 'done',
        loading: false,
        ...(views.includes(viewParam || '') ? { view: viewParam as ViewKey } : {}),
        ...(data.tasks.some((t) => t.id === detailId) ? { selectedId: detailId, detailOpen: true } : {}),
        ...(themeParam === 'light' || themeParam === 'dark' ? { theme: themeParam } : {}),
        ...(params.get('settings') === '1' ? { settingsOpen: true } : {}),
      })
      return
    }
    const config = read<Config | null>('config', null)
    if (config?.baseUrl && config.token) {
      set({ config })
      void get().connect(config)
    } else {
      set({ settingsOpen: true })
    }
  },

  async connect(config) {
    const cleaned: Config = {
      baseUrl: normalizeBase(config.baseUrl),
      token: config.token.trim(),
      version: config.version,
    }
    set({ config: cleaned, loading: true, error: '', settingsOpen: false })
    try {
      const version = await detectVersion(cleaned)
      await api.test(cleaned, version)
      const data = await api.load(cleaned, version)
      write('config', cleaned)
      set({
        version,
        connected: true,
        tasks: data.tasks,
        projects: data.projects,
        labels: data.labels,
        settingsOpen: false,
      })
      void get().syncBuckets()
      get().showToast(`已连接 ${cleaned.baseUrl}（${version.toUpperCase()}）`)
    } catch (error) {
      set({ error: messageOf(error), connected: false, settingsOpen: true })
    } finally {
      set({ loading: false })
    }
  },

  async refresh() {
    const { config, version } = get()
    if (!config || !version) return
    try {
      const data = await api.load(config, version)
      set({ tasks: data.tasks, projects: data.projects, labels: data.labels })
      void get().syncBuckets()
    } catch (error) {
      get().showToast(`刷新失败：${messageOf(error)}`)
    }
  },

  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: get().connected ? false : true }),

  setNav(nav) {
    set({ nav, selectedId: null, detailOpen: false })
  },
  setView(view) {
    write('view', view)
    set({ view })
    // 切到看板时重读一次看板列：在 Vikunja 里新建 / 改名列之后，不用整页刷新也能生效。
    if (view === 'board' && get().config && get().bucketSync !== 'loading') void get().syncBuckets()
  },
  setSearch: (search) => set({ search }),
  selectTask: (id) => set({ selectedId: id, detailOpen: true }),
  closeDetail: () => set({ detailOpen: false }),
  setTheme(theme) {
    write('theme', theme)
    set({ theme })
  },
  setSort(key) {
    const current = get().sort
    set({ sort: current?.key === key ? { key, dir: current.dir === 1 ? -1 : 1 } : { key, dir: 1 } })
  },
  toggleFilter(column, value) {
    const filters = { ...get().filters }
    const current = filters[column] || []
    filters[column] = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
    if (!filters[column].length) delete filters[column]
    set({ filters })
  },
  clearFilter(column) {
    const filters = { ...get().filters }
    delete filters[column]
    set({ filters })
  },
  clearFilters: () => set({ filters: {} }),
  toggleShowDone() {
    const showDone = !get().showDone
    const filters = { ...get().filters }
    // 隐藏已完成时顺手清掉「已完成」筛选条件，避免留下看不到结果的空条件。
    if (!showDone && filters.state?.length) {
      filters.state = filters.state.filter((value) => value !== '已完成')
      if (!filters.state.length) delete filters.state
    }
    write('showDone', showDone)
    set({ showDone, filters })
  },

  showToast(text, undo) {
    set({ toast: { id: Date.now(), text, undo } })
  },
  hideToast: () => set({ toast: null }),

  async quickAdd(text) {
    const parsed = parseQuickAdd(text)
    if (!parsed.title) {
      get().showToast('请先输入任务标题')
      return
    }
    const state = get()
    let projectId = state.projects.find((p) => p.title === parsed.project)?.id ?? null
    if (projectId == null) projectId = state.projects[0]?.id ?? null
    if (projectId == null) {
      get().showToast('还没有可用项目，请先连接服务器')
      return
    }
    if (!state.config || !state.version) {
      const nextId = Math.max(0, ...state.tasks.map((t) => t.id)) + 1
      const payload = createPayload(parsed, projectId)
      const raw = { id: nextId, title: '', ...payload } as RawTask
      set({ tasks: [fromRaw(raw), ...state.tasks] })
      get().showToast(`已添加「${parsed.title}」（预览模式）`)
      return
    }
    try {
      await api.createTask(state.config, state.version, projectId, createPayload(parsed, projectId))
      await get().refresh()
      get().showToast(`已添加「${parsed.title}」`)
    } catch (error) {
      get().showToast(`添加失败：${messageOf(error)}`)
    }
  },

  async patchTask(id, patch) {
    const state = get()
    const task = state.tasks.find((t) => t.id === id)
    if (!task) return
    const next = fromRaw({ ...task.raw, ...patch })
    set({ tasks: state.tasks.map((t) => (t.id === id ? next : t)) })
    if (!state.config || !state.version) return
    try {
      const updated = await api.updateTask(state.config, state.version, id, patch, task.raw)
      if (updated) {
        set({ tasks: get().tasks.map((t) => (t.id === id ? fromRaw(updated) : t)) })
      }
    } catch (error) {
      await get().refresh()
      get().showToast(`保存失败：${messageOf(error)}`)
    }
  },

  async saveDetail(id, draft) {
    const state = get()
    const task = state.tasks.find((t) => t.id === id)
    if (!task) return
    const patch = draftToPatch(draft)
    const names = parseTagNames(draft.tags)
    const next = fromRaw({ ...task.raw, ...patch })
    next.labelNames = names
    set({ tasks: state.tasks.map((t) => (t.id === id ? next : t)) })

    if (!state.config || !state.version) {
      get().showToast(`已保存「${draft.title}」（预览模式）`)
      return
    }

    try {
      const updated = await api.updateTask(state.config, state.version, id, patch, task.raw)
      // 标签在 API 里是独立资源，任务主体保存成功后再同步
      const labels = [...state.labels]
      const ids: number[] = []
      for (const name of names) {
        let found = labels.find((l) => l.title.toLowerCase() === name.toLowerCase())
        if (!found) {
          found = await api.createLabel(state.config, state.version, name)
          labels.push(found)
        }
        ids.push(found.id)
      }
      await api.setLabels(state.config, state.version, id, ids)
      set({ labels })
      if (updated) set({ tasks: get().tasks.map((t) => (t.id === id ? fromRaw(updated) : t)) })
      get().showToast(`已保存「${draft.title}」的修改`)
    } catch (error) {
      await get().refresh()
      get().showToast(`保存失败：${messageOf(error)}`)
    }
  },

  async deleteTask(id) {
    const state = get()
    const task = state.tasks.find((t) => t.id === id)
    if (!task) return
    const index = state.tasks.indexOf(task)
    set({
      tasks: state.tasks.filter((t) => t.id !== id),
      selectedId: state.selectedId === id ? null : state.selectedId,
      detailOpen: state.selectedId === id ? false : state.detailOpen,
    })
    if (!state.config || !state.version) {
      get().showToast(`已删除「${task.title}」（预览模式）`, () => {
        const tasks = [...get().tasks]
        tasks.splice(Math.min(index, tasks.length), 0, task)
        set({ tasks })
      })
      return
    }
    try {
      await api.deleteTask(state.config, state.version, id)
      get().showToast(`已删除「${task.title}」`, async () => {
        const s = get()
        if (!s.config || !s.version) return
        try {
          const raw = task.raw
          const payload: Record<string, unknown> = {
            title: raw.title,
            description: raw.description || '',
            done: raw.done,
            priority: raw.priority,
            percent_done: raw.percent_done,
            start_date: raw.start_date,
            end_date: raw.end_date,
            due_date: raw.due_date,
            project_id: raw.project_id,
            repeat_after: raw.repeat_after,
            repeat_mode: raw.repeat_mode,
            reminders: raw.reminders || [],
          }
          const projectId = raw.project_id ?? s.projects[0]?.id
          if (!projectId) return
          const created = await api.createTask(s.config, s.version, projectId, payload)
          const ids = s.labels.filter((l) => task.labelNames.includes(l.title)).map((l) => l.id)
          if (ids.length) await api.setLabels(s.config, s.version, created.id, ids)
          await s.refresh()
          s.showToast('已恢复任务')
        } catch (error) {
          s.showToast(`恢复失败：${messageOf(error)}`)
          await s.refresh()
        }
      })
    } catch (error) {
      const tasks = [...get().tasks]
      tasks.splice(Math.min(index, tasks.length), 0, task)
      set({ tasks })
      get().showToast(`删除失败：${messageOf(error)}`)
    }
  },

  async toggleDone(id) {
    const task = get().tasks.find((t) => t.id === id)
    if (!task) return
    const done = !task.done
    const patch: Record<string, unknown> = { done, percent_done: done ? 1 : 0 }
    // 勾选完成时，用当前时刻作为实际结束时间。
    if (done) patch.end_date = new Date().toISOString()
    await get().patchTask(id, patch)
    get().showToast(done ? `已完成「${task.title}」` : `已恢复「${task.title}」`)
  },

  async toggleToday(id) {
    const task = get().tasks.find((t) => t.id === id)
    if (!task) return
    const was = get().todayIds.includes(id)
    const todayIds = new Set(get().todayIds)
    const patch: Record<string, unknown> = {}
    const now = todayKey()
    if (!was) {
      todayIds.add(id)
      // 「今天」只收待办 / 进行中，等待中的任务加入时顺带拉回待办，避免点了却看不见。
      if ((get().statusMap[id] ?? 0) >= 2 || (get().bucketOf[id]?.status ?? 0) >= 2) void get().setStatus(id, 0)
      const deadline = task.end || task.due
      if (!deadline || dayKey(deadline) > now) {
        patch.end_date = isoAt(now, 18, 0)
        patch.due_date = patch.end_date
      }
    } else {
      todayIds.delete(id)
      if (task.end && dayKey(task.end) === now) patch.end_date = null
      if (task.due && dayKey(task.due) === now) patch.due_date = null
    }
    write('today', [...todayIds])
    set({ todayIds: [...todayIds] })
    if (Object.keys(patch).length) await get().patchTask(id, patch)
    get().showToast(was ? '已移出今日' : '已添加到今日')
  },

  async setStatus(id, status) {
    const task = get().tasks.find((t) => t.id === id)
    if (!task) return
    // 本地先写，界面立即响应；随后再写服务端看板列。
    const statusMap = { ...get().statusMap, [id]: status }
    write('status', statusMap)
    set({ statusMap })

    const { config, version, bucketOf, bucketsByView } = get()
    const info = bucketOf[id]
    // 「等待」优先用标签表达：项目看板没建 Waiting 列时不再要求补列，打标签即可。
    const useLabel = status === 2 && !(info && (bucketsByView[info.viewId] || []).some((c) => c.status === 2))
    if (useLabel) {
      await get().applyWaitLabel(id, true)
    } else if (status !== 2 && hasWaitLabel(task)) {
      await get().applyWaitLabel(id, false)
    }

    if (info && config && version && !useLabel) {
      const columns = bucketsByView[info.viewId] || []
      const target = columns.find((c) => c.status === status)
      if (!target) {
        get().showToast(`该项目的看板没有「${STATUS_NAMES[status]}」列，已只在本地区分`)
      } else if (target.id !== info.bucketId) {
        try {
          await api.moveToBucket(config, version, info.projectId, info.viewId, target.id, id)
          set({ bucketOf: { ...get().bucketOf, [id]: { ...info, bucketId: target.id, status } } })
        } catch (error) {
          get().showToast(`看板列同步失败：${messageOf(error)}`)
        }
      }
    }

    const patch: Record<string, unknown> = {}
    if (status === 3 && !task.done) {
      patch.done = true
      patch.percent_done = 1
      patch.end_date = new Date().toISOString()
    } else if (status !== 3 && task.done) {
      patch.done = false
      patch.percent_done = 0
    }
    if (Object.keys(patch).length) await get().patchTask(id, patch)
  },

  /**
   * 用「等待」标签表达等待状态。标签是任务级、跨项目通用的，
   * 所以不必给每个项目的看板都新建一根 Waiting 列。
   */
  async applyWaitLabel(id, want) {
    const task = get().tasks.find((t) => t.id === id)
    if (!task) return
    if (hasWaitLabel(task) === want) return
    const names = want
      ? [...task.labelNames.filter((n) => !WAIT_LABELS.includes(String(n).trim().toLowerCase())), WAIT_LABEL]
      : task.labelNames.filter((n) => !WAIT_LABELS.includes(String(n).trim().toLowerCase()))
    // 本地先改，卡片立刻落到「等待」列。
    set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, labelNames: names } : t)) })

    const { config, version } = get()
    if (!config || !version) return
    try {
      const labels = [...get().labels]
      const ids: number[] = []
      for (const name of names) {
        const key = name.toLowerCase()
        let found = labels.find((l) => l.title.toLowerCase() === key)
        if (!found) {
          found = await api.createLabel(config, version, name)
          labels.push(found)
        }
        ids.push(found.id)
      }
      await api.setLabels(config, version, id, ids)
      set({ labels })
    } catch (error) {
      get().showToast(`等待标签同步失败：${messageOf(error)}`)
      await get().refresh()
    }
  },

  /**
   * 拉取每个项目的看板视图与列内任务，建立 taskId → 列的映射。
   * 一个项目最多算一次视图请求 + 一次看板请求；项目很多时按批并发，避免打爆实例。
   */
  async syncBuckets() {
    const { config, version, projects } = get()
    if (!config || !version || !projects.length) {
      set({ bucketSync: 'done' })
      return
    }
    set({ bucketSync: 'loading' })

    const kanbanViews: Record<number, { viewId: number; doneBucketId: number | null }> = {}
    const chunk = 4
    for (let i = 0; i < projects.length; i += chunk) {
      const slice = projects.slice(i, i + chunk)
      const found = await Promise.all(
        slice.map(async (p) => {
          try {
            const views = await api.listViews(config, version, p.id)
            const kanban = views.find((v) => String(v.view_kind || '').toLowerCase() === 'kanban')
            return kanban ? { projectId: p.id, view: kanban } : null
          } catch {
            return null
          }
        }),
      )
      found.forEach((item) => {
        if (item) {
          kanbanViews[item.projectId] = {
            viewId: Number(item.view.id),
            doneBucketId: item.view.done_bucket_id != null ? Number(item.view.done_bucket_id) : null,
          }
        }
      })
    }

    const entries = Object.entries(kanbanViews)
    if (!entries.length) {
      set({ bucketOf: {}, bucketsByView: {}, kanbanViews, bucketSync: 'done' })
      return
    }

    const bucketOf: Record<number, TaskBucket> = {}
    const bucketsByView: Record<number, BucketColumn[]> = {}
    for (let i = 0; i < entries.length; i += chunk) {
      const slice = entries.slice(i, i + chunk)
      const boards = await Promise.all(
        slice.map(async ([projectId, meta]) => {
          try {
            const buckets = await api.listViewBuckets(config, version, Number(projectId), meta.viewId)
            return { projectId: Number(projectId), meta, buckets }
          } catch {
            return null
          }
        }),
      )
      boards.forEach((board) => {
        if (!board) return
        const ordered = [...board.buckets].sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0))
        const columns: BucketColumn[] = ordered.map((b, index) => ({
          id: Number(b.id),
          title: b.title,
          status: bucketToStatus(b.title, index, board.meta.doneBucketId != null && Number(b.id) === board.meta.doneBucketId),
          position: Number(b.position ?? index),
        }))
        bucketsByView[board.meta.viewId] = columns
        ordered.forEach((b) => {
          const column = columns.find((c) => c.id === Number(b.id))
          if (!column) return
          ;(b.tasks || []).forEach((t) => {
            bucketOf[Number(t.id)] = {
              bucketId: column.id,
              viewId: board.meta.viewId,
              projectId: board.projectId,
              status: column.status,
            }
          })
        })
      })
    }

    set({ bucketOf, bucketsByView, kanbanViews, bucketSync: 'done' })
  },

  async moveDates(id, days) {
    const task = get().tasks.find((t) => t.id === id)
    if (!task) return
    await get().patchTask(id, {
      start_date: shiftIso(task.start, days),
      end_date: shiftIso(task.end, days),
      due_date: shiftIso(task.due, days),
    })
    get().showToast(`排期已调整 ${days > 0 ? '+' : ''}${days} 天`)
  },
}))

/** 左侧导航 + 搜索框共同决定的任务集合。ignoreSmart 用于日历等时间视图：不受「今天/明天」等智能列表截断，但保留项目/标签与搜索筛选。 */
export function visibleTasks(ignoreSmart = false, keepDone = false): Task[] {
  const state = useAppStore.getState()
  const nav = ignoreSmart && ['今天', '明天', '未来 7 天', '已完成', '待办', '进行中', '等待'].includes(state.nav as string)
    ? '全部任务'
    : state.nav
  const { tasks, search, todayIds, statusMap, bucketOf } = state
  const now = todayKey()
  let list = tasks
  if (nav === '全部任务') list = tasks
  else if (nav === '已完成') list = tasks.filter((t) => t.done)
  else if (nav === '今天') {
    // 只收「日期覆盖今天 + 待办/进行中」，无日期和已逾期的任务不再混进来。
    list = tasks.filter((t) => isTodayTask(t, statusMap, todayIds, bucketOf))
  } else if (nav === '待办' || nav === '进行中' || nav === '等待') {
    const index = STATUS_NAMES.indexOf(nav)
    list = tasks.filter((t) => taskStatus(t, statusMap, bucketOf) === index)
  } else if (nav === '明天') {
    const tomorrow = shiftDay(now, 1)
    list = tasks.filter((t) => dayKey(t.start) === tomorrow || dayKey(t.end) === tomorrow || dayKey(t.due) === tomorrow)
  } else if (nav === '未来 7 天') {
    const end = shiftDay(now, 7)
    list = tasks.filter((t) => {
      const d = dayKey(t.start) || dayKey(t.due) || dayKey(t.end)
      return !!d && d >= now && d <= end
    })
  } else if (nav.startsWith('project:')) {
    const id = Number(nav.slice(8))
    const projects = useAppStore.getState().projects
    const ids = new Set<number>([id])
    let changed = true
    while (changed) {
      changed = false
      projects.forEach((p) => {
        if (p.parentId != null && ids.has(p.parentId) && !ids.has(p.id)) {
          ids.add(p.id)
          changed = true
        }
      })
    }
    list = tasks.filter((t) => t.projectId != null && ids.has(t.projectId))
  } else if (nav.startsWith('label:')) {
    const name = nav.slice(6)
    list = tasks.filter((t) => t.labelNames.includes(name))
  } else {
    list = tasks.filter((t) => {
      const project = useAppStore.getState().projects.find((p) => p.id === t.projectId)
      return project?.title === nav || t.labelNames.includes(nav.replace(/^#/, ''))
    })
  }
  const q = search.trim().toLowerCase()
  if (q) {
    list = list.filter((t) =>
      [t.title, t.desc, ...t.labelNames].some((value) => value.toLowerCase().includes(q)),
    )
  }
  // 默认隐藏已完成任务；「已完成」导航和显式开启后例外。看板要保留已完成，否则「完成」列永远为空。
  if (!state.showDone && nav !== '已完成' && !keepDone) list = list.filter((t) => !t.done)
  return list
}

/** 四个视图共用的筛选：在导航与搜索基础上，再按全局筛选栏的多选条件过滤。 */
export function filteredTasks(ignoreSmart = false, keepDone = false): Task[] {
  const { filters } = useAppStore.getState()
  return visibleTasks(ignoreSmart, keepDone).filter((t) =>
    Object.entries(filters).every(([column, values]) => {
      if (!values.length) return true
      const v = columnValue(t, column)
      return v != null && values.includes(v)
    }),
  )
}

export { STATUS_NAMES, taskStatus }
