import { useCallback, useState, type PointerEvent as ReactPointerEvent } from 'react'

/** 按住分割线拖拽：返回 pointerdown 处理函数，拖拽期间把每次移动交给 onMove。 */
export function useDrag(onMove: (event: PointerEvent) => void, cursorClass: string) {
  const [dragging, setDragging] = useState(false)
  const start = useCallback((event: ReactPointerEvent) => {
    event.preventDefault()
    setDragging(true)
    document.body.classList.add('is-resizing', cursorClass)
    function move(next: PointerEvent) {
      onMove(next)
    }
    function stop() {
      setDragging(false)
      document.body.classList.remove('is-resizing', cursorClass)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }, [onMove, cursorClass])
  return { dragging, start }
}
