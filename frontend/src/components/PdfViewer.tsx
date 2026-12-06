import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { apiRoot, errorMessage } from '../api/request'
import type { ReadingTarget } from '../types/paper'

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
    if (box) {
      const mark = box.getBoundingClientRect()
      const frame = area.getBoundingClientRect()
      area.scrollBy(mark.left - frame.left - (area.clientWidth - mark.width) / 2,
        mark.top - frame.top - area.clientHeight / 3)
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        box.parentElement?.animate([{ opacity: 0.3 }, { opacity: 1 }, { opacity: 0.65 }, { opacity: 1 }], 750)
      }
    } else {
      area.scrollTo(0, 0)
    }
  }, [ready, target])

  if (error) return <p className="error" role="alert">页面渲染失败（{error}）</p>
  return <>
    {!ready && <p className="reader-status" role="status">正在渲染第 {pageNumber} 页...</p>}
    <div className="pdf-page" style={{ width, visibility: ready ? 'visible' : 'hidden' }}>
      <canvas ref={canvas} aria-label={`PDF 原文第 ${pageNumber} 页`} />
      {ready && <div className="pdf-overlay" aria-hidden="true">
        {boxes.map(([x0, y0, x1, y1], i) => <span key={i} ref={i === 0 ? firstBox : undefined}
          style={{ left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%` }} />)}
      </div>}
    </div>
  </>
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
    const observer = new ResizeObserver(() => setFitWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    let loadingTask: ReturnType<typeof import('pdfjs-dist').getDocument> | undefined
    async function load() {
      const pdfjsLib = await import('pdfjs-dist')
      if (cancelled) return
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
      const assets = new URL(import.meta.env.BASE_URL + 'pdf-assets/', document.baseURI).href
      loadingTask = pdfjsLib.getDocument({
        url: `${apiRoot}/papers/${target.paperId}/file`,
        cMapUrl: assets + 'cmaps/', standardFontDataUrl: assets + 'standard_fonts/',
        wasmUrl: assets + 'wasm/', iccUrl: assets + 'iccs/',
      })
      const documentProxy = await loadingTask.promise
      if (!cancelled) setPdf(documentProxy)
    }
    load().catch(cause => { if (!cancelled) setError(errorMessage(cause)) })
    return () => { cancelled = true; void loadingTask?.destroy() }
  }, [target.paperId, retry])

  return <>
    <h3 className="reader-title">{target.title}</h3>
    <div className="reader-tools">
      <button className="secondary" disabled={!pdf || pageNumber <= 1}
        onClick={() => setManual({ target, page: pageNumber - 1 })}>上一页</button>
      <span>第 {pageNumber} / {pdf?.numPages ?? '…'} 页</span>
      <button className="secondary" disabled={!pdf || pageNumber >= pdf.numPages}
        onClick={() => setManual({ target, page: pageNumber + 1 })}>下一页</button>
      <label>缩放<select value={zoom} onChange={e => setZoom(Number(e.target.value))}>
        {[75, 100, 125, 150].map(value => <option key={value} value={value}>{value}%</option>)}
      </select></label>
    </div>
    <div ref={area} className="pdf-scroll">
      {error ? <p className="error" role="alert">原文加载失败（{error}） <button className="secondary"
        onClick={() => { setError(''); setRetry(n => n + 1) }}>重试</button></p>
        : !pdf ? <p className="reader-status" role="status">正在加载 PDF...</p>
        : width > 0 && <PdfPage key={`${pageNumber}-${width}`} pdf={pdf} pageNumber={pageNumber} width={width} target={target} />}
    </div>
  </>
}

export default function PdfViewer({ target }: { target: ReadingTarget | null }) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (target && window.matchMedia('(max-width: 55rem)').matches) panel.current?.scrollIntoView({ block: 'start' })
  }, [target])
  return <aside className="reader panel" aria-label="原文核查阅读器" ref={panel}>
    <h2>原文核查</h2>
    {target ? <OpenedPdf key={target.paperId} target={target} />
      : <p className="reader-empty">点击左侧任意主张旁的「查看原文」或论文的「查看原文段落」即可在此定位原文</p>}
  </aside>
}
