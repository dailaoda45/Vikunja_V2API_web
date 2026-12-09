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
import { isOverdue, taskStatus } from './utils/task'

const SUB: Record<string, string> = {
  list: '无分组 · 时间作为一列，点击表头排序，点 ▾ 筛选 · 点击任务行打开详情',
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
  // 看板会显示「完成」列，统计口径跟着放宽，避免数字和列里的卡片对不上。
  const items = view === 'board' ? visibleTasks(false, true) : visibleTasks()
  const statusMap = useAppStore((s) => s.statusMap)
  const bucketOf = useAppStore((s) => s.bucketOf)
  const overdue = items.filter((t) => isOverdue(t)).length
  const doing = items.filter((t) => taskStatus(t, statusMap, bucketOf) === 1).length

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
  const navProject = nav.startsWith('project:')
    ? projects.find((p) => p.id === Number(nav.slice(8)))
    : null

  return (
    <>
      <div className={`app${showDetail ? ' has-detail' : ' no-detail'}`}>
        <Sidebar />
        <main className="main">
          <Topbar />
          <div className="content">
            <div className="title-row">
              <h2>
                {navProject && <i className="title-dot" style={{ background: navProject.hex_color || 'var(--accent)' }} />}
                {navTitle}
              </h2>
              <span className="badge">{loading ? '同步中…' : badge}</span>
              <span className="grow" />
              <div className="stats">
                <span className="stat"><b>{items.length}</b>项任务</span>
                <span className={`stat${overdue ? ' warn' : ''}`}><b>{overdue}</b>逾期</span>
                <span className="stat"><b>{doing}</b>进行中</span>
              </div>
            </div>
            <div className="sub">{SUB[view]}</div>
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
