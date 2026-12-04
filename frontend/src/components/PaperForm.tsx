import { useState, type FormEvent } from 'react'
import { createPaper } from '../api/paperApi'
import { errorMessage } from '../api/request'

interface Props {
  workspaceId: number
  onCreated: () => void
}

export default function PaperForm({ workspaceId, onCreated }: Props) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setSaving(true)
    setError('')
    try {
      await createPaper({
        workspaceId,
        title: String(fields.get('title')).trim(),
        authors: String(fields.get('authors')).trim(),
        year: Number(fields.get('year')),
        summary: String(fields.get('summary')),
      })
      setOpen(false)
      onCreated()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="paper-form">
      <button disabled={saving} aria-expanded={open} onClick={() => setOpen(!open)}>新增论文</button>
      {open && (
        <form onSubmit={submit}>
          <label>论文标题<input name="title" required /></label>
          <div className="form-row">
            <label>作者<input name="authors" required /></label>
            <label>年份<input name="year" type="number" min="1" step="1" required /></label>
          </div>
          <label>摘要<textarea name="summary" rows={3} /></label>
          {error && <p role="alert" className="error">{error}</p>}
          <button disabled={saving}>保存论文</button>
        </form>
      )}
    </div>
  )
}
