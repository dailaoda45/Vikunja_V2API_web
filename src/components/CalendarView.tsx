import { useState } from 'react'
import { useAppStore, filteredTasks } from '../store/useAppStore'
import { dayKey, fmtClock, fmtFull, monthDays, pad, shiftDay, todayKey, weekday } from '../utils/date'

const WEEK = ['一', '二', '三', '四', '五', '六', '日']
type Mode = 'month' | 'week' | 'day'

export default function CalendarView() {
  useAppStore((s) => s.tasks)
  useAppStore((s) => s.nav)
  useAppStore((s) => s.search)
  const selectTask = useAppStore((s) => s.selectTask)
  // 日历按时间轴展示，不受「今天 / 明天」等智能列表筛选截断。
  const tasks = filteredTasks(true)
  const now = new Date()
  const initial = (() => {
    const dates = tasks.map((t) => dayKey(t.start) || dayKey(t.due) || dayKey(t.end)).filter(Boolean).sort()
    if (!dates.length) return now
    const [y, m] = dates[0].split('-').map(Number)
    return new Date(y, m - 1, 1)
  })()
  const [year, setYear] = useState(initial.getFullYear())
  const [month, setMonth] = useState(initial.getMonth())
  const [mode, setMode] = useState<Mode>('month')
  const today = todayKey()

  function move(delta: number) {
    const d = new Date(year, month + delta, 1)
    setYear(d.getFullYear())
    setMonth(d.getMonth())
  }

  function goToday() {
    setYear(now.getFullYear())
    setMonth(now.getMonth())
  }

  const anchor = `${year}-${pad(month + 1)}-01`
  let cells = monthDays(year, month)
  if (mode === 'week') {
    const start = shiftDay(anchor, -((weekday(anchor) + 6) % 7))
    cells = Array.from({ length: 7 }, (_, i) => {
      const key = shiftDay(start, i)
      return { key, day: Number(key.slice(8)), out: key.slice(0, 7) !== anchor.slice(0, 7) }
    })
  } else if (mode === 'day') {
    const key = today.slice(0, 7) === anchor.slice(0, 7) ? today : anchor
    cells = [{ key, day: Number(key.slice(8)), out: false }]
  }

  return (
    <div className="cal-wrap">
      <div className="g-tool">
        <button className="cal-arrow" onClick={() => move(-1)} title="上个月">‹</button>
        <span className="rng">{year} 年 {month + 1} 月</span>
        <button className="cal-arrow" onClick={() => move(1)} title="下个月">›</button>
        <span className="scale">
          {(['month', 'week', 'day'] as Mode[]).map((m) => (
            <span key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
              {m === 'month' ? '月' : m === 'week' ? '周' : '日'}
            </span>
          ))}
        </span>
        <span className="rng hi" onClick={goToday}>回到今天</span>
      </div>

      <div className="cal">
        {WEEK.map((w) => <div className="dow" key={w}>{w}</div>)}
        {cells.map((cell) => {
          // 只在开始日与结束日各显示一次，中间日期不铺开。
          const events = tasks.filter((t) => {
            const s = dayKey(t.start)
            const e = dayKey(t.end || t.due)
            return s === cell.key || e === cell.key
          })
          const wd = weekday(cell.key)
          return (
            <div key={cell.key} className={`cell${cell.out ? ' out' : ''}${cell.key === today ? ' today' : ''}${wd === 0 || wd === 6 ? ' we' : ''}`}>
              <div className="cn">
                <span>{pad(cell.day)}</span>
                {cell.key === today && <em className="cn-now">今天</em>}
              </div>
              {events.slice(0, 4).map((t) => {
                const end = t.end || t.due
                const clock = dayKey(t.start) === cell.key && t.start
                  ? fmtClock(t.start)
                  : dayKey(end) === cell.key && end ? fmtClock(end) : ''
                return (
                  <div
                    key={t.id}
                    className={`ev p${t.prio || 0}${t.done ? ' done' : ''}`}
                    onClick={() => selectTask(t.id)}
                    title={`${t.title} · ${fmtFull(t.start) || '未设开始'} → ${fmtFull(end) || '未设结束'}`}
                  >
                    {clock && <span className="ev-t">{clock}</span>}
                    <span className="ev-x">{t.title}</span>
                  </div>
                )
              })}
              {events.length > 4 && <div className="more-evt">还有 {events.length - 4} 项</div>}
            </div>
          )
        })}
      </div>

      <div className="cfoot">
        <span><b>圆点颜色</b> 表示优先级</span>
        <span><b>今日</b> 高亮显示</span>
        <span><b>完成</b> 半透明删除线</span>
        <span><b>跨天</b> 只在开始日与结束日显示</span>
        <span><b>点任务</b> 打开详情</span>
      </div>
    </div>
  )
}
