import type { ApiVersion, Config, Project, ProjectView, RawBucket, RawLabel, RawTask } from '../types'
import { fromRaw } from '../utils/task'

// Vikunja 的 v2 使用标准 REST 动词；v1 作为兼容兜底（旧实例还没有 /api/v2）。
// 所有请求都只依赖浏览器 fetch，构建产物是纯静态文件。

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

interface RequestOptions {
  method?: string
  body?: unknown
  query?: Record<string, string | number | boolean | undefined>
}

export function normalizeBase(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

// Vikunja 的 hex_color 是不带 # 的 6 位值（如 ff851b），直接作为 CSS 颜色无效。
export function normalizeHex(value: string | null | undefined): string | null {
  if (!value) return null
  const v = String(value).trim()
  return v ? (v.startsWith('#') ? v : `#${v}`) : null
}

async function request<T = unknown>(
  config: Config,
  version: 'v2' | 'v1',
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const base = normalizeBase(config.baseUrl)
  const url = new URL(`${base}/api/${version}${path}`)
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value))
  })

  let response: Response
  try {
    response = await fetch(url.toString(), {
      method: options.method || 'GET',
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: 'application/json',
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(0, '无法连接服务器：请检查地址、网络或跨域（CORS）配置')
  }

  if (!response.ok) {
    let detail = ''
    try {
      const problem = await response.json()
      detail = problem.detail || problem.message || problem.title || ''
    } catch {
      detail = ''
    }
    if (response.status === 401 || response.status === 403) {
      detail = detail || '令牌无效或没有权限，请检查 API Token'
    }
    throw new ApiError(response.status, detail || `请求失败（HTTP ${response.status}）`)
  }

  if (response.status === 204) return null as T
  const text = await response.text()
  if (!text) return null as T
  try {
    return JSON.parse(text) as T
  } catch {
    return text as T
  }
}

export async function detectVersion(config: Config): Promise<'v2' | 'v1'> {
  if (config.version !== 'auto') return config.version
  try {
    await request(config, 'v2', '/user')
    return 'v2'
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error
    return 'v1'
  }
}

function itemsOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)) {
    return (data as { items: T[] }).items
  }
  return []
}

async function listAll<T>(config: Config, version: 'v2' | 'v1', path: string): Promise<T[]> {
  if (version === 'v1') {
    const data = await request<unknown>(config, version, path)
    return itemsOf<T>(data)
  }
  const result: T[] = []
  for (let page = 1; page <= 100; page++) {
    const data = await request<{ items?: T[]; total_pages?: number }>(config, version, path, {
      query: { page, per_page: 100, format: 'markdown' },
    })
    result.push(...itemsOf<T>(data))
    if (!data?.total_pages || page >= data.total_pages) break
  }
  return result
}

export const api = {
  test: (config: Config, version: 'v2' | 'v1') => request(config, version, '/user'),

  async load(config: Config, version: 'v2' | 'v1') {
    const [rawTasks, rawProjects, rawLabels] = await Promise.all([
      version === 'v2'
        ? listAll<RawTask>(config, version, '/tasks')
        : request<unknown>(config, version, '/tasks/all').then((d) => itemsOf<RawTask>(d)),
      listAll<{ id: number; title: string; hex_color?: string | null; parent_project_id?: number | null }>(config, version, '/projects'),
      listAll<RawLabel>(config, version, '/labels'),
    ])
    return {
      tasks: rawTasks.map(fromRaw),
      projects: rawProjects.map((p) => ({
        id: Number(p.id),
        title: p.title,
        hex_color: normalizeHex(p.hex_color),
        parentId: Number(p.parent_project_id) > 0 ? Number(p.parent_project_id) : null,
      }) as Project),
      labels: rawLabels.map((l) => ({ ...l, hex_color: normalizeHex(l.hex_color) })),
    }
  },

  createTask(config: Config, version: 'v2' | 'v1', projectId: number, payload: Record<string, unknown>) {
    if (version === 'v2') {
      return request<RawTask>(config, version, `/projects/${projectId}/tasks`, {
        method: 'POST',
        body: payload,
        query: { format: 'markdown' },
      })
    }
    return request<RawTask>(config, version, `/projects/${projectId}/tasks`, {
      method: 'PUT',
      body: payload,
    })
  },

  updateTask(
    config: Config,
    version: 'v2' | 'v1',
    id: number,
    patch: Record<string, unknown>,
    raw: RawTask,
  ) {
    if (version === 'v2') {
      return request<RawTask>(config, version, `/tasks/${id}`, {
        method: 'PATCH',
        body: patch,
        query: { format: 'markdown' },
      })
    }
    return request<RawTask>(config, version, `/tasks/${id}`, {
      method: 'POST',
      body: { ...raw, ...patch },
    })
  },

  deleteTask(config: Config, version: 'v2' | 'v1', id: number) {
    return request(config, version, `/tasks/${id}`, { method: 'DELETE' })
  },

  setLabels(config: Config, version: 'v2' | 'v1', taskId: number, labelIds: number[]) {
    return request(config, version, `/tasks/${taskId}/labels/bulk`, {
      method: 'PUT',
      body: { labels: labelIds.map((id) => ({ id })) },
    })
  },

  createLabel(config: Config, version: 'v2' | 'v1', title: string) {
    const method = version === 'v2' ? 'POST' : 'PUT'
    return request<RawLabel>(config, version, '/labels', { method, body: { title, hex_color: '' } })
  },

  // —— 看板（bucket）同步 ——
  // 看板列属于项目视图：先取视图找出 kanban 视图，再按视图取「列 + 列内任务」。
  async listViews(config: Config, version: 'v2' | 'v1', projectId: number) {
    const data = await request<unknown>(config, version, `/projects/${projectId}/views`)
    return itemsOf<ProjectView>(data)
  },

  async listViewBuckets(config: Config, version: 'v2' | 'v1', projectId: number, viewId: number) {
    const data = await request<unknown>(config, version, `/projects/${projectId}/views/${viewId}/tasks`, {
      query: { sort_by: 'position', order_by: 'asc', per_page: 250 },
    })
    // kanban 视图返回的是「列 + 列内任务」的数组，每列带 id / title / tasks。
    return itemsOf<RawBucket>(data)
  },

  moveToBucket(
    config: Config,
    version: 'v2' | 'v1',
    projectId: number,
    viewId: number,
    bucketId: number,
    taskId: number,
  ) {
    return request(config, version, `/projects/${projectId}/views/${viewId}/buckets/${bucketId}/tasks`, {
      method: 'POST',
      body: { task_id: taskId },
    })
  },
}

export function apiVersionLabel(version: ApiVersion | null): string {
  if (!version) return '未连接'
  return version === 'auto' ? '自动检测' : version.toUpperCase()
}
