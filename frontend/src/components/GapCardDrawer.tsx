import { useEffect, useState } from 'react'
import { Download, Sparkles, Trash2 } from 'lucide-react'
import { deleteCard, downloadCard, generateDraft, saveCard } from '../api/gapCardApi'
import { errorMessage } from '../api/request'
import type { GapCard, GapDraft } from '../types/ai'
import { Drawer } from './ui/Overlay'

interface Props {
  workspaceId: number
  cards: GapCard[] | null
  listError: string
  reload: () => void
  selectedScopes: string[]
  /** 非 null 表示打开时即基于这些实验条件生成草稿。 */
  initialScopes: string[] | null
  onSaved: (card: GapCard) => void
  onDeleted: (id: number) => void
  onClose: () => void
}

const fields = [
  ['title', '卡片标题'],
  ['researchQuestion', '待验证研究问题'],
  ['scopeCondition', '限定适用范围'],
  ['relatedCitations', '相关引文页码'],
  ['suggestedDesign', '建议对照实验设计'],
] as const

const DECLARATION = '开题研究问题卡仅代表当前课题文献集留下的研究问题，不代表全领域综述结论。'

/** 开题研究问题卡工作室：生成草稿、编辑、存入课题库、导出 Markdown。 */
export function GapCardDrawer({ workspaceId, cards, listError, reload, selectedScopes, initialScopes, onSaved, onDeleted, onClose }: Props) {
  const [draft, setDraft] = useState<GapDraft | null>(null)
  const [id, setId] = useState<number | null>(null)
  const [busy, setBusy] = useState(initialScopes !== null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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
    setDraft({
      title: card.title,
      researchQuestion: card.researchQuestion,
      scopeCondition: card.scopeCondition,
      relatedCitations: card.relatedCitations,
      suggestedDesign: card.suggestedDesign,
    })
    setError('')
    setNotice('')
  }

  return (
    <Drawer title="开题研究问题卡" onClose={onClose} busy={busy}
      footer={(
        <>
          <p className="declaration">{DECLARATION}</p>
          <span className="spacer" />
          <button className="btn" disabled={busy} onClick={onClose}>关闭</button>
        </>
      )}>
      <section aria-label="课题库">
        <div className="section-bar">
          <h3>课题库{cards && ` · ${cards.length}`}</h3>
          <span className="spacer" />
          <button className="btn btn-sm" disabled={busy} onClick={() => run(async () => {
            const value = await generateDraft(workspaceId, selectedScopes)
            setDraft(value)
            setId(null)
          })}>
            <Sparkles />{selectedScopes.length ? '基于当前透镜生成草稿' : '自动生成草稿'}
          </button>
        </div>
        {listError
          ? (
            <p className="error-text" role="alert" style={{ marginTop: 8 }}>
              {listError} <button className="btn btn-sm" onClick={reload}>重新加载</button>
            </p>
          )
          : !cards
            ? <p className="hint" role="status" style={{ marginTop: 8 }}>正在加载开题卡…</p>
            : cards.length === 0
              ? <p className="hint" style={{ marginTop: 8 }}>当前课题还没有保存的开题卡。生成草稿后可存入课题库。</p>
              : (
                <ul className="gap-library" style={{ marginTop: 8 }}>
                  {cards.map(card => (
                    <li key={card.id}>
                      <button className="btn btn-ghost gap-card-title" disabled={busy} aria-pressed={id === card.id} onClick={() => edit(card)}>
                        {card.title}
                      </button>
                      <button className="btn btn-ghost btn-icon btn-sm" aria-label={`导出《${card.title}》为 Markdown`} disabled={busy}
                        onClick={() => run(() => downloadCard(card.id))}>
                        <Download />
                      </button>
                      <button className="btn btn-ghost btn-icon btn-sm btn-danger" aria-label={`删除《${card.title}》`} disabled={busy}
                        onClick={() => run(async () => {
                          await deleteCard(card.id)
                          onDeleted(card.id)
                          if (id === card.id) { setId(null); setDraft(null) }
                          setNotice('开题卡已删除')
                        })}>
                        <Trash2 />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
      </section>

      {draft && (
        <form className="gap-editor" aria-label="开题卡编辑" onSubmit={event => {
          event.preventDefault()
          void run(async () => {
            const saved = await saveCard(workspaceId, id, draft)
            edit(saved)
            onSaved(saved)
            setNotice('已保存到课题库')
          })
        }}>
          <h3>{id === null ? '新草稿' : '编辑开题卡'}</h3>
          {fields.map(([name, label]) => (
            <label className="field" key={name}>
              <span>{label}</span>
              {name === 'title'
                ? (
                  <input className="input" name={name} required disabled={busy} value={draft.title}
                    onChange={event => setDraft({ ...draft, title: event.target.value })} />
                )
                : (
                  <textarea className="textarea" name={name} rows={name === 'relatedCitations' ? 3 : 2} disabled={busy}
                    required={name === 'researchQuestion'} value={draft[name] ?? ''}
                    onChange={event => setDraft({ ...draft, [name]: event.target.value })} />
                )}
            </label>
          ))}
          <div className="inspector-actions">
            <button className="btn btn-primary" disabled={busy || cards === null || !draft.title.trim() || !draft.researchQuestion.trim()}>
              保存到课题库
            </button>
            {busy && <span className="hint" role="status">正在处理…</span>}
          </div>
        </form>
      )}
      {error && <p className="error-text" role="alert">{error}</p>}
      {notice && <p className="hint" role="status">{notice}</p>}
    </Drawer>
  )
}
