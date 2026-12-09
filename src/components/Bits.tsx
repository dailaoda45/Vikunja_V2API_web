import type { TimeState } from '../types'
import Icon from './Icon'

export function PriorityIcon({ value, editable, title }: { value: number | null; editable?: boolean; title?: string }) {
  const p = value == null || value === 0 ? 0 : value
  return (
    <span className={`prio${editable ? ' edit' : ''}`} data-p={p} title={title}>
      <Icon name={`p${p}`} />
    </span>
  )
}

const STATE_CLASS: Record<TimeState, string> = {
  逾期: 'over',
  持续: 'span',
  今天: 'today',
  未来: 'future',
  无日期: 'none',
  已完成: 'done',
}

export function StateBadge({ state }: { state: TimeState }) {
  return <span className={`state ${STATE_CLASS[state]}`}>{state}</span>
}

export function ProgressBar({ value, editable, title }: { value: number | null; editable?: boolean; title?: string }) {
  return (
    <span className={`progress${editable ? ' edit' : ''}`} title={title}>
      <span className={value == null ? 'track empty' : 'track'}><i className={value != null && value >= 75 ? 'hi' : ''} style={{ width: `${value || 0}%` }} /></span>
      <b className={value == null ? 'none' : ''}>{value == null ? '—' : `${value}%`}</b>
    </span>
  )
}
