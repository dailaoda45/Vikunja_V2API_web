import { useEffect } from 'react'
import { useAppStore } from '../store/useAppStore'

export default function Toast() {
  const toast = useAppStore((s) => s.toast)
  const hide = useAppStore((s) => s.hideToast)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(hide, toast.undo ? 8000 : 4000)
    return () => window.clearTimeout(timer)
  }, [toast, hide])

  if (!toast) return null
  return (
    <div className="toast show" role="status">
      <span>{toast.text}</span>
      {toast.undo && (
        <button onClick={() => { void toast.undo?.(); hide() }}>撤销</button>
      )}
    </div>
  )
}
