/** Add one entry at the top for each release, and bump "version" in package.json. */
export const releases: { version: string; items: string[] }[] = [
  { version: '1.11.0', items: ['AI Prompt Studio with three examination levels: copy, edit, duplicate or restore.'] },
  { version: '1.10.0', items: ['Test Bank Maker: preview, edit, check for duplicates and save test banks.', 'My Test Banks with search, rename, duplicate, download and delete.'] },
  { version: '1.9.0', items: ['Test Bank Maker, first step: check a question file for errors before using it.', 'Storage and backup support for test banks.'] },
  { version: '1.8.0', items: ['Take or upload photos and crop them when logging a problem.', 'Import mistakes from an AI reply, using three ready prompts.', 'Mock exams from your missed and unanswered problems, with their own history.'] },
  { version: '1.7.0', items: ['Financial ratios with comparative periods.', 'Bank reconciliation with book-side journal entries.', 'Journal entry helper: guided entries, a manual builder and practice exercises.'] },
  { version: '1.6.0', items: ['Irregular cash flow schedules with uneven dates, rate changes, interest-only rows and lump sums.', 'Solve for present value, payment, interest rate or payoff date.'] },
  { version: '1.5.0', items: ['Present and future value tool.', 'Depreciation tool with four methods and changes in estimate.', 'Bond yield to maturity from the issue price.', 'Lease direct costs, incentives and guaranteed residual payments.'] },
  { version: '1.4.0', items: ['New Tools tab with an Accounting Tools hub.', 'Learning Mode for amortization, with formulas, steps and journal entries.', 'Saved calculations update instead of duplicating, and unfinished inputs are kept.', 'Balloon and negative amortization warnings; bonds now require a market rate.'] },
  { version: '1.3.1', items: ['Safer saving when you leave a problem or concept note, with a message if something could not be saved.', 'Fixed possible errors when picking a learning gap topic and when refreshing an attachment image.', 'Tidied the PIN lock timer.'] },
  { version: '1.3.0', items: ['Updates now let you choose Update Now, Later or Backup First.', 'Check for updates from Settings.', 'A cleaner Settings screen with error categories and restore points tucked away.'] },
  { version: '1.2.0', items: ['CPA Logbook became Accounote.', 'Amortization Tool, automatic local backups, printing and CSV export.', 'Exam trap notes, related problems, Help Center, demo data and optional PIN lock.'] },
]
const newer = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }) > 0
/** Releases to announce once. Fresh installs see none; existing users without a stored version see the current one. */
export function releasesToShow(lastSeen: string | undefined, current: string, existingUser: boolean) {
  if (!lastSeen) return existingUser ? releases.filter(r => r.version === current) : []
  return releases.filter(r => newer(r.version, lastSeen) && !newer(r.version, current))
}
