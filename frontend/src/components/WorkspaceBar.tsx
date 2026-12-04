import { useEffect, useState, type FormEvent } from 'react'
import { createWorkspace, getWorkspaces, resetWorkspace } from '../api/workspaceApi'
import { errorMessage } from '../api/request'
import type { Workspace } from '../types/workspace'

interface Props {
  selected: Workspace | null
  onSelect: (workspace: Workspace | null) => void
  onReset: () => void
}

export default function WorkspaceBar({ selected, onSelect, onReset }: Props) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  async function loadWorkspaces(preferredId?: number) {
    setBusy(true)
    setError('')
    try {
      const list = await getWorkspaces()
      setWorkspaces(list)
      onSelect(list.find(item => item.id === preferredId) ?? list[0] ?? null)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { void loadWorkspaces() }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const created = await createWorkspace(String(fields.get('name')).trim(), String(fields.get('description')))
      setShowForm(false)
      setWorkspaces(list => [...list, created])
      onSelect(created)
      await loadWorkspaces(created.id)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    if (!selected) return
    setBusy(true)
    setError('')
    try {
      await resetWorkspace(selected.id)
      onReset()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="课题管理" className="workspace-bar">
      <div className="toolbar">
        <label>当前课题
          <select value={selected?.id ?? ''} disabled={busy || !workspaces.length}
            onChange={e => onSelect(workspaces.find(item => item.id === Number(e.target.value)) ?? null)}>
            {!workspaces.length && <option value="">{busy ? '正在加载课题...' : '暂无可选课题'}</option>}
            {workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button disabled={busy} aria-expanded={showForm} onClick={() => setShowForm(!showForm)}>新建课题</button>
        {selected?.isBuiltin === 1 && (
          <button className="secondary" disabled={busy} onClick={reset}>重置演示课题</button>
        )}
      </div>
      {showForm && (
        <form onSubmit={submit}>
          <label>课题名称<input name="name" required /></label>
          <label>简介<textarea name="description" rows={2} /></label>
          <button disabled={busy}>保存课题</button>
        </form>
      )}
      {error && <div className="error" role="alert">{error}
        <button className="secondary" disabled={busy} onClick={() => loadWorkspaces(selected?.id)}>刷新课题列表</button>
      </div>}
    </section>
  )
}
