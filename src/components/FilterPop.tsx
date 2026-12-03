import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FILTER_LABELS } from '../utils/task'
import { placePopover } from '../utils/popover'

interface Props {
  column: string
  options: string[]
  selected: string[]
  anchor: DOMRect | null
  labels?: Record<string, string>
  onToggle: (value: string) => void
  onClear: () => void
  onClose: () => void
}

export default function FilterPop({ column, options, selected, anchor, labels, onToggle, onClear, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState(() => placePopover(anchor, 210, 260))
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

  return (
    <div ref={root} className="filter-pop show" style={{ left: pos.left, top: pos.top }}>
      <div className="fp-title">筛选 · {FILTER_LABELS[column] || column}</div>
      <div className="fp-items">
        {options.length ? options.map((value) => (
          <label key={value}>
            <input type="checkbox" checked={selected.includes(value)} onChange={() => onToggle(value)} />
            <span>{labels?.[value] || value}</span>
          </label>
        )) : <div className="note">暂无可筛选项</div>}
      </div>
      <div className="fp-acts">
        <button onClick={onClear}>清除</button>
        <button className="primary" onClick={onClose}>完成</button>
      </div>
    </div>
  )
}
