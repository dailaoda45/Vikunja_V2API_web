import { useEffect, useState } from 'react'
import { useAppStore, visibleTasks } from '../store/useAppStore'
import type { Task } from '../types'
import { FILTER_LABELS, STATE_ORDER, WAIT_LABELS, columnValue, filterOptions, isOverdue, timeState } from '../utils/task'
import { dayKey, fmtShort, todayKey } from '../utils/date'
import { PriorityIcon, ProgressBar, StateBadge } from './Bits'
import Icon from './Icon'
import DatePicker from './DatePicker'
import FilterPop from './FilterPop'

const SMART = ['今天', '明天', '未来 7 天', '全部任务', '已完成', '待办', '进行中', '等待']
const FIELD_API = { start: 'start_date', end: 'end_date', due: 'due_date' } as const

export default function TaskList() {
  const tasks = useAppStore((s) => s.tasks)
  const projects = useAppStore((s) => s.projects)
  const nav = useAppStore((s) => s.nav)
  const filters = useAppStore((s) => s.filters)
  const sort = useAppStore((s) => s.sort)
  const selectedId = useAppStore((s) => s.selectedId)
  const todayIds = useAppStore((s) => s.todayIds)
  const setSort = useAppStore((s) => s.setSort)
  const toggleFilter = useAppStore((s) => s.toggleFilter)
  const clearFilter = useAppStore((s) => s.clearFilter)
  const clearFilters = useAppStore((s) => s.clearFilters)
  const selectTask = useAppStore((s) => s.selectTask)
  const patchTask = useAppStore((s) => s.patchTask)
  const toggleDone = useAppStore((s) => s.toggleDone)

  const [picker, setPicker] = useState<{ id: number; field: keyof typeof FIELD_API; anchor: DOMRect } | null>(null)
  const [filter, setFilter] = useState<{ column: string; anchor: DOMRect } | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  // 订阅 search 后重新计算可见任务
  const search = useAppStore((s) => s.search)
  const all = visibleTasks()
  const smart = SMART.includes(nav)

  let list = all.filter((t) => Object.entries(filters).every(([column, values]) => {
    if (!values.length) return true
    const v = columnValue(t, column)
    return v != null && values.includes(v)
  }))

  if (sort) {
    list = [...list].sort((a, b) => {
      let av: string | number | null
      let bv: string | number | null
      if (sort.key === 'state') {
        av = STATE_ORDER.indexOf(timeState(a))
        bv = STATE_ORDER.indexOf(timeState(b))
      } else if (sort.key === 'project') {
        const pa = projects.find((p) => p.id === a.projectId)
        const pb = projects.find((p) => p.id === b.projectId)
        av = pa?.title || ''
        bv = pb?.title || ''
      } else if (sort.key === 'progress') {
        av = a.progress ?? -1
        bv = b.progress ?? -1
      } else {
        av = (a as unknown as Record<string, string | null>)[sort.key] ?? null
        bv = (b as unknown as Record<string, string | null>)[sort.key] ?? null
      }
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      if (typeof av === 'string' || typeof bv === 'string') return String(av).localeCompare(String(bv), 'zh') * sort.dir
      return (av - bv) * sort.dir
    })
  }

  function headCell(key: string, label: string, extra = '') {
    const active = filters[key]?.length
    return (
      <span
        className={`hcell${extra}`}
        onClick={() => setSort(key)}
        title="点击排序"
      >
        {label}{sort?.key === key && <span className="arr">{sort.dir > 0 ? '▲' : '▼'}</span>}
        {!active && <b className="fbtn" onClick={(e) => {
          e.stopPropagation()
          setFilter({ column: key, anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() })
        }}>▾</b>}
        {!!active && <b className="fbtn on" onClick={(e) => {
          e.stopPropagation()
          setFilter({ column: key, anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() })
        }}>▾<span className="fdot">●</span></b>}
      </span>
    )
  }

  function cyclePrio(task: Task, e: React.MouseEvent) {
    e.stopPropagation()
    const p = task.prio
    void patchTask(task.id, { priority: p == null || p >= 3 ? 0 : p + 1 })
  }

  function cycleProgress(task: Task, e: React.MouseEvent) {
    e.stopPropagation()
    const p = task.progress
    void patchTask(task.id, { percent_done: p == null || p >= 100 ? null : (p + 25) / 100 })
  }

  function openPicker(e: React.MouseEvent, task: Task, field: keyof typeof FIELD_API) {
    e.stopPropagation()
    setPicker({ id: task.id, field, anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() })
  }

  const projectOf = (id: number | null) => projects.find((p) => p.id === id)
  const projectLabels: Record<string, string> = {
    无项目: '无项目',
    ...Object.fromEntries(projects.map((p) => [String(p.id), p.title])),
  }
  const activeFilters = Object.values(filters).filter((v) => v.length).length
  const today = todayKey()

  useEffect(() => { setPage(1) }, [nav, search, filters, sort, pageSize])

  const totalPages = Math.max(1, Math.ceil(list.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageItems = list.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  return (
    <section className={`task-list${smart ? '' : ' project-mode'}`}>
      <div className="list-info">
        共 <b>{list.length}</b> 项{tasks.length !== all.length && ` · 全部 ${tasks.length} 项`}
        {!!activeFilters && <> · 已启用 <b>{activeFilters}</b> 个筛选 <button onClick={clearFilters}>清除筛选</button></>}
      </div>

      <div className="t-head">
        <span />
        {headCell('state', '时间')}
        {headCell('prio', '优先')}
        {headCell('title', '任务')}
        {headCell('progress', '进度')}
        {headCell('start', '开始')}
        {headCell('end', '截止')}
        {smart ? headCell('project', '所属项目', ' h-proj') : <span />}
        <span />
      </div>

      {!pageItems.length && (
        <div className="empty-state">
          <span className="es-ico"><Icon name="spark" /></span>
          <b>{activeFilters ? '没有满足筛选的任务' : '这个清单还是空的'}</b>
          <span>
            {activeFilters
              ? '放宽或清除筛选后再看看。'
              : nav === '今天'
                ? '「今天」只收日期覆盖今天、且处于待办或进行中的任务。去「待办」里挑几件排进来。'
                : '新建任务，或从其他清单击进来。'}
          </span>
        </div>
      )}

      {pageItems.map((t) => {
        // 「截止」列优先显示真正的截止时间（逾期依据），没有截止才退回结束时间。
        const shown = t.due || t.end
        const field = t.due ? 'due' : 'end'
        const over = isOverdue(t)
        const shownTip = [t.end && `结束 ${fmtShort(t.end)}`, t.due && `截止 ${fmtShort(t.due)}`]
          .filter(Boolean)
          .join(' · ')
        return (
          <div
            key={t.id}
            className={`tr${selectedId === t.id ? ' on' : ''}${t.done ? ' done' : ''}`}
            onClick={() => selectTask(t.id)}
          >
            <span
              className={`ck${t.done ? ' checked' : ''}`}
              onClick={(e) => { e.stopPropagation(); void toggleDone(t.id) }}
              title={t.done ? '标记为未完成' : '标记完成'}
            >✓</span>
            <StateBadge state={timeState(t)} />
            <span onClick={smart ? undefined : (e) => cyclePrio(t, e)}>
              <PriorityIcon
                value={t.prio}
                editable={!smart}
                title={smart ? '在详情中修改' : '点击切换优先级'}
              />
            </span>
            <span className="t-title">
              {todayIds.includes(t.id) && <em className="today-chip">今</em>}
              {t.title}
              {t.labelNames.length > 0 && (
                <small>
                  {t.labelNames.map((n) => (
                    <span key={n} className={WAIT_LABELS.includes(n.toLowerCase()) ? 'tag-wait' : undefined}>
                      #{n}{' '}
                    </span>
                  ))}
                </small>
              )}
            </span>
            <span onClick={smart ? undefined : (e) => cycleProgress(t, e)}>
              <ProgressBar value={t.progress} editable={!smart} title={smart ? '在详情中修改' : '点击切换进度'} />
            </span>
            <span className={`tchip${t.start ? (dayKey(t.start) === today ? ' today' : '') : ' none'}${smart ? '' : ' edit'}`} onClick={(e) => openPicker(e, t, 'start')}>
              {t.start ? <><Icon name="calendar" />{fmtShort(t.start)}</> : '—'}
            </span>
            <span
              className={`tchip${over ? ' over' : shown ? (dayKey(shown) === today ? ' today' : ' soon') : ' none'}${smart ? '' : ' edit'}`}
              onClick={(e) => openPicker(e, t, field)}
              title={shownTip ? `${shownTip}${smart ? '' : ' · 点击修改'}` : undefined}
            >
              {shown ? <><Icon name="clock" />{fmtShort(shown)}</> : '—'}
            </span>
            <span className="proj-cell">
              {smart && (() => {
                const p = projectOf(t.projectId)
                return p ? <><i className="proj-dot" style={{ background: p.hex_color || 'var(--dim)' }} />{p.title}</> : '未分配'
              })()}
            </span>
            <span className="more">⋯</span>
          </div>
        )
      })}

      {list.length > 0 && (
        <div className="pager">
          <span>每页</span>
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} title="每页显示条数">
            {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} 条</option>)}
          </select>
          <button disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>上一页</button>
          <b>{currentPage} / {totalPages}</b>
          <button disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>下一页</button>
          <span className="pager-note">共 {list.length} 项</span>
        </div>
      )}

      {picker && (
        <DatePicker
          title={`${picker.field === 'start' ? '修改开始时间' : picker.field === 'end' ? '修改截止时间（结束）' : '修改截止时间'} · ${tasks.find((t) => t.id === picker.id)?.title || ''}`}
          value={picker.field === 'start' ? tasks.find((t) => t.id === picker.id)?.start || null : tasks.find((t) => t.id === picker.id)?.end || null}
          anchor={picker.anchor}
          onApply={(value) => {
            void patchTask(picker.id, { [FIELD_API[picker.field]]: value })
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}
      {filter && (
        <FilterPop
          column={filter.column}
          options={filterOptions(all, filter.column, projects)}
          selected={filters[filter.column] || []}
          anchor={filter.anchor}
          labels={filter.column === 'project' ? projectLabels : undefined}
          onToggle={(value) => toggleFilter(filter.column, value)}
          onClear={() => clearFilter(filter.column)}
          onClose={() => setFilter(null)}
        />
      )}
    </section>
  )
}
