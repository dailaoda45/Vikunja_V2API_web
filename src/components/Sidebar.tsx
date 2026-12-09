import Icon from './Icon'
import { useAppStore } from '../store/useAppStore'
import { dayKey, shiftDay, todayKey } from '../utils/date'
import { isTodayTask, STATUS_NAMES, taskStatus } from '../utils/task'
import type { NavKey } from '../types'

const SMART: { key: NavKey; icon: string }[] = [
  { key: '今天', icon: 'today' },
  { key: '明天', icon: 'tomorrow' },
  { key: '未来 7 天', icon: 'week' },
  { key: '全部任务', icon: 'all' },
  { key: '已完成', icon: 'done' },
]

const STATUS_ICONS = ['todo', 'doing', 'waiting']
const STATUS_TONES = ['todo', 'doing', 'flag']

export default function Sidebar() {
  const tasks = useAppStore((s) => s.tasks)
  const projects = useAppStore((s) => s.projects)
  const labels = useAppStore((s) => s.labels)
  const todayIds = useAppStore((s) => s.todayIds)
  const statusMap = useAppStore((s) => s.statusMap)
  const bucketOf = useAppStore((s) => s.bucketOf)
  const nav = useAppStore((s) => s.nav)
  const setNav = useAppStore((s) => s.setNav)
  const connected = useAppStore((s) => s.connected)
  const version = useAppStore((s) => s.version)
  const config = useAppStore((s) => s.config)

  const now = todayKey()
  const tomorrow = shiftDay(now, 1)
  const weekEnd = shiftDay(now, 7)
  const counts: Record<string, number> = {
    今天: tasks.filter((t) => isTodayTask(t, statusMap, todayIds, bucketOf)).length,
    明天: tasks.filter((t) => [dayKey(t.start), dayKey(t.end), dayKey(t.due)].includes(tomorrow)).length,
    未来7天: tasks.filter((t) => {
      const d = dayKey(t.start) || dayKey(t.due) || dayKey(t.end)
      return !!d && d >= now && d <= weekEnd
    }).length,
    全部任务: tasks.length,
    已完成: tasks.filter((t) => t.done).length,
  }

  const item = (key: string, label: string, icon?: React.ReactNode, count?: number, color?: string, depth = 0, tone?: string) => (
    <div
      key={key}
      className={`nav${nav === key ? ' on' : ''}${depth > 0 ? ' child' : ''}${tone ? ` tone-${tone}` : ''}`}
      style={depth > 0 ? { paddingLeft: 8 + depth * 13 } : undefined}
      onClick={() => setNav(key)}
    >
      {depth > 0 && <span className="tree">└</span>}
      {icon || <span className="dot" style={{ background: color || 'var(--dim)', color: color || 'var(--dim)' }} />}
      <span>{label}</span>
      <span className="c">{count ?? 0}</span>
    </div>
  )

  // 服务端 parent_project_id 为 0 表示根项目，按父子关系展开显示层级。
  const orderedProjects: { id: number; title: string; hex_color?: string | null; parentId: number | null; depth: number }[] = []
  const visited = new Set<number>()
  const walk = (parentId: number | null, depth: number) => {
    projects.filter((p) => p.parentId === parentId && !visited.has(p.id)).forEach((p) => {
      visited.add(p.id)
      orderedProjects.push({ ...p, depth })
      walk(p.id, depth + 1)
    })
  }
  walk(null, 0)
  projects.forEach((p) => { if (!visited.has(p.id)) { visited.add(p.id); orderedProjects.push({ ...p, depth: 0 }) } })

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="mark"><Icon name="logo" /></span>
        <b>任务 <em>/ 看板</em></b>
      </div>

      <div>
        <div className="nav-l">智能列表</div>
        {SMART.map(({ key, icon }) => {
          const countKey = key === '未来 7 天' ? '未来7天' : key
          return item(key, key, <Icon name={icon} />, counts[countKey])
        })}
      </div>

      <div>
        <div className="nav-l">状态</div>
        {STATUS_NAMES.slice(0, 3).map((name, i) =>
          item(name, name, <Icon name={STATUS_ICONS[i]} />, tasks.filter((t) => taskStatus(t, statusMap, bucketOf) === i).length, undefined, 0, STATUS_TONES[i]),
        )}
      </div>

      <div>
        <div className="nav-l">项目</div>
        {orderedProjects.length ? orderedProjects.map((p) => item(`project:${p.id}`, p.title, undefined,
          tasks.filter((t) => t.projectId === p.id).length, p.hex_color || undefined, p.depth)) : (
          <div className="nav-empty">暂无项目</div>
        )}
      </div>

      {labels.length > 0 && (
        <div>
          <div className="nav-l">标签</div>
          {labels.slice(0, 12).map((l) => item(`label:${l.title}`, l.title, <Icon name="tag" />,
            tasks.filter((t) => t.labelNames.includes(l.title)).length, l.hex_color || undefined))}
        </div>
      )}

      <div className="sidebar-foot">
        <div className={`conn${connected ? ' ok' : ''}`}><i />{connected ? '已连接' : '未连接'}</div>
        <div className="server">{config?.baseUrl.replace(/^https?:\/\//, '') || '尚未设置'}</div>
        <div className="api-ver">{version ? `${version.toUpperCase()} 接口` : 'Vikunja'}</div>
      </div>
    </aside>
  )
}
