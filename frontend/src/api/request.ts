export const apiRoot = 'http://localhost:8080/api'

export async function request(path: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(apiRoot + path, options)
  if (response.ok) return response

  const text = await response.text()
  let message = text
  if (text && response.headers.get('content-type')?.includes('json')) {
    try {
      const body = JSON.parse(text)
      message = body?.detail || body?.message || text
    } catch {
      // 错误响应可能只有一行文本，保留原文。
    }
  }
  throw new Error(message ? `HTTP ${response.status}：${message}` : `HTTP ${response.status}`)
}

export function errorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : '无法完成请求'
}
