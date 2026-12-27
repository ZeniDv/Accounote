const pages: [string, string[]][] = [
  ['What’s new in v1.2.0', ['Exam trap notes, related problems, difficulty before and after solving, session summaries, weak-topic recommendations, problem CSV export and printing.', 'Amortization Tool for notes, loans, bonds and leases, with CSV export and attaching to problems.', 'Automatic local backups with a restore preview, warnings before leaving unfinished work, and pop-up confirmations.', 'CPA Logbook is now Accounote. Your saved records stay in the same place.', 'Settings is arranged into five sections, with storage status and these information pages.',
    'Restore removes links to deleted items instead of rejecting a backup, and older 1.1 backups still restore.', 'Fixed: tags saved while half-typed, attempts recorded by a mis-tap, and topic moves without problems.']],
  ['Privacy Notice', ['Your problems, notes, images and settings are stored in this browser on your device. Accounote has no account, server, ads or analytics.',
    'The app is hosted on GitHub Pages, and GitHub may log visits to the site. Links to GitHub or Ko-fi open those sites, which have their own privacy policies.',
    'Backup ZIP files are not encrypted. Anyone with a copy can read them.']],
  ['Terms of Use', ['Accounote is a free personal study tool, provided as is and without warranty.', 'You are responsible for your content, for keeping backups, and for having the right to store any review material you copy into the app.',
    'Data can be lost, for example if browser data is cleared or a device fails.']],
  ['Educational Disclaimer', ['Accounote is for study only. It is not professional accounting, tax or legal advice.', 'It is not affiliated with or endorsed by the PRC or the Board of Accountancy.',
    'Check standards, tax rules, laws and computations against current official sources. Your progress figures do not predict an exam result.']],
]
export const Legal = () => <>{pages.map(([title, lines]) => <details key={title} className="border-t border-line pt-3 text-left">
  <summary>{title}</summary><div className="space-y-2 pt-2 text-sm text-muted">{lines.map(l => <p key={l}>{l}</p>)}</div></details>)}</>
