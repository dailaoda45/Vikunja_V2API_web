import { useEffect, useState } from 'react'
import Icon from './Icon'
import { useAppStore } from '../store/useAppStore'
import type { TaskDraft } from '../types'
import { fmtFull, fmtShort } from '../utils/date'
import { toDraft } from '../utils/task'
import DatePicker from './DatePicker'

const PRIORITIES: { value: number | null; label: string }[] = [
  { value: null, label: '无' },
  { value: 1, label: '低' },
  { value: 2, label: '中' },
  { value: 3, label: '高' },
]

const REPEATS: { value: TaskDraft['repeat']; label: string }[] = [
  { value: 'none', label: '不重复' },
  { value: 'daily', label: '每天' },
  { value: 'weekly', label: '每周' },
  { value: 'biweekly', label: '每两周' },
  { value: 'monthly', label: '每月' },
]

export default function DetailPanel() {
  const selectedId = useAppStore((s) => s.selectedId)
  const detailOpen = useAppStore((s) => s.detailOpen)
  const task = useAppStore((s) => s.tasks.find((t) => t.id === s.selectedId) || null)
  const projects = useAppStore((s) => s.projects)
  const todayIds = useAppStore((s) => s.todayIds)
  const saveDetail = useAppStore((s) => s.saveDetail)
  const deleteTask = useAppStore((s) => s.deleteTask)
  const toggleDone = useAppStore((s) => s.toggleDone)
  const toggleToday = useAppStore((s) => s.toggleToday)

  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const [picker, setPicker] = useState<{ field: 'start' | 'end' | 'due'; anchor: DOMRect } | null>(null)

  useEffect(() => {
    setDraft(task ? toDraft(task) : null)
    setPicker(null)
  }, [task])

  if (!detailOpen || !task || !selectedId || !draft) return null

  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(task))
  const onToday = todayIds.includes(task.id)

  function set<K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d))
  }

  const dateField = (field: 'start' | 'end' | 'due', label: string) => (
    <div className="qr">
      <label>{label}</label>
      <input
        className={`inp${draft[field] ? '' : ' null'}`}
        readOnly
        value={fmtFull(draft[field])}
        placeholder="点击选择日期时间"
        onClick={(e) => setPicker({ field, anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() })}
      />
    </div>
  )

  return (
    <aside className="detail">
      <div className="det-head">
        <input className="det-title" value={draft.title} onChange={(e) => set('title', e.target.value)} />
        <button className="del-btn" title="删除任务" onClick={() => void deleteTask(task.id)}><Icon name="trash" /> 删除</button>
      </div>

      <button className={`done-btn${task.done ? ' on' : ''}`} onClick={() => void toggleDone(task.id)}>
        <Icon name="check" />{task.done ? '已完成 · 点击恢复' : '标记完成'}
      </button>
      <button className={`done-btn today${onToday ? ' on' : ''}`} onClick={() => void toggleToday(task.id)}>
        <Icon name="today" />{onToday ? '✓ 已添加到今日 · 点击移出' : '＋ 添加到今日'}
      </button>

      <div className="qbox">
        <div className="qt"><Icon name="spark" />完整编辑 // 详情面板{dirty && <span className="dirty">● 未保存</span>}</div>

        <div className="qr">
          <label>优先级</label>
          <div className="seg" data-null={draft.prio == null ? '1' : '0'}>
            {PRIORITIES.map((p) => (
              <button
                key={p.label}
                className={(draft.prio || null) === p.value ? 'on' : ''}
                onClick={() => set('prio', p.value)}
              >{p.label}</button>
            ))}
          </div>
        </div>

        <div className="qr">
          <label>进度</label>
          <div className="slider">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={draft.progress ?? 0}
              onChange={(e) => set('progress', Number(e.target.value))}
            />
            <b className={draft.progress == null ? 'none' : ''}>{draft.progress == null ? '—' : `${draft.progress}%`}</b>
          </div>
        </div>
        <div className="quick-prog">
          <button onClick={() => set('progress', null)}>未设置</button>
          {[0, 25, 50, 75, 100].map((v) => <button key={v} onClick={() => set('progress', v)}>{v}</button>)}
        </div>

        {dateField('start', '开始')}
        {dateField('end', '结束')}
        {dateField('due', '截止')}

        <div className="qr">
          <label>提醒</label>
          <input className="inp" value={draft.remind} onChange={(e) => set('remind', e.target.value)} placeholder="提前 30 分钟" />
        </div>
        <div className="qr">
          <label>标签</label>
          <input className="inp" value={draft.tags} onChange={(e) => set('tags', e.target.value)} placeholder="工作、紧急" />
        </div>
        <div className="qr">
          <label>项目</label>
          <select className="inp" value={draft.projectId ?? ''} onChange={(e) => set('projectId', e.target.value ? Number(e.target.value) : null)}>
            <option value="">未分配</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>
        <div className="qr">
          <label>重复</label>
          <select className="inp" value={draft.repeat} onChange={(e) => set('repeat', e.target.value as TaskDraft['repeat'])}>
            {REPEATS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>

        <h5>任务描述 · 可直接编辑</h5>
        <textarea className="desc" value={draft.desc} onChange={(e) => set('desc', e.target.value)} placeholder="输入任务描述，支持多行文字…" />
        <div className="desc-hint"><i />点下方「保存修改」后生效</div>

        <div className="save-bar">
          <button className="reset" disabled={!dirty} onClick={() => setDraft(toDraft(task))}>放弃修改</button>
          <button className="save" disabled={!dirty} onClick={() => void saveDetail(task.id, draft)}>保存修改</button>
        </div>

        <h5>关联信息</h5>
        <p>详情字段改动先存草稿，点「保存修改」才同步列表、看板、日历与甘特。点开始或截止弹日历 + 时/分选择器，只改对应单个时间，可清除。</p>
      </div>

      <div className="info-row"><span>任务编号</span><b>#{task.id}</b></div>
      <div className="info-row"><span>当前排期</span><b>{fmtShort(task.start)} → {fmtShort(task.end || task.due)}</b></div>

      {picker && (
        <DatePicker
          title={picker.field === 'start' ? '修改开始时间' : picker.field === 'end' ? '修改结束时间' : '修改截止时间'}
          value={draft[picker.field]}
          anchor={picker.anchor}
          onApply={(value) => { set(picker.field, value); setPicker(null) }}
          onClose={() => setPicker(null)}
        />
      )}
    </aside>
  )
}
