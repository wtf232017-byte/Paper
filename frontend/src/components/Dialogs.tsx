import { useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react'
import { FileUp } from 'lucide-react'
import { createPaper, uploadPdf } from '../api/paperApi'
import { errorMessage } from '../api/request'
import { Modal } from './ui/Overlay'
import { useToast } from './ui/Toast'

interface UploadProps {
  workspaceId: number
  onClose: () => void
  onUploaded: () => void
}

/** 上传 PDF：拖拽上传区 + 可选题录信息；不再长期占据主页面。 */
export function UploadDialog({ workspaceId, onClose, onUploaded }: UploadProps) {
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function pick(files: FileList | null) {
    const next = files?.[0]
    if (next) {
      setFile(next)
      setError('')
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setOver(false)
    pick(event.dataTransfer.files)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      input.current?.click()
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file) {
      setError('请先选择 PDF 文件')
      return
    }
    const data = new FormData(event.currentTarget)
    for (const name of ['title', 'authors', 'year', 'summary']) {
      const value = data.get(name)
      if (typeof value === 'string' && value.trim() === '') data.delete(name)
    }
    data.set('file', file)
    setBusy(true)
    setError('')
    try {
      const { paper, spanCount } = await uploadPdf(workspaceId, data)
      toast({
        kind: spanCount > 0 ? 'success' : 'info',
        title: `《${paper.title}》已上传`,
        detail: spanCount > 0 ? `已解析 ${spanCount} 个原文段落` : '未提取到可选中文本（可能为扫描版 PDF），标记为待核查',
      })
      onUploaded()
      onClose()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="上传 PDF 论文" subtitle="上传后自动切分原文段落，供证据定位与 AI 抽取使用。" onClose={onClose} busy={busy}
      footer={(
        <>
          <span className="spacer" />
          <button className="btn" disabled={busy} onClick={onClose}>取消</button>
          <button className="btn btn-primary" type="submit" form="upload-form" disabled={busy || !file}>
            {busy ? '正在上传并解析…' : '上传并解析'}
          </button>
        </>
      )}>
      <form id="upload-form" className="form-grid" onSubmit={submit}>
        <div className={`dropzone${over ? ' is-over' : ''}`} role="button" tabIndex={0} aria-label="选择或拖入 PDF 文件"
          onClick={() => input.current?.click()} onKeyDown={onKeyDown}
          onDragOver={event => { event.preventDefault(); setOver(true) }}
          onDragLeave={() => setOver(false)} onDrop={onDrop}>
          <FileUp />
          {file
            ? <span className="dropzone-file">{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</span>
            : <strong>点击选择，或把 PDF 拖到这里</strong>}
          <span className="dropzone-sub">仅支持 PDF；可继续填写下方题录信息</span>
          <input ref={input} type="file" accept=".pdf,application/pdf" hidden
            onChange={event => { pick(event.target.files); event.target.value = '' }} />
        </div>
        <label className="field">
          <span>论文标题（可选）</span>
          <input className="input" name="title" placeholder="缺省使用文件名" />
        </label>
        <div className="form-row">
          <label className="field">
            <span>作者（可选）</span>
            <input className="input" name="authors" placeholder="例如：Peng et al." />
          </label>
          <label className="field">
            <span>年份（可选）</span>
            <input className="input" name="year" type="number" min="1" step="1" placeholder="例如：2023" />
          </label>
        </div>
        <label className="field">
          <span>摘要（可选）</span>
          <textarea className="textarea" name="summary" rows={2} />
        </label>
        {error && <p className="error-text" role="alert">{error}</p>}
      </form>
    </Modal>
  )
}

interface PaperProps {
  workspaceId: number
  onClose: () => void
  onCreated: () => void
}

/** 手动新增论文（题录信息）。 */
export function PaperDialog({ workspaceId, onClose, onCreated }: PaperProps) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const paper = await createPaper({
        workspaceId,
        title: String(fields.get('title')).trim(),
        authors: String(fields.get('authors')).trim(),
        year: Number(fields.get('year')),
        summary: String(fields.get('summary')),
      })
      toast({ kind: 'success', title: `已新增《${paper.title}》` })
      onCreated()
      onClose()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="手动新增论文" subtitle="只录入题录信息；需要原文定位时请改用上传 PDF。" onClose={onClose} busy={busy}
      footer={(
        <>
          <span className="spacer" />
          <button className="btn" disabled={busy} onClick={onClose}>取消</button>
          <button className="btn btn-primary" type="submit" form="paper-form" disabled={busy}>保存论文</button>
        </>
      )}>
      <form id="paper-form" className="form-grid" onSubmit={submit}>
        <label className="field">
          <span>论文标题</span>
          <input className="input" name="title" required />
        </label>
        <div className="form-row">
          <label className="field">
            <span>作者</span>
            <input className="input" name="authors" required placeholder="例如：Peng et al." />
          </label>
          <label className="field">
            <span>年份</span>
            <input className="input" name="year" type="number" min="1" step="1" required placeholder="例如：2023" />
          </label>
        </div>
        <label className="field">
          <span>摘要</span>
          <textarea className="textarea" name="summary" rows={3} />
        </label>
        {error && <p className="error-text" role="alert">{error}</p>}
      </form>
    </Modal>
  )
}

interface WorkspaceProps {
  onClose: () => void
  onCreate: (name: string, description: string) => Promise<void>
}

export function NewWorkspaceDialog({ onClose, onCreate }: WorkspaceProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await onCreate(String(fields.get('name')).trim(), String(fields.get('description')).trim())
      onClose()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="新建课题" subtitle="每个课题拥有独立的文献集、关系图谱与开题卡。" onClose={onClose} busy={busy}
      footer={(
        <>
          <span className="spacer" />
          <button className="btn" disabled={busy} onClick={onClose}>取消</button>
          <button className="btn btn-primary" type="submit" form="workspace-form" disabled={busy}>创建课题</button>
        </>
      )}>
      <form id="workspace-form" className="form-grid" onSubmit={submit}>
        <label className="field">
          <span>课题名称</span>
          <input className="input" name="name" required placeholder="例如：AI 编程效率分歧案" />
        </label>
        <label className="field">
          <span>简介</span>
          <textarea className="textarea" name="description" rows={2} />
        </label>
        {error && <p className="error-text" role="alert">{error}</p>}
      </form>
    </Modal>
  )
}

interface ConfirmProps {
  name: string
  onClose: () => void
  onConfirm: () => Promise<void>
}

/** 内置课题重置：会清空人工修订与新增内容，需要二次确认。 */
export function ConfirmResetDialog({ name, onClose, onConfirm }: ConfirmProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="重置内置课题" onClose={onClose} busy={busy}
      footer={(
        <>
          <span className="spacer" />
          <button className="btn" disabled={busy} onClick={onClose}>取消</button>
          <button className="btn btn-danger" disabled={busy} onClick={confirm}>{busy ? '正在重置…' : '确认重置'}</button>
        </>
      )}>
      <p>「{name}」将恢复到内置的初始演示数据：新增论文、主张、人工修订与开题卡都会被清空。此操作不可撤销。</p>
      {error && <p className="error-text" role="alert">{error}</p>}
    </Modal>
  )
}
