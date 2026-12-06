import { useEffect, useRef, useState } from 'react'
import { deleteCard, downloadCard, generateDraft, saveCard } from '../api/gapCardApi'
import { errorMessage } from '../api/request'
import type { GapCard, GapDraft } from '../types/ai'

interface Props {
  workspaceId: number
  cards: GapCard[] | null
  listError: string
  reload: () => void
  selectedScopes: string[]
  initialScopes: string[] | null
  onSaved: (card: GapCard) => void
  onDeleted: (id: number) => void
  onClose: () => void
}

const fields = [
  ['title', '卡片标题'], ['researchQuestion', '待验证研究问题'], ['scopeCondition', '限定适用范围'],
  ['relatedCitations', '相关引文页码'], ['suggestedDesign', '建议对照实验设计'],
] as const

export default function GapCardDrawer({ workspaceId, cards, listError, reload, selectedScopes,
  initialScopes, onSaved, onDeleted, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<GapDraft | null>(null)
  const [id, setId] = useState<number | null>(null)
  const [busy, setBusy] = useState(initialScopes !== null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  useEffect(() => {
    if (initialScopes === null) return
    let active = true
    generateDraft(workspaceId, initialScopes).then(value => { if (active) setDraft(value) })
      .catch(cause => { if (active) setError(errorMessage(cause)) })
      .finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [workspaceId, initialScopes])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setNotice('')
    try { await action() }
    catch (cause) { setError(errorMessage(cause)) }
    finally { setBusy(false) }
  }

  function edit(card: GapCard) {
    setId(card.id)
    setDraft({ title: card.title, researchQuestion: card.researchQuestion, scopeCondition: card.scopeCondition,
      relatedCitations: card.relatedCitations, suggestedDesign: card.suggestedDesign })
    setError('')
    setNotice('')
  }

  return <dialog ref={dialog} className="gap-drawer" aria-labelledby="gap-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <div className="drawer-heading section-heading"><h2 id="gap-title">开题研究问题卡</h2>
      <button className="secondary" disabled={busy} onClick={onClose}>关闭</button>
    </div>
    <div className="drawer-body">
      <div className="section-heading"><strong>课题库{cards && `（${cards.length}）`}</strong>
        <button disabled={busy} onClick={() => run(async () => {
          const value = await generateDraft(workspaceId, selectedScopes)
          setDraft(value)
          setId(null)
        })}>自动生成草稿</button>
      </div>
      {listError ? <p role="alert" className="error">{listError} <button className="secondary" onClick={reload}>重新加载</button></p>
        : !cards ? <p className="hint">正在加载开题卡…</p>
        : cards.length === 0 ? <p className="hint">当前课题还没有保存的开题卡。</p>
        : <ul className="gap-library">{cards.map(card => <li key={card.id}>
          <button className="card-title" disabled={busy} aria-pressed={id === card.id} onClick={() => edit(card)}>{card.title}</button>
          <button className="secondary" disabled={busy} onClick={() => run(() => downloadCard(card.id))}>导出 .md</button>
          <button className="delete" disabled={busy} onClick={() => run(async () => {
            await deleteCard(card.id)
            onDeleted(card.id)
            if (id === card.id) { setId(null); setDraft(null) }
            setNotice('开题卡已删除')
          })}>删除</button>
        </li>)}</ul>}
      {draft && <form aria-label="开题卡编辑" onSubmit={event => {
        event.preventDefault()
        void run(async () => {
          const saved = await saveCard(workspaceId, id, draft)
          edit(saved)
          onSaved(saved)
          setNotice('已保存到课题库')
        })
      }}>
        <h3>{id === null ? '新草稿' : '编辑开题卡'}</h3>
        {fields.map(([name, label]) => <label key={name}>{label}
          {name === 'title' ? <input name={name} required disabled={busy} value={draft.title}
            onChange={e => setDraft({ ...draft, title: e.target.value })} />
            : <textarea name={name} rows={name === 'relatedCitations' ? 3 : 2} disabled={busy}
              required={name === 'researchQuestion'} value={draft[name] ?? ''}
              onChange={e => setDraft({ ...draft, [name]: e.target.value })} />}
        </label>)}
        <button disabled={busy || cards === null || !draft.title.trim() || !draft.researchQuestion.trim()}>保存到课题库</button>
      </form>}
      {busy && <p className="hint" role="status">正在处理…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </div>
    <footer>声明：开题研究问题卡仅代表当前课题文献集留下的研究问题，不代表全领域综述结论。</footer>
  </dialog>
}
