import { useState } from 'react'
import { articles } from './articles'
import { matches } from './search'
import { box, card } from './ui'

export function HelpPage() {
  const [q, setQ] = useState('')
  const found = articles.filter(([t, text]) => matches(t + ' ' + text, q))
  return <div className="space-y-3">
    <input aria-label="Search help" className={box} placeholder="Search help" value={q} onChange={e => setQ(e.target.value)} />
    {found.map(([title, text]) => <details key={title} className={card}><summary className="font-semibold">{title}</summary><p className="pt-2 text-muted">{text}</p></details>)}
    {!found.length && <p className="text-muted">No article matches. Try another word, or send feedback from Settings.</p>}
  </div>
}
