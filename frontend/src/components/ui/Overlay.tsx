import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface OverlayProps {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** 处理中时禁止 Esc / 点击遮罩关闭，避免中断请求。 */
  busy?: boolean
}

function useModalDialog(busy: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = ref.current!
    element.showModal()
    return () => element.close()
  }, [])
  const requestClose = () => { if (!busy) onClose() }
  return {
    ref,
    dialogProps: {
      onCancel: (event: React.SyntheticEvent) => { event.preventDefault(); requestClose() },
      onClick: (event: React.MouseEvent) => { if (event.target === ref.current) requestClose() },
    },
  }
}

function Head({ title, subtitle, titleId, onClose }: { title: string; subtitle?: string; titleId: string; onClose: () => void }) {
  return (
    <div className="overlay-head">
      <div className="overlay-heading">
        <h2 className="overlay-title" id={titleId}>{title}</h2>
        {subtitle && <p className="overlay-sub">{subtitle}</p>}
      </div>
      <button className="btn btn-ghost btn-icon" aria-label="关闭" onClick={onClose}>
        <X />
      </button>
    </div>
  )
}

export function Modal({ title, subtitle, onClose, children, footer, busy = false }: OverlayProps) {
  const titleId = useId()
  const { ref, dialogProps } = useModalDialog(busy, onClose)
  return (
    <dialog ref={ref} className="modal" aria-labelledby={titleId} {...dialogProps}>
      <Head title={title} subtitle={subtitle} titleId={titleId} onClose={() => { if (!busy) onClose() }} />
      <div className="overlay-body">{children}</div>
      {footer && <div className="overlay-foot">{footer}</div>}
    </dialog>
  )
}

export function Drawer({ title, subtitle, onClose, children, footer, busy = false }: OverlayProps) {
  const titleId = useId()
  const { ref, dialogProps } = useModalDialog(busy, onClose)
  return (
    <dialog ref={ref} className="drawer" aria-labelledby={titleId} {...dialogProps}>
      <Head title={title} subtitle={subtitle} titleId={titleId} onClose={() => { if (!busy) onClose() }} />
      <div className="overlay-body">{children}</div>
      {footer && <div className="overlay-foot">{footer}</div>}
    </dialog>
  )
}
