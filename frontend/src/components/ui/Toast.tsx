import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, Check, Info, X } from 'lucide-react'

export type ToastKind = 'info' | 'success' | 'error'

interface Toast {
  id: number
  kind: ToastKind
  title: string
  detail?: string
}

export interface ToastInput {
  kind?: ToastKind
  title: string
  detail?: string
}

const ToastContext = createContext<(toast: ToastInput) => void>(() => {})

/** 右上角轻提示：替代生硬的满屏红框。 */
export function useToast() {
  return useContext(ToastContext)
}

const icons = { info: Info, success: Check, error: AlertCircle }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts(list => list.filter(toast => toast.id !== id))
  }, [])

  const push = useCallback((input: ToastInput) => {
    const id = nextId.current++
    const toast: Toast = { id, kind: input.kind ?? 'info', title: input.title, detail: input.detail }
    setToasts(list => [...list.slice(-3), toast])
    window.setTimeout(() => dismiss(id), toast.kind === 'error' ? 8000 : 4200)
  }, [dismiss])

  const value = useMemo(() => push, [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map(toast => {
          const Icon = icons[toast.kind]
          return (
            <div key={toast.id} className={`toast is-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
              <Icon />
              <div className="toast-text">
                <p className="toast-title">{toast.title}</p>
                {toast.detail && <p className="toast-detail">{toast.detail}</p>}
              </div>
              <button className="btn btn-ghost btn-icon btn-sm" aria-label="关闭提示" onClick={() => dismiss(toast.id)}>
                <X />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
