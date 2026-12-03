import { useState } from 'react'
import { useAppStore, filteredTasks, visibleTasks } from '../store/useAppStore'
import { FILTER_LABELS, STATE_ORDER, columnValue } from '../utils/task'
import type { Task } from '../types'
import FilterPop from './FilterPop'

const GROUPS = [
  { key: 'state', label: '状态' },
  { key: 'prio', label: '优先级' },
  { key: 'progress', label: '进度' },
  { key: 'project', label: '项目' },
] as const

function optionsFor(key: string, tasks: Task[], projects: { id: number }[]): string[] {
  if (key === 'project') return projects.map((p) => String(p.id))
  const set = new Set<string>()
  tasks.forEach((t) => {
    const v = columnValue(t, key)
    if (v) set.add(v)
  })
  if (key === 'state') return STATE_ORDER.filter((s) => set.has(s))
  if (key === 'prio') return ['未设置', '低', '中', '高'].filter((s) => set.has(s))
  if (key === 'progress') return ['未设置', '1-24%', '25-74%', '75-100%'].filter((s) => set.has(s))
  return [...set].sort((a, b) => a.localeCompare(b, 'zh'))
}

export default function FilterBar() {
  const tasks = useAppStore((s) => s.tasks)
  const projects = useAppStore((s) => s.projects)
  const nav = useAppStore((s) => s.nav)
  const search = useAppStore((s) => s.search)
  const view = useAppStore((s) => s.view)
  const filters = useAppStore((s) => s.filters)
  const toggleFilter = useAppStore((s) => s.toggleFilter)
  const clearFilter = useAppStore((s) => s.clearFilter)
  const clearFilters = useAppStore((s) => s.clearFilters)

  const [open, setOpen] = useState<{ key: string; anchor: DOMRect } | null>(null)
  const ignoreSmart = view === 'cal' || view === 'gantt'
  const base = visibleTasks(ignoreSmart)
  const result = filteredTasks(ignoreSmart)
  const labels: Record<string, string> = Object.fromEntries(projects.map((p) => [String(p.id), p.title]))

  const active = Object.entries(filters).filter(([, values]) => values.length)
  const activeCount = active.reduce((sum, [, values]) => sum + values.length, 0)

  // 订阅 nav / search / tasks 后重新计算选项与计数。
  void nav
  void search
  void tasks

  const labelOf = (column: string, value: string) => (column === 'project' ? labels[value] || value : value)

  return (
    <div className="filterbar">
      <div className="fb-main">
        <span className="fb-label">筛选</span>
        <div className="fb-groups">
          {GROUPS.map(({ key, label }) => {
            const count = filters[key]?.length || 0
            return (
              <button
                key={key}
                className={`fb-chip${count ? ' on' : ''}`}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect()
                  setOpen(open?.key === key ? null : { key, anchor: rect })
                }}
              >
                {label}
                {count > 0 && <b>{count}</b>}
                <i>▾</i>
              </button>
            )
          })}
        </div>
        <span className="fb-grow" />
        <span className="fb-count">{activeCount ? `${result.length} / ${base.length} 项` : `${base.length} 项`}</span>
        {activeCount > 0 && <button className="fb-clear" onClick={clearFilters}>清除全部</button>}
      </div>

      {activeCount > 0 && (
        <div className="fb-active">
          {active.flatMap(([column, values]) => values.map((value) => (
            <button key={`${column}-${value}`} className="fb-tag" title="点击移除该条件" onClick={() => toggleFilter(column, value)}>
              <span>{FILTER_LABELS[column] || column}</span>
              {labelOf(column, value)}
              <i>×</i>
            </button>
          )))}
        </div>
      )}

      {open && (
        <FilterPop
          column={open.key}
          options={optionsFor(open.key, base, projects)}
          selected={filters[open.key] || []}
          labels={labels}
          anchor={open.anchor}
          onToggle={(value) => toggleFilter(open.key, value)}
          onClear={() => clearFilter(open.key)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}
