import { ArrowRight, Target } from 'lucide-react'

interface Props {
  tags: string[]
  selectedScopes: string[]
  onChange: (scopes: string[]) => void
  hitPaperCount: number
  hitClaimCount: number
  onDraftGap: () => void
}

/** 实验条件透镜：多选取交集；孤证时展开「缺失对照证据格」。 */
export function ScopeLens({ tags, selectedScopes, onChange, hitPaperCount, hitClaimCount, onDraftGap }: Props) {
  function toggle(tag: string) {
    onChange(selectedScopes.includes(tag)
      ? selectedScopes.filter(scope => scope !== tag)
      : [...selectedScopes, tag])
  }
  const lonely = selectedScopes.length > 0 && hitPaperCount === 1

  return (
    <section className="lens" aria-label="实验条件透镜">
      <div className="lens-row">
        <span className="lens-label">实验条件</span>
        {tags.length === 0
          ? <span className="hint">暂无实验条件标签</span>
          : (
            <div className="lens-chips" role="group" aria-label="实验条件多选">
              {tags.map(tag => (
                <button key={tag} className="chip" aria-pressed={selectedScopes.includes(tag)} onClick={() => toggle(tag)}>
                  {tag}
                </button>
              ))}
            </div>
          )}
        <button className="btn btn-ghost btn-sm" disabled={!selectedScopes.length} onClick={() => onChange([])}>重置</button>
        <p className="lens-hit" role="status">
          命中 <b>{hitPaperCount}</b> 篇研究 / <b>{hitClaimCount}</b> 条主张
        </p>
      </div>
      <div className={`gap-reveal${lonely ? ' is-open' : ''}`}>
        <div>
          <div className="gap-banner" role="status" aria-hidden={!lonely}>
            <Target />
            <p className="gap-banner-text">
              <strong>缺失对照证据格（Missing Evidence Cell）</strong>
              当前实验条件下仅剩 1 项研究符合，原有表象矛盾已消解，尚缺乏同条件下的对照研究。
            </p>
            <button className="btn btn-primary" tabIndex={lonely ? 0 : -1} onClick={onDraftGap}>
              基于此空白生成开题卡 <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
