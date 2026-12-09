import Icon from './Icon'
import { useAppStore, filteredTasks } from '../store/useAppStore'
import { dayKey, fmtShort, todayKey } from '../utils/date'
import { STATUS_NAMES, isOverdue, taskStatus } from '../utils/task'

export default function BoardView() {
  useAppStore((s) => s.tasks)
  useAppStore((s) => s.nav)
  useAppStore((s) => s.search)
  const statusMap = useAppStore((s) => s.statusMap)
  const bucketOf = useAppStore((s) => s.bucketOf)
  const bucketsByView = useAppStore((s) => s.bucketsByView)
  const kanbanViews = useAppStore((s) => s.kanbanViews)
  const bucketSync = useAppStore((s) => s.bucketSync)
  const config = useAppStore((s) => s.config)
  const projects = useAppStore((s) => s.projects)
  const todayIds = useAppStore((s) => s.todayIds)
  const selectedId = useAppStore((s) => s.selectedId)
  const selectTask = useAppStore((s) => s.selectTask)
  const setStatus = useAppStore((s) => s.setStatus)
  const tasks = filteredTasks(false, true)
  const today = todayKey()

  // 每个前端列对应哪些 Vikunja 列名（跨项目取并集，最多展示两个），用来确认列映射是否生效。
  const synced = Object.keys(kanbanViews).length > 0
  const bucketNames: string[][] = STATUS_NAMES.map(() => [])
  if (synced) {
    Object.values(bucketsByView).forEach((columns) => {
      columns.forEach((column) => {
        const names = bucketNames[column.status]
        if (names && !names.includes(column.title)) names.push(column.title)
      })
    })
  }

  return (
    <div className="board-wrap">
      <div className="board">
        {STATUS_NAMES.map((name, index) => {
          const items = tasks.filter((t) => taskStatus(t, statusMap, bucketOf) === index)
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
              <div className="bcol-h">
                <b>{name}</b>
                {synced && (
                  <span
                    className={`bn${bucketNames[index].length || index === 2 ? '' : ' off'}`}
                    title={
                      bucketNames[index].length
                        ? `Vikunja 列：${bucketNames[index].join(' / ')}`
                        : index === 2
                          ? '没有 Waiting 列时用「等待」标签标记，不必给每个项目建列'
                          : '该项目没有对应的 Vikunja 列'
                    }
                  >
                    {bucketNames[index].length
                      ? `${bucketNames[index].slice(0, 2).join(' / ')}${bucketNames[index].length > 2 ? ' …' : ''}`
                      : index === 2
                        ? '标签'
                        : '未映射'}
                  </span>
                )}
                <span className="n">{items.length}</span>
              </div>
              {items.map((t) => {
                // 卡片显示最关键的时间：截止优先（逾期依据），其次结束，最后开始
                const shown = t.due || t.end || t.start
                const over = isOverdue(t)
                const project = projects.find((p) => p.id === t.projectId)
                return (
                  <div
                    key={t.id}
                    className={`bcard${selectedId === t.id ? ' on' : ''}${t.done ? ' done' : ''}`}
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
                      <span className={`tchip${over ? ' over' : shown && dayKey(shown) === today ? ' today' : shown ? ' soon' : ' none'}`} title={t.due ? `截止 ${fmtShort(t.due)}` : undefined}>
                        <Icon name="clock" />{shown ? `${t.due || t.end ? '' : '起 '}${fmtShort(shown)}` : '无日期'}
                      </span>
                      <span className="tchip none">
                        {project?.hex_color
                          ? <i className="proj-dot" style={{ background: project.hex_color }} />
                          : <Icon name="folder" />}
                        {project?.title || '未分配'}
                      </span>
                    </div>
                    {t.progress != null && (
                      <div className="bprog">
                        <span className="track"><i style={{ width: `${t.progress}%` }} /></span>
                        <b>{t.progress}%</b>
                      </div>
                    )}
                  </div>
                )
              })}
              {!items.length && <div className="bc-empty">拖动任务到这里</div>}
            </div>
          )
        })}
      </div>
      <div className="bfoot">
        <span><b>列头圆点</b> 区分状态</span>
        <span><b>三级条</b> 表示优先级</span>
        <span><b>今</b> 已添加到今日</span>
        <span><b>拖卡片</b> 换列即改状态</span>
        <span><b>等待</b> 用 #等待 标签标记，项目无需建列</span>
        <span>
          {bucketSync === 'loading'
            ? <><b>同步中</b> 正在读取 Vikunja 看板列…</>
            : Object.keys(bucketOf).length
              ? <><b>已对接</b> Vikunja 看板列，拖拽会写回服务端</>
              : config
                ? <><b>本地状态</b> 这些项目还没有看板视图，仅保存在本机</>
                : <><b>样例数据</b> 状态保存在本机</>}
        </span>
      </div>
    </div>
  )
}
