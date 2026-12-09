import { useState } from 'react'
import Icon from './Icon'
import { useAppStore, filteredTasks } from '../store/useAppStore'
import { dayKey, daysBetween, fmtShort, shiftDay, todayKey, weekday } from '../utils/date'

const WD = ['日', '一', '二', '三', '四', '五', '六']
type Scale = 'day' | 'week' | 'month' | 'year'

// 月/年视图把每天的格子合并成月/年单元格，避免几百天上千个 DOM 节点。
function groupDays(days: string[], by: 'month' | 'year') {
  const out: { key: string; label: string; count: number }[] = []
  for (const d of days) {
    const k = by === 'month' ? d.slice(0, 7) : d.slice(0, 4)
    const last = out[out.length - 1]
    if (last && last.key === k) last.count++
    else out.push({ key: k, label: by === 'month' ? `${Number(k.slice(5))} 月` : `${k} 年`, count: 1 })
  }
  return out
}

export default function GanttView() {
  useAppStore((s) => s.tasks)
  useAppStore((s) => s.nav)
  useAppStore((s) => s.search)
  const selectTask = useAppStore((s) => s.selectTask)
  const moveDates = useAppStore((s) => s.moveDates)
  // 时间视图不受「今天 / 明天」等智能列表截断，保留项目 / 标签 / 搜索筛选。
  const tasks = filteredTasks(true)

  const allDates = tasks.flatMap((t) => [dayKey(t.start), dayKey(t.end || t.due)]).filter(Boolean).sort()
  const span = allDates.length ? daysBetween(allDates[0], allDates[allDates.length - 1]) : 14
  const capFor = (s: Scale) => (s === 'year' ? 3650 : s === 'month' ? 730 : 90)
  // 月视图至少铺满一个月，年视图至少铺满一年，避免任务挤在很窄的时间轴里。
  const countFor = (s: Scale) => {
    const min = s === 'year' ? 365 : s === 'month' ? 30 : 14
    const pad = s === 'year' ? 30 : s === 'month' ? 7 : 3
    return Math.max(min, Math.min(capFor(s), span + pad))
  }
  const startFor = allDates.length ? shiftDay(allDates[0], -1) : shiftDay(todayKey(), -3)

  const scaleParam = new URLSearchParams(window.location.search).get('scale')
  const initialScale: Scale = scaleParam === 'week' || scaleParam === 'month' || scaleParam === 'year' ? scaleParam : 'day'
  const [scale, setScale] = useState<Scale>(initialScale)
  const [start, setStart] = useState(startFor)
  const [dayCount, setDayCount] = useState(() => countFor(initialScale))
  const [drag, setDrag] = useState<{ id: number; index: number } | null>(null)
  const [rangeOpen, setRangeOpen] = useState(false)
  const [customRange, setCustomRange] = useState(false)
  const [rangeFrom, setRangeFrom] = useState(allDates[0] || shiftDay(todayKey(), -3))
  const [rangeTo, setRangeTo] = useState(allDates[allDates.length - 1] || shiftDay(todayKey(), 30))

  const dayW = scale === 'day' ? 46 : scale === 'week' ? 30 : scale === 'month' ? 7 : 1.6
  const total = dayCount * dayW
  const days = Array.from({ length: dayCount }, (_, i) => shiftDay(start, i))
  const today = todayKey()
  const headerCells = scale === 'month' || scale === 'year' ? groupDays(days, scale) : null

  function pos(iso: string | null): number | null {
    if (!iso) return null
    const d = new Date(iso)
    const index = daysBetween(start, dayKey(d))
    if (index < -1 || index > dayCount) return null
    return (index + (d.getHours() * 60 + d.getMinutes()) / 1440) * dayW
  }

  function applyRange() {
    if (!rangeFrom || !rangeTo || rangeFrom > rangeTo) return
    const n = daysBetween(rangeFrom, rangeTo) + 1
    if (n < 1 || n > 3650) return
    setStart(rangeFrom)
    setDayCount(n)
    setCustomRange(true)
    setRangeOpen(false)
  }

  function changeScale(s: Scale) {
    setScale(s)
    // 自定义范围优先保留；否则按新缩放级别铺满合适的时间窗。
    if (!customRange) setDayCount(countFor(s))
  }

  return (
    <div className="gantt-view">
      <div className="g-tool">
        <button className="cal-arrow" onClick={() => setStart(shiftDay(start, -7))} title="向前">‹</button>
        <span className="rng">{start} — {shiftDay(start, dayCount - 1)}</span>
        <button className="cal-arrow" onClick={() => setStart(shiftDay(start, 7))} title="向后">›</button>
        <span className="scale">
          {(['day', 'week', 'month', 'year'] as Scale[]).map((s) => (
            <span key={s} className={scale === s ? 'on' : ''} onClick={() => changeScale(s)}>
              {s === 'day' ? '日' : s === 'week' ? '周' : s === 'month' ? '月' : '年'}
            </span>
          ))}
        </span>
        <span className="rng hi" onClick={() => { setStart(startFor); setDayCount(countFor(scale)); setCustomRange(false) }}>完整任务范围</span>
        <span className="rng hi" onClick={() => { setStart(shiftDay(today, -3)); setDayCount(14); setCustomRange(false) }}>回到今天</span>
        <span className="rng hi" onClick={() => setRangeOpen((v) => !v)}>自定义范围</span>
        {rangeOpen && (
          <span className="range-pop">
            <input type="date" value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} />
            <span>至</span>
            <input type="date" value={rangeTo} onChange={(e) => setRangeTo(e.target.value)} />
            <button className="rng hi" onClick={applyRange}>应用</button>
          </span>
        )}
      </div>

      <div className="gantt-wrap">
        <div className="gantt" style={{ ['--dw' as string]: `${dayW}px` }}>
          <div className="gh">
            <div className="gn h">任务 / 所属项目</div>
            <div className="gtr" style={{ width: total }}>
              {headerCells ? headerCells.map((g) => (
                <div key={g.key} className="gd" style={{ width: g.count * dayW }} title={g.key}>{g.label}</div>
              )) : days.map((key) => {
                const wd = weekday(key)
                return (
                  <div key={key} className={`gd${wd === 0 || wd === 6 ? ' we' : ''}${key === today ? ' today' : ''}`} title={`${key} 周${WD[wd]}`}>
                    {key.slice(8)}
                  </div>
                )
              })}
            </div>
          </div>

          {tasks.map((t) => {
            const x1 = pos(t.start)
            const x2 = pos(t.end || t.due)
            const left = x1 == null ? (x2 == null ? 0 : Math.max(0, x2 - dayW * 0.5)) : Math.max(0, x1)
            const width = x1 == null && x2 == null ? Math.max(30, dayW * 0.6) : x2 == null ? Math.max(30, dayW * 0.5) : Math.max(30, x2 - left)
            const refKey = dayKey(t.start || t.due || t.end)
            const unscheduled = !t.start && !t.end && !t.due
            return (
              <div className="gr" key={t.id}>
                <div className="gn" onClick={() => selectTask(t.id)}>
                  <Icon name={`p${t.prio || 0}`} />
                  <span>{t.title}</span>
                </div>
                <div
                  className="gt"
                  style={{ width: total }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (!drag) return
                    const rect = e.currentTarget.getBoundingClientRect()
                    const target = Math.floor((e.clientX - rect.left) / dayW)
                    const delta = target - drag.index
                    if (delta) void moveDates(drag.id, delta)
                    setDrag(null)
                  }}
                >
                  {headerCells ? headerCells.map((g) => (
                    <div key={g.key} className="gc" style={{ width: g.count * dayW }} />
                  )) : days.map((key) => {
                    const wd = weekday(key)
                    return <div key={key} className={`gc${wd === 0 || wd === 6 ? ' we' : ''}`} />
                  })}
                  {days.includes(today) && (
                    <div className="tl" style={{ left: (daysBetween(start, today) + 0.5) * dayW }} />
                  )}
                  {unscheduled ? (
                    <div className="bar-u">未排期</div>
                  ) : (
                    <div
                      className="bar"
                      data-p={t.prio || 0}
                      draggable
                      onDragStart={() => setDrag({ id: t.id, index: Math.max(0, daysBetween(start, refKey)) })}
                      onDragEnd={() => setDrag(null)}
                      onClick={() => selectTask(t.id)}
                      style={{ left, width }}
                      title={`${t.title} · ${fmtShort(t.start)} → ${fmtShort(t.end || t.due)}`}
                    >
                      <i style={{ width: `${t.progress || 0}%` }} />
                      {/* 条形太窄时只留颜色，标题交给左侧任务列与悬浮提示，避免文字被裁成半个字。 */}
                      {(scale === 'day' || scale === 'week') && width >= 76 && <span>{t.title}</span>}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
          {!tasks.length && <div className="note">当前列表没有任务</div>}
        </div>
      </div>

      <div className="g-foot">
        <span><b>点击</b> 条形打开详情</span>
        <span><b>浅色叠加</b> 表示进度</span>
        <span><b>条形颜色</b> 表示优先级</span>
        <span><b>日 / 周 / 月 / 年</b> 四档缩放</span>
        <span><b>自定义范围</b> 指定起止日期</span>
      </div>
    </div>
  )
}
