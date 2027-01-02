import { useEffect, useState } from 'react'
import { BookOpen, ChartColumn, House, Plus, Calculator, RotateCcw, Settings } from 'lucide-react'
import { Updater } from './update'
import { Health } from './health'
import { WhatsNew } from './whatsnew'
import { db } from './db'
import { localDate } from './dates'
import { useLive } from './useLive'
import { runAutoBackup } from './autoBackup'
import { toast, Toaster } from './toast'
import { Dashboard } from './dashboard'
import { Library, SubjectPage, TopicPage } from './library'
import { ProblemForm, ProblemPage } from './problem'
import { ConceptPage, Concepts, GapPage } from './study'
import { Practice, Review } from './review'
import { AmortizePage } from './amortize'
import { ToolsPage } from './tools'
import { ToolPage } from './toolPage'
import { ImportPage } from './importPage'
import { MockPage } from './mockPage'
import { TestBankPage } from './testBankPage'
import { PromptStudio } from './promptStudio'
import { JournalPage } from './journalPage'
import { HelpPage } from './help'
import { Checklist, Tutorial } from './onboarding'
import { PrintPage } from './print'
import { Progress } from './progress'
import { SettingsPage } from './settings'

const nav = [['home','Home',House],['library','Library',BookOpen],['review','Review',RotateCcw],['tools','Tools',Calculator],['progress','Progress',ChartColumn]] as const
const read = () => location.hash.slice(1) || 'home'

export default function App() {
  const [page, setPage] = useState(read)
  const [today, setToday] = useState(localDate)
  useEffect(() => {
    const onHash = () => setPage(read())
    addEventListener('hashchange', onHash)
    const timer = setInterval(() => setToday(localDate()), 30000)
    return () => { removeEventListener('hashchange', onHash); clearInterval(timer) }
  }, [])
  useEffect(() => {
    const go = () => { if (document.visibilityState === 'visible') runAutoBackup().then(made => { if (made) toast('Automatic backup saved.') }, e => toast(`Automatic backup failed: ${(e as Error).message}`, 'error')) }
    go(); document.addEventListener('visibilitychange', go)
    return () => document.removeEventListener('visibilitychange', go)
  }, [today])
  const failed = useLive(() => db.subjects.count()).error
  const [route, arg] = page.split('/')
  const tab = ['subject','topic','problem','edit','concepts','concept','gap','print','import'].includes(route) ? 'library' : route === 'mock' ? 'review' : route === 'amortize' || route === 'tool' || route === 'journal' || route === 'testbank' || route === 'prompts' ? 'tools' : route === 'practice' ? 'review' : route
  const due = useLive(() => db.problems.where('nextReviewDate').belowOrEqual(today).count(), [today]).data ?? 0
  const theme = useLive(async () => (await db.settings.get('theme'))?.value ?? 'dark').data
  useEffect(() => { if (theme) document.documentElement.classList.toggle('light', theme === 'light') }, [theme])

  const link = ([id, label, Icon]: (typeof nav)[number]) => (
    <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}
      className={`relative flex flex-col md:flex-row items-center gap-1 md:gap-3 flex-1 md:flex-none py-2 md:px-3 rounded-lg text-xs md:text-base ${tab === id ? 'text-indigo-400 font-semibold' : 'text-muted'}`}>
      <Icon size={22} />{label}
      {id === 'review' && due > 0 && <span className="absolute top-0 right-4 md:right-2 rounded-full bg-rose-600 text-white text-xs px-1.5">{due}</span>}
    </a>
  )
  const title = ({ log: 'Log New Problem', edit: 'Edit Problem', problem: 'Problem', subject: 'Subject', topic: 'Topic', settings: 'Settings', concepts: 'Concept Library', concept: 'Concept', gap: 'Learning gap', practice: 'Practice', amortize: 'Amortization Tool', tool: 'Accounting Tool', journal: 'Journal Entry Helper', import: 'Import from AI', mock: 'Mock Exam', testbank: 'Test Bank Maker', prompts: 'AI Prompt Studio', print: 'Print', help: 'Help Center' } as Record<string, string>)[route] ?? nav.find(n => n[0] === route)?.[1] ?? 'Home'

  return (
    <div className="min-h-dvh md:flex">
      <nav className="hidden md:flex w-56 flex-col gap-1 border-r border-line p-4">
        <strong className="mb-4 flex items-center gap-2"><img src="./icon-192.png" alt="" className="h-8 w-8 rounded-lg" />Accounote</strong>{nav.map(link)}
        <a href="#settings" className="mt-auto flex gap-3 px-3 py-2 text-muted"><Settings size={22} />Settings</a>
      </nav>
      <main className="mx-auto w-full max-w-2xl p-4 pb-40 pt-[calc(1rem+env(safe-area-inset-top))]">
        <header className="ruled mb-4 flex items-center justify-between">
          <h1 className="flex items-center gap-2 text-2xl font-bold">{route === 'home' && <img src="./icon-192.png" alt="" className="h-8 w-8 rounded-lg md:hidden" />}{route === 'home' ? 'Accounote' : title}</h1>
          <a href="#settings" aria-label="Settings" className="p-2 md:hidden"><Settings /></a>
        </header>
        {failed && <p role="alert" className="text-rose-500">Your data could not be opened. Do not clear site data. {failed}</p>}
        {route === 'home' && <div className="mb-3"><Checklist /></div>}
        {route === 'home' && <Dashboard today={today} />}
        {route === 'library' && <Library />}
        {route === 'subject' && <SubjectPage key={arg} id={arg} />}
        {route === 'topic' && <TopicPage key={arg} id={arg} />}
        {route === 'problem' && <ProblemPage key={arg} id={arg} />}
        {route === 'log' && <ProblemForm key={page} topicId={arg} />}
        {route === 'edit' && <ProblemForm key={arg} id={arg} />}
        {route === 'review' && <Review key={page} start={arg} />}
        {route === 'practice' && <Practice />}
        {route === 'concepts' && <Concepts key={arg} scope={arg} />}
        {route === 'concept' && <ConceptPage key={arg} id={arg} />}
        {route === 'gap' && <GapPage key={arg} id={arg} />}
        {route === 'amortize' && <AmortizePage key={arg} arg={arg} />}
        {route === 'tools' && <ToolsPage />}
        {route === 'import' && <ImportPage />}
        {route === 'mock' && <MockPage />}
        {route === 'testbank' && <TestBankPage />}
        {route === 'prompts' && <PromptStudio />}
        {route === 'journal' && <JournalPage />}
        {route === 'tool' && <ToolPage key={arg} id={arg} />}
        {route === 'print' && <PrintPage key={arg} scope={arg} />}
        {route === 'help' && <HelpPage />}
        {route === 'progress' && <Progress today={today} />}
        {route === 'settings' && <SettingsPage theme={theme ?? 'dark'} />}
      </main>
      {route !== 'log' && route !== 'edit' && route !== 'print' && route !== 'settings' && route !== 'amortize' && route !== 'tools' && route !== 'tool' && route !== 'import' && route !== 'mock' && route !== 'testbank' && route !== 'prompts' && route !== 'journal' && <a href="#log" className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-6 flex gap-2 rounded-full bg-indigo-600 px-5 py-3 font-semibold text-white shadow-lg"><Plus />Log Problem</a>}
      <nav className="md:hidden fixed inset-x-0 bottom-0 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)]">{nav.map(link)}</nav>
      <Toaster />
      <Tutorial />
      <Updater />
      <Health />
      <WhatsNew />
    </div>
  )
}
