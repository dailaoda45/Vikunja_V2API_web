import { useEffect } from 'react'
import BoardView from './components/BoardView'
import CalendarView from './components/CalendarView'
import DetailPanel from './components/DetailPanel'
import FilterBar from './components/FilterBar'
import GanttView from './components/GanttView'
import SettingsModal from './components/SettingsModal'
import Sidebar from './components/Sidebar'
import TaskList from './components/TaskList'
import Toast from './components/Toast'
import Topbar from './components/Topbar'
import { useAppStore, visibleTasks } from './store/useAppStore'
import { todayKey, weekday } from './utils/date'
import { timeState } from './utils/task'

const SUB: Record<string, string> = {
  list: '无分组 · 状态作为一列，点击表头排序，点 ▾ 筛选 · 点击任务行打开详情',
  board: '四列状态 · 拖拽卡片换列 · 点击卡片打开详情',
  cal: '月历网格 · 今日高亮 · 事件条 · 点击任务打开详情',
  gantt: '日 / 周缩放 · 今日线 · 拖动条形调整排期',
}

export default function App() {
  const init = useAppStore((s) => s.init)
  const theme = useAppStore((s) => s.theme)
  const view = useAppStore((s) => s.view)
  const nav = useAppStore((s) => s.nav)
  const projects = useAppStore((s) => s.projects)
  const selectedId = useAppStore((s) => s.selectedId)
  const detailOpen = useAppStore((s) => s.detailOpen)
  const loading = useAppStore((s) => s.loading)

  useAppStore((s) => s.tasks)
  useAppStore((s) => s.todayIds)
  useAppStore((s) => s.search)
  const items = visibleTasks()
  const overdue = items.filter((t) => timeState(t) === '逾期').length
  const timed = items.filter((t) => t.start || t.end || t.due).length

  useEffect(() => { init() }, [init])
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme) }, [theme])

  const showDetail = detailOpen && !!selectedId
  const today = todayKey()
  const badge = `${today} / 周${['日', '一', '二', '三', '四', '五', '六'][weekday(today)]}`
  const navTitle = nav.startsWith('project:')
    ? projects.find((p) => p.id === Number(nav.slice(8)))?.title || '项目'
    : nav.startsWith('label:')
      ? `#${nav.slice(6)}`
      : nav

  return (
    <>
      <div className={`app${showDetail ? ' has-detail' : ' no-detail'}`}>
        <Sidebar />
        <main className="main">
          <Topbar />
          <div className="content">
            <div className="title-row">
              <h2>{navTitle}</h2>
              <span className="badge">{loading ? '同步中…' : badge}</span>
            </div>
            <div className="sub">
              {SUB[view]} · {items.length} 项任务 · {overdue} 项逾期 · {timed} 项带时间
            </div>
            <FilterBar />

            {view === 'list' && <TaskList />}
            {view === 'board' && <BoardView />}
            {view === 'cal' && <CalendarView />}
            {view === 'gantt' && <GanttView />}
          </div>
        </main>
        {showDetail && <DetailPanel />}
      </div>
      <SettingsModal />
      <Toast />
    </>
  )
}
