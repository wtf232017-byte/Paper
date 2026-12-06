import { useState, type FormEvent } from 'react'
import { Lock, Sparkles } from 'lucide-react'
import type { useAnalysisTask } from '../hooks/useAnalysisTask'
import type { Paper } from '../types/paper'
import { Drawer } from './ui/Overlay'

interface Props {
  papers: Paper[]
  task: ReturnType<typeof useAnalysisTask>
  onClose: () => void
}

/** AI 抽取与模型配置浮层。API Key 只存在于组件内存 state，发起请求后立即清空。 */
export function AnalysisDrawer({ papers, task, onClose }: Props) {
  const [baseUrl, setBaseUrl] = useState<string | null>(null)
  const [model, setModel] = useState<string | null>(null)
  const [apiKey, setApiKey] = useState('')
  const [picked, setPicked] = useState<number[] | null>(null)
  const { config, configError, error: taskError, busy, start } = task

  const selected = picked ?? papers.map(paper => paper.id)
  const partial = selected.length > 0 && selected.length < papers.length

  function toggle(id: number) {
    setPicked(selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id])
  }

  async function run(mock: boolean) {
    const ok = await start({
      mock,
      paperIds: partial ? selected : undefined,
      baseUrl: baseUrl ?? undefined,
      model: model ?? undefined,
      apiKey,
    })
    setApiKey('')
    if (ok) onClose()
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(false)
  }

  return (
    <Drawer title="AI 解析" subtitle="从 PDF 原文中抽取实证主张、校验证据定位，并构建关系图谱与分歧对账。" onClose={onClose} busy={busy}
      footer={(
        <>
          <span className="spacer" />
          <button className="btn" disabled={busy} onClick={onClose}>取消</button>
          <button className="btn" disabled={busy || selected.length === 0} onClick={() => void run(true)}>离线模拟演练（Mock）</button>
          <button className="btn btn-primary" type="submit" form="analysis-form" disabled={busy || selected.length === 0}>
            <Sparkles />{busy ? '正在启动…' : 'AI 自动抽取'}
          </button>
        </>
      )}>
      <form id="analysis-form" className="form-grid" onSubmit={submit}>
        <label className="field">
          <span>Base URL</span>
          <input className="input" type="url" value={baseUrl ?? config?.baseUrl ?? ''} placeholder="https://api.openai.com/v1"
            onChange={event => setBaseUrl(event.target.value)} />
        </label>
        <label className="field">
          <span>Model</span>
          <input className="input" value={model ?? config?.model ?? ''} placeholder="例如：gpt-4o-mini"
            onChange={event => setModel(event.target.value)} />
        </label>
        <label className="field">
          <span>API Key</span>
          <input className="input" type="password" autoComplete="off" value={apiKey} placeholder="仅用于本次请求"
            onChange={event => setApiKey(event.target.value)} />
        </label>
        <p className="secret-note">
          <Lock />
          <span>
            {config?.hasServerApiKey && '后端已配置默认密钥，留空即使用默认密钥。'}
            密钥只保存在当前页面的内存里，随请求发送给后端后立即清空，不写入本地存储、数据库或日志。
          </span>
        </p>
        {configError && <p className="error-text" role="alert">默认配置加载失败：{configError}</p>}
      </form>
      <section aria-label="解析范围">
        <div className="section-bar">
          <h3>解析范围</h3>
          <span className="spacer" />
          <span className="hint">已选 {selected.length} / {papers.length} 篇</span>
        </div>
        {papers.length === 0
          ? <p className="hint">当前课题没有论文，请先上传 PDF。</p>
          : (
            <div className="paper-scope" style={{ marginTop: 8 }}>
              {papers.map(paper => (
                <label className="check" key={paper.id}>
                  <input type="checkbox" checked={selected.includes(paper.id)} onChange={() => toggle(paper.id)} />
                  <span>{paper.title}{!paper.hasPdf && <span className="hint">（无 PDF）</span>}</span>
                </label>
              ))}
            </div>
          )}
        <p className="hint" style={{ marginTop: 8 }}>运行后进度会显示在顶栏胶囊里，不遮挡画布；可随时点开查看阶段与日志。</p>
      </section>
      {taskError && <p className="error-text" role="alert">{taskError}</p>}
    </Drawer>
  )
}
