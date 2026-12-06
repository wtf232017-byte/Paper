import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { ChevronLeft, ChevronRight, FileSearch, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { apiRoot, errorMessage } from '../api/request'
import type { ReadingTarget } from '../types/paper'

const ZOOMS = [75, 100, 125, 150]
const SCROLL_PADDING = 22

interface PageProps {
  pdf: PDFDocumentProxy
  pageNumber: number
  width: number
  target: ReadingTarget
}

function PdfPage({ pdf, pageNumber, width, target }: PageProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const firstBox = useRef<HTMLSpanElement>(null)
  const [ready, setReady] = useState(false)
  const [ratio, setRatio] = useState(0)
  const [error, setError] = useState('')
  const boxes = pageNumber === target.pageNumber ? target.bboxes : []

  useEffect(() => {
    let cancelled = false
    let task: RenderTask | undefined
    async function draw() {
      const page = await pdf.getPage(pageNumber)
      if (cancelled || !canvas.current) return
      const scale = width / page.getViewport({ scale: 1 }).width
      const viewport = page.getViewport({ scale: scale * window.devicePixelRatio })
      canvas.current.width = Math.ceil(viewport.width)
      canvas.current.height = Math.ceil(viewport.height)
      setRatio(viewport.height / viewport.width)
      task = page.render({ canvas: canvas.current, viewport })
      await task.promise
      if (!cancelled) setReady(true)
    }
    draw().catch(cause => { if (!cancelled) setError(errorMessage(cause)) })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [pdf, pageNumber, width])

  useEffect(() => {
    if (!ready) return
    const area = canvas.current?.closest<HTMLElement>('.pdf-scroll')
    if (!area) return
    const box = firstBox.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!box) {
      area.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
      return
    }
    const mark = box.getBoundingClientRect()
    const frame = area.getBoundingClientRect()
    area.scrollTo({
      left: area.scrollLeft + mark.left - frame.left - (area.clientWidth - mark.width) / 2,
      top: area.scrollTop + mark.top - frame.top - area.clientHeight / 3,
      behavior: reduced ? 'auto' : 'smooth',
    })
    // 定位后柔和呼吸闪烁一次，提示「这就是证据所在」。
    if (!reduced) box.parentElement?.animate([{ opacity: 0.25 }, { opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], 900)
  }, [ready, target])

  if (error) {
    return (
      <p className="reader-status" role="alert">
        页面渲染失败（{error}）
      </p>
    )
  }
  return (
    <>
      {!ready && <p className="reader-status" role="status">正在渲染第 {pageNumber} 页…</p>}
      <div className="pdf-page" style={{ width, aspectRatio: ratio ? `${1 / ratio}` : '1 / 1.414', visibility: ready ? 'visible' : 'hidden' }}>
        <canvas ref={canvas} aria-label={`PDF 原文第 ${pageNumber} 页`} />
        {ready && (
          <div className="pdf-overlay" aria-hidden="true">
            {boxes.map(([x0, y0, x1, y1], index) => (
              <span key={index} className="pdf-mark" ref={index === 0 ? firstBox : undefined}
                style={{ left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%` }} />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

function OpenedPdf({ target }: { target: ReadingTarget }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [zoom, setZoom] = useState(100)
  const [manual, setManual] = useState<{ target: ReadingTarget; page: number } | null>(null)
  const pageNumber = manual?.target === target ? manual.page : target.pageNumber
  const area = useRef<HTMLDivElement>(null)
  const [fitWidth, setFitWidth] = useState(0)
  const width = Math.round(fitWidth * zoom / 100)

  useEffect(() => {
    const element = area.current!
    const observer = new ResizeObserver(() => setFitWidth(Math.max(0, element.clientWidth - SCROLL_PADDING * 2)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    let loadingTask: ReturnType<typeof import('pdfjs-dist').getDocument> | undefined
    async function load() {
      // PDF.js 与 Worker 全部走本地构建产物，不依赖任何外网 CDN。
      const pdfjsLib = await import('pdfjs-dist')
      if (cancelled) return
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
      const assets = new URL(import.meta.env.BASE_URL + 'pdf-assets/', document.baseURI).href
      loadingTask = pdfjsLib.getDocument({
        url: `${apiRoot}/papers/${target.paperId}/file`,
        cMapUrl: assets + 'cmaps/',
        standardFontDataUrl: assets + 'standard_fonts/',
        wasmUrl: assets + 'wasm/',
        iccUrl: assets + 'iccs/',
      })
      const documentProxy = await loadingTask.promise
      if (!cancelled) setPdf(documentProxy)
    }
    load().catch(cause => { if (!cancelled) setError(errorMessage(cause)) })
    return () => { cancelled = true; void loadingTask?.destroy() }
  }, [target.paperId, retry])

  return (
    <>
      <div className="reader-tools">
        <button className="btn btn-icon btn-sm" aria-label="上一页" disabled={!pdf || pageNumber <= 1}
          onClick={() => setManual({ target, page: pageNumber - 1 })}>
          <ChevronLeft />
        </button>
        <span className="reader-page" aria-live="polite">{pageNumber} / {pdf?.numPages ?? '…'}</span>
        <button className="btn btn-icon btn-sm" aria-label="下一页" disabled={!pdf || pageNumber >= pdf.numPages}
          onClick={() => setManual({ target, page: pageNumber + 1 })}>
          <ChevronRight />
        </button>
        <select className="select select-sm" aria-label="缩放" value={zoom} onChange={event => setZoom(Number(event.target.value))}>
          {ZOOMS.map(value => <option key={value} value={value}>{value}%</option>)}
        </select>
      </div>
      <div ref={area} className="pdf-scroll">
        {error
          ? (
            <p className="reader-status" role="alert">
              原文加载失败（{error}）
              <button className="btn btn-sm" onClick={() => { setError(''); setRetry(n => n + 1) }}>重试</button>
            </p>
          )
          : !pdf
            ? <p className="reader-status" role="status">正在加载 PDF…</p>
            : width > 0 && <PdfPage key={`${pageNumber}-${width}`} pdf={pdf} pageNumber={pageNumber} width={width} target={target} />}
      </div>
    </>
  )
}

interface Props {
  target: ReadingTarget | null
  open: boolean
  onToggle: () => void
  width?: number
}

/** 右固定证据阅读器：精准高亮 + 自动滚动定位；可一键收起。 */
export function PdfReader({ target, open, onToggle, width }: Props) {
  if (!open) {
    return (
      <aside className="reader-rail" aria-label="原文核查阅读器（已收起）">
        <button className="btn btn-ghost btn-icon btn-sm" aria-label="展开原文阅读器" onClick={onToggle}>
          <PanelRightOpen />
        </button>
        <span>原文核查</span>
      </aside>
    )
  }
  return (
    <aside className="reader" aria-label="原文核查阅读器"
      style={width ? { '--reader-w': `${width}px` } as CSSProperties : undefined}>
      <div className="reader-head">
        <span className="reader-label">原文核查</span>
        <span className="reader-title" title={target?.title}>{target?.title ?? '未选择引文'}</span>
        <button className="btn btn-ghost btn-icon btn-sm" aria-label="收起原文阅读器" onClick={onToggle}>
          <PanelRightClose />
        </button>
      </div>
      {target
        ? <OpenedPdf key={target.paperId} target={target} />
        : (
          <div className="reader-empty">
            <FileSearch />
            <h3>尚未选择引文</h3>
            <p>在左侧点选任意一处证据，这里会翻到对应页并高亮原文段落。</p>
            <ol>
              <li>点击画布上的连线</li>
              <li>展开对账单，点「查看原文 p.X」</li>
              <li>在文献库中点任意原文段落</li>
            </ol>
          </div>
        )}
    </aside>
  )
}
