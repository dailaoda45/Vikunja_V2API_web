import { useState } from 'react'
import Icon from './Icon'
import { useAppStore } from '../store/useAppStore'
import type { ViewKey } from '../types'
import { parseQuickAdd } from '../utils/quickAdd'

const VIEWS: { key: ViewKey; label: string; icon: string }[] = [
  { key: 'list', label: '列表', icon: 'list' },
  { key: 'board', label: '看板', icon: 'board' },
  { key: 'cal', label: '日历', icon: 'calendar' },
  { key: 'gantt', label: '甘特', icon: 'gantt' },
]

export default function Topbar() {
  const search = useAppStore((s) => s.search)
  const setSearch = useAppStore((s) => s.setSearch)
  const view = useAppStore((s) => s.view)
  const setView = useAppStore((s) => s.setView)
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)
  const selectedId = useAppStore((s) => s.selectedId)
  const detailOpen = useAppStore((s) => s.detailOpen)
  const closeDetail = useAppStore((s) => s.closeDetail)
  const selectTask = useAppStore((s) => s.selectTask)
  const openSettings = useAppStore((s) => s.openSettings)
  const quickAdd = useAppStore((s) => s.quickAdd)

  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const parsed = text.trim() ? parseQuickAdd(text) : null

  const submit = () => {
    if (!text.trim()) return
    void quickAdd(text)
    setText('')
  }

  return (
    <div className="topbar">
      <label className="search-wrap">
        <Icon name="search" />
        <input
          className="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索任务"
        />
      </label>

      <div className="quick-wrap">
        <input
          className="quick"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => { if (e.key === 'Enter') submit() }}
          placeholder="快速添加：今天 09:00 交报告 !高 #工作 +工作"
        />
        {focused && parsed && parsed.chips.length > 0 && (
          <div className="chips">
            {parsed.chips.map((chip, i) => (
              <span className="chip" key={`${chip.label}-${i}`}><b>{chip.label}</b>{chip.value}</span>
            ))}
          </div>
        )}
      </div>
      <button className="kbd" onClick={submit} disabled={!text.trim()}>回车新建</button>

      <span className="grow" />

      <div className="viewtabs">
        {VIEWS.map(({ key, label, icon }) => (
          <button key={key} className={view === key ? 'active' : ''} onClick={() => setView(key)}>
            <Icon name={icon} /> {label}
          </button>
        ))}
      </div>

      <button
        className="icon-btn"
        title="展开或收起详情"
        disabled={!selectedId}
        onClick={() => (detailOpen ? closeDetail() : selectedId && selectTask(selectedId))}
      >
        <Icon name="panel" />
      </button>
      <button
        className="theme-btn"
        title={theme === 'dark' ? '切换白天模式' : '切换黑夜模式'}
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      >
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        <span>{theme === 'dark' ? '白天' : '黑夜'}</span>
      </button>
      <button className="icon-btn" title="连接设置" onClick={openSettings}><Icon name="settings" /></button>
    </div>
  )
}
