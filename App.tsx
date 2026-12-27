import { useEffect, useState } from 'react'
import { BookOpen, ChartColumn, House, Plus, RotateCcw, Settings } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { db } from './db/db'
import { localDate } from './lib/dates'
import { useLive } from './lib/useLive'

const nav = [['home','Home',House],['library','Library',BookOpen],['review','Review',RotateCcw],['progress','Progress',ChartColumn]] as const
const read = () => location.hash.slice(1) || 'home'

export default function App() {
  const [page, setPage] = useState(read)
  const [today, setToday] = useState(localDate)
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()
  useEffect(() => {
    const onHash = () => setPage(read())
    addEventListener('hashchange', onHash)
    const timer = setInterval(() => setToday(localDate()), 30000)
    return () => { removeEventListener('hashchange', onHash); clearInterval(timer) }
  }, [])
  const subjects = useLive(() => db.subjects.orderBy('order').toArray())
  const due = useLive(() => db.problems.where('nextReviewDate').belowOrEqual(today).count(), [today]).data ?? 0
  const theme = useLive(async () => (await db.settings.get('theme'))?.value ?? 'dark').data
  useEffect(() => { if (theme) document.documentElement.classList.toggle('light', theme === 'light') }, [theme])

  const link = ([id, label, Icon]: (typeof nav)[number]) => (
    <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}
      className={`relative flex flex-col md:flex-row items-center gap-1 md:gap-3 flex-1 md:flex-none py-2 md:px-3 rounded-lg text-xs md:text-base ${page === id ? 'text-indigo-400 font-semibold' : 'text-muted'}`}>
      <Icon size={22} />{label}
      {id === 'review' && due > 0 && <span className="absolute top-0 right-4 md:right-2 rounded-full bg-rose-600 text-white text-xs px-1.5">{due}</span>}
    </a>
  )
  const title = page === 'log' ? 'Log problem' : page === 'settings' ? 'Settings' : nav.find(n => n[0] === page)?.[1] ?? 'Home'
  const subjectList = (
    <ul className="divide-y divide-line rounded-xl bg-card border border-line">
      {subjects.data?.map(s => <li key={s.id} className="flex gap-3 p-4"><strong className="w-14 shrink-0">{s.code}</strong><span className="text-muted">{s.name}</span></li>)}
    </ul>
  )
  const notBuilt = (what: string) => <p className="text-muted">{what} is not built yet in this version.</p>

  return (
    <div className="min-h-dvh md:flex">
      <nav className="hidden md:flex w-56 flex-col gap-1 border-r border-line p-4">
        <strong className="mb-4">CPA Logbook</strong>{nav.map(link)}
        <a href="#settings" className="mt-auto flex gap-3 px-3 py-2 text-muted"><Settings size={22} />Settings</a>
      </nav>
      <main className="mx-auto w-full max-w-2xl p-4 pb-40 pt-[calc(1rem+env(safe-area-inset-top))]">
        <header className="ruled mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">{title}</h1>
          <a href="#settings" aria-label="Settings" className="p-2 md:hidden"><Settings /></a>
        </header>
        {subjects.error && <p role="alert" className="text-rose-500">Your data could not be opened. Do not clear site data. {subjects.error}</p>}
        {page === 'home' && <><p className="mb-4 text-muted">Your mistakes. Your progress. Your mastery.</p>{subjectList}</>}
        {page === 'library' && subjectList}
        {page === 'review' && <><p className="mb-2">{due} due today or overdue.</p>{notBuilt('Reviewing')}</>}
        {page === 'progress' && notBuilt('Progress tracking')}
        {page === 'log' && notBuilt('Problem entry')}
        {page === 'settings' && <button className="rounded-lg bg-indigo-600 px-4 py-3 text-white"
          onClick={() => db.settings.put({ key: 'theme', value: theme === 'light' ? 'dark' : 'light' })}>
          Use {theme === 'light' ? 'dark' : 'light'} theme</button>}
      </main>
      <a href="#log" className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-6 flex gap-2 rounded-full bg-indigo-600 px-5 py-3 font-semibold text-white shadow-lg"><Plus />Log Problem</a>
      <nav className="md:hidden fixed inset-x-0 bottom-0 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)]">{nav.map(link)}</nav>
      {needRefresh && <div role="status" className="fixed inset-x-4 top-4 z-10 flex items-center justify-between rounded-lg border border-line bg-card p-3">
        A new version is ready.<button className="font-semibold text-indigo-400" onClick={() => updateServiceWorker(true)}>Update now</button></div>}
    </div>
  )
}
