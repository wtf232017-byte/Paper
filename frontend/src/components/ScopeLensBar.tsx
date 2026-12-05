interface Props {
  tags: string[]
  selectedScopes: string[]
  onChange: (scopes: string[]) => void
}

export default function ScopeLensBar({ tags, selectedScopes, onChange }: Props) {
  function toggle(tag: string) {
    onChange(selectedScopes.includes(tag)
      ? selectedScopes.filter(scope => scope !== tag)
      : [...selectedScopes, tag])
  }

  return (
    <section className="lens panel" aria-labelledby="lens-title">
      <div className="section-heading">
        <h2 id="lens-title">实验条件透镜</h2>
        <button className="secondary" disabled={!selectedScopes.length} onClick={() => onChange([])}>全部重置</button>
      </div>
      {tags.length > 0 ? <>
        <p className="hint">多选时，仅命中同时具备全部所选条件的主张。</p>
        <div className="chips">
          {tags.map(tag => (
            <button key={tag} className="chip" aria-pressed={selectedScopes.includes(tag)} onClick={() => toggle(tag)}>
              {tag}
            </button>
          ))}
        </div>
      </> : <p className="hint">暂无实验条件标签</p>}
    </section>
  )
}
