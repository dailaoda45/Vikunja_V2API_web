import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import type { ApiVersion } from '../types'

export default function SettingsModal() {
  const open = useAppStore((s) => s.settingsOpen)
  const config = useAppStore((s) => s.config)
  const connected = useAppStore((s) => s.connected)
  const loading = useAppStore((s) => s.loading)
  const error = useAppStore((s) => s.error)
  const connect = useAppStore((s) => s.connect)
  const close = useAppStore((s) => s.closeSettings)

  const [baseUrl, setBaseUrl] = useState(config?.baseUrl || 'https://todolist.aohyi.cn')
  const [token, setToken] = useState(config?.token || '')
  const [version, setVersion] = useState<ApiVersion>(config?.version || 'auto')

  useEffect(() => {
    if (!open) return
    setBaseUrl(config?.baseUrl || 'https://todolist.aohyi.cn')
    setToken(config?.token || '')
    setVersion(config?.version || 'auto')
  }, [open, config])

  if (!open) return null

  return (
    <div className="modal-mask" onMouseDown={(e) => { if (e.target === e.currentTarget && connected) close() }}>
      <div className="modal">
        <div className="modal-head">
          <div>
            <div className="eyebrow">连接设置</div>
            <h2>连接你的 Vikunja</h2>
          </div>
          {connected && <button className="icon-btn" onClick={close} title="关闭"><X size={16} /></button>}
        </div>

        <label className="field">
          <span>服务器地址</span>
          <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://todolist.aohyi.cn" />
        </label>
        <label className="field">
          <span>API 令牌</span>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="tk_ 开头的 API Token" autoComplete="off" />
        </label>
        <label className="field">
          <span>接口版本</span>
          <select value={version} onChange={(e) => setVersion(e.target.value as ApiVersion)}>
            <option value="auto">自动检测（推荐）</option>
            <option value="v2">Vikunja API v2</option>
            <option value="v1">Vikunja API v1（旧实例兼容）</option>
          </select>
        </label>

        {error && <div className="modal-error">{error}</div>}
        <div className="modal-hint">
          令牌在 Vikunja「设置 → API 令牌」中创建。静态页面与服务器不同域时，需要在 Vikunja 服务端允许跨域访问（CORS）。
        </div>
        <div className="modal-acts">
          {connected && <button className="ghost" onClick={close}>取消</button>}
          <button
            className="primary"
            disabled={loading || !baseUrl.trim() || !token.trim()}
            onClick={() => void connect({ baseUrl: baseUrl.trim(), token: token.trim(), version })}
          >
            {loading ? '连接中…' : connected ? '重新连接' : '保存并连接'}
          </button>
        </div>
      </div>
    </div>
  )
}
