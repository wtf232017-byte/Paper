import { useState, type FormEvent } from 'react'
import { uploadPdf } from '../api/paperApi'
import { errorMessage } from '../api/request'

export default function PdfUploadButton({ workspaceId, onUploaded }: { workspaceId: number; onUploaded: () => void }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const { paper, spanCount } = await uploadPdf(workspaceId, data)
      setMessage(`《${paper.title}》已解析 ${spanCount} 个段落。${spanCount === 0 ? '未提取到可选中文本（可能为扫描版 PDF），标记为待核查' : ''}`)
      setOpen(false)
      onUploaded()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="paper-form">
      <button aria-expanded={open} disabled={busy} onClick={() => setOpen(!open)}>上传 PDF 论文</button>
      {open && <form onSubmit={submit}>
        <label>PDF 文件<input type="file" name="file" accept=".pdf,application/pdf" required /></label>
        <label>论文标题（可选）<input name="title" /></label>
        <div className="form-row">
          <label>作者（可选）<input name="authors" /></label>
          <label>年份（可选）<input name="year" type="number" min="1" /></label>
        </div>
        <label>摘要（可选）<textarea name="summary" rows={2} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy}>{busy ? '正在上传并解析...' : '上传并解析'}</button>
      </form>}
      {message && <p role="status" className="hint">{message}</p>}
    </div>
  )
}
