import Icon from './Icon'
import { useAppStore, filteredTasks } from '../store/useAppStore'
import { dayKey, fmtShort, todayKey } from '../utils/date'
import { STATUS_NAMES } from '../utils/task'

export default function BoardView() {
  useAppStore((s) => s.tasks)
  useAppStore((s) => s.nav)
  useAppStore((s) => s.search)
  const statusMap = useAppStore((s) => s.statusMap)
  const projects = useAppStore((s) => s.projects)
  const todayIds = useAppStore((s) => s.todayIds)
  const selectedId = useAppStore((s) => s.selectedId)
  const selectTask = useAppStore((s) => s.selectTask)
  const setStatus = useAppStore((s) => s.setStatus)
  const tasks = filteredTasks()
  const today = todayKey()

  return (
    <div className="board-wrap">
      <div className="board">
        {STATUS_NAMES.map((name, index) => {
          const items = tasks.filter((t) => taskStatus(t, statusMap) === index)
          return (
            <div
              key={name}
              className="bcol"
              data-s={index}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const id = Number(e.dataTransfer.getData('text/plain'))
                if (id) void setStatus(id, index)
              }}
            >
              <div className="bcol-h"><b>{name}</b><span className="n">{items.length}</span></div>
              {items.map((t) => {
                const deadline = t.end || t.due
                const over = !t.done && deadline && dayKey(deadline) < today
                const project = projects.find((p) => p.id === t.projectId)
                return (
                  <div
                    key={t.id}
                    className={`bcard${selectedId === t.id ? ' on' : ''}`}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', String(t.id))}
                    onClick={() => selectTask(t.id)}
                  >
                    <div className="bt">
                      <span className="bt-ico" data-p={t.prio || 0}><Icon name={`p${t.prio || 0}`} /></span>
                      <span>{t.title}</span>
                      {todayIds.includes(t.id) && <em className="in-today">今</em>}
                    </div>
                    <div className="bm">
                      <span className={`tchip${over ? ' over' : dayKey(deadline) === today ? ' today' : deadline ? ' soon' : ' none'}`}>
                        <Icon name="clock" />{deadline ? fmtShort(deadline) : '无日期'}
                      </span>
                      <span className="tchip none">
                        <Icon name="folder" />
                        {project?.hex_color && <i className="proj-dot" style={{ background: project.hex_color }} />}
                        {project?.title || '未分配'}
                      </span>
                    </div>
                    <div className="bprog">
                      <span className="track"><i style={{ width: `${t.progress || 0}%` }} /></span>
                      <b className={t.progress == null ? 'none' : ''}>{t.progress == null ? '—' : `${t.progress}%`}</b>
                    </div>
                  </div>
                )
              })}
              {!items.length && <div className="bc-empty">拖动任务到这里</div>}
            </div>
          )
        })}
      </div>
      <div className="bfoot">
        <span><b>列头色</b> 区分状态</span>
        <span><b>火焰 / 三角</b> 表示优先级</span>
        <span><b>今</b> 已添加到今日</span>
        <span><b>拖卡片</b> 换列即改状态</span>
      </div>
    </div>
  )
}

function taskStatus(task: { id: number; done: boolean }, statusMap: Record<string, number>): number {
  if (task.done) return 3
  return statusMap[task.id] ?? 0
}
