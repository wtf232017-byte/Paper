import { useEffect, useState } from 'react'
import { getPapers } from './api/paperApi'
import type { Paper } from './types/paper'
import './App.css'

export default function App() {
  const [papers, setPapers] = useState<Paper[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadPapers() {
    setLoading(true)
    setError('')
    try {
      setPapers(await getPapers())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法完成请求')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPapers()
  }, [])

  return (
    <main>
      <header>
        <h1>AI 编程效率分歧案：Peng 2023 vs METR 2025</h1>
        <button onClick={loadPapers} disabled={loading}>刷新论文列表</button>
      </header>
      {loading && <p role="status">正在加载论文列表...</p>}
      {error && <p className="error" role="alert">论文列表加载失败（{error}）</p>}
      {!loading && !error && (
        <section className="papers" aria-label="论文列表">
          {papers.map(paper => (
            <article key={paper.id}>
              <p className="citation">{paper.authors} · {paper.year}</p>
              <h2 lang="en">{paper.title}</h2>
              <p className="summary">{paper.summary}</p>
            </article>
          ))}
        </section>
      )}
    </main>
  )
}
