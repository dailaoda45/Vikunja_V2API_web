import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { isoFromParts, localDate, monthDays, pad, todayKey } from '../utils/date'
import { placePopover } from '../utils/popover'

interface Props {
  title: string
  value: string | null
  anchor: DOMRect | null
  onApply: (value: string | null) => void
  onClose: () => void
}

const WEEK = ['一', '二', '三', '四', '五', '六', '日']

export default function DatePicker({ title, value, anchor, onApply, onClose }: Props) {
  const initial = localDate(value) || new Date()
  const [year, setYear] = useState(initial.getFullYear())
  const [month, setMonth] = useState(initial.getMonth())
  const [day, setDay] = useState(initial.getDate())
  const [hour, setHour] = useState(value ? initial.getHours() : 9)
  const [minute, setMinute] = useState(value ? initial.getMinutes() : 0)
  const root = useRef<HTMLDivElement>(null)
  const hourCol = useRef<HTMLDivElement>(null)
  const minuteCol = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState(() => placePopover(anchor, 340, 320))

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    setPos(placePopover(anchor, el.offsetWidth, el.offsetHeight))
  }, [anchor])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [onClose])

  useEffect(() => {
    const h = hourCol.current?.querySelector('.sel') as HTMLElement | null
    const m = minuteCol.current?.querySelector('.sel') as HTMLElement | null
    if (h && hourCol.current) hourCol.current.scrollTop = Math.max(0, h.offsetTop - 58)
    if (m && minuteCol.current) minuteCol.current.scrollTop = Math.max(0, m.offsetTop - 58)
  }, [])

  const today = todayKey()

  function moveMonth(delta: number) {
    const d = new Date(year, month + delta, 1)
    setYear(d.getFullYear())
    setMonth(d.getMonth())
    setDay(1)
  }

  function gotoToday() {
    const d = new Date()
    setYear(d.getFullYear())
    setMonth(d.getMonth())
    setDay(d.getDate())
    setHour(9)
    setMinute(0)
  }

  return (
    <div ref={root} className="date-pop show" style={{ left: pos.left, top: pos.top }} data-testid="date-pop">
      <div className="dp-title">{title}</div>
      <div className="dp-body">
        <div className="dp-cal">
          <div className="dp-cal-head">
            <button onClick={() => moveMonth(-1)} title="上个月"><ChevronLeft size={14} /></button>
            <b onClick={gotoToday} title="回到今天">{year}年{month + 1}月</b>
            <button onClick={() => moveMonth(1)} title="下个月"><ChevronRight size={14} /></button>
          </div>
          <div className="dp-dow">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
          <div className="dp-days">
            {monthDays(year, month).map((cell) => (
              <div
                key={cell.key}
                className={`dp-day${cell.out ? ' out' : ''}${cell.key === today ? ' is-today' : ''}${cell.key === `${year}-${pad(month + 1)}-${pad(day)}` ? ' sel' : ''}`}
                onClick={() => {
                  const [cy, cm, cd] = cell.key.split('-').map(Number)
                  setYear(cy)
                  setMonth(cm - 1)
                  setDay(cd)
                }}
              >
                {cell.day}
              </div>
            ))}
          </div>
        </div>
        <div className="dp-time">
          <div className="dp-time-head">时 / 分</div>
          <div className="dp-cols">
            <div className="dp-col" ref={hourCol}>
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} className={h === hour ? 'sel' : ''} onClick={() => setHour(h)}>{pad(h)}</div>
              ))}
            </div>
            <div className="dp-col" ref={minuteCol}>
              {Array.from({ length: 60 }, (_, m) => (
                <div key={m} className={m === minute ? 'sel' : ''} onClick={() => setMinute(m)}>{pad(m)}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="dp-acts">
        <button onClick={() => onApply(null)}>清除</button>
        <button onClick={onClose}>取消</button>
        <button className="dpToday" onClick={gotoToday}>今天</button>
        <button className="primary" onClick={() => onApply(isoFromParts(year, month + 1, day, hour, minute))}>确定</button>
      </div>
    </div>
  )
}
