import JSZip from 'jszip'

export const SCHEMA = 3
export const TABLES = ['subjects','topics','problems','attachments','conceptNotes','conceptCheckpoints','learningGaps','reviewRecords','practiceSessions','practiceAttempts','tags','errorCategories','settings','schedules','testBanks','testBankSources','promptProfiles'] as const
export type Row = Record<string, any>
export type Data = Record<(typeof TABLES)[number], Row[]>

/** Optional links to deleted records are removed rather than making a whole backup unusable. Returns how many. */
export function dropDanglingLinks(data: Data) {
  const has = (t: keyof Data) => new Set(data[t].map(r => r.id))
  const tags = has('tags'), concepts = has('conceptNotes'), problems = has('problems'), errors = has('errorCategories')
  let removed = 0
  const keep = (list: string[], ids: Set<string>) => list.filter(x => ids.has(x) || !++removed)
  for (const p of data.problems) {
    if (p.relatedIds) p.relatedIds = keep(p.relatedIds, problems)
    p.tagIds = keep(p.tagIds, tags); p.conceptIds = keep(p.conceptIds, concepts)
    if (p.errorCategoryId && !errors.has(p.errorCategoryId)) { delete p.errorCategoryId; removed++ }
  }
  for (const s of data.practiceSessions) s.problemIds = keep(s.problemIds, problems)
  return removed
}

/** attachments carry `bytes`; they are written as separate files. */
export async function packBackup(data: Data) {
  const zip = new JSZip()
  const attachments = data.attachments.map(({ bytes, blob, ...a }) => {
    const file = `attachments/${a.id}.${a.mimeType === 'image/webp' ? 'webp' : 'jpg'}`
    zip.file(file, bytes, { compression: 'STORE' })
    return { ...a, file }
  })
  const counts = Object.fromEntries(TABLES.map(t => [t, data[t].length]))
  zip.file('manifest.json', JSON.stringify({ app: 'cpa-logbook', schemaVersion: SCHEMA, exportedAt: new Date().toISOString(), counts, data: { ...data, attachments } }))
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

/** Returns validated data or throws. Writes nothing. */
export async function readBackup(input: ArrayBuffer | Uint8Array) {
  let zip: JSZip, manifest: any
  try {
    zip = await JSZip.loadAsync(input, { checkCRC32: true })
    manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
  } catch { throw new Error('This file is damaged or is not a Accounote or CPA Logbook backup.') }
  if (manifest?.app !== 'cpa-logbook') throw new Error('This is not a Accounote or CPA Logbook backup.')
  if (![1, 2, SCHEMA].includes(manifest.schemaVersion)) throw new Error('This backup was made by a different data version.')
  const data = manifest.data as Data
  // Older backups lack newer stores: 1 has no schedules, 1 and 2 have no test banks.
  if (data && manifest.counts) {
    const added = manifest.schemaVersion === 1 ? ['schedules', 'testBanks', 'testBankSources', 'promptProfiles'] as const : manifest.schemaVersion === 2 ? ['testBanks', 'testBankSources', 'promptProfiles'] as const : []
    for (const t of added) { data[t] = []; manifest.counts[t] = 0 }
  }
  const ids = {} as Record<string, Set<string>>
  for (const t of TABLES) {
    const rows = data?.[t]
    if (!Array.isArray(rows) || rows.length !== manifest.counts?.[t]) throw new Error(`Backup is incomplete: ${t}.`)
    const keys = rows.map(r => r?.[t === 'settings' ? 'key' : 'id'])
    ids[t] = new Set(keys)
    if (keys.some(k => typeof k !== 'string' || !k) || ids[t].size !== keys.length) throw new Error(`Backup has bad or repeated records: ${t}.`)
  }
  const link = (from: keyof Data, field: string, to: keyof Data, optional = false) => {
    if (data[from].some(r => !(optional && !r[field]) && !ids[to].has(r[field]))) throw new Error(`Backup has a broken link: ${from}.${field}.`)
  }
  link('topics', 'subjectId', 'subjects'); link('problems', 'topicId', 'topics'); link('problems', 'subjectId', 'subjects')
  link('attachments', 'problemId', 'problems'); link('conceptNotes', 'topicId', 'topics'); link('conceptCheckpoints', 'conceptId', 'conceptNotes')
  link('learningGaps', 'topicId', 'topics'); link('learningGaps', 'problemId', 'problems', true); link('learningGaps', 'conceptId', 'conceptNotes', true)
  link('reviewRecords', 'problemId', 'problems'); link('practiceAttempts', 'sessionId', 'practiceSessions'); link('practiceAttempts', 'problemId', 'problems')
  link('schedules', 'problemId', 'problems', true)
  link('testBankSources', 'bankId', 'testBanks')
  if (data.testBanks.some(b => typeof b.title !== 'string' || !Array.isArray(b.data?.questions)) || data.testBankSources.some(x => typeof x.text !== 'string') || data.promptProfiles.some(x => typeof x.text !== 'string'))
    throw new Error('Backup has malformed test bank records.')
  if (data.schedules.some(s => typeof s.name !== 'string' || !Array.isArray(s.rows) || typeof s.inputs !== 'object')) throw new Error('Backup has malformed schedules.')
  const strings = ['title','question','myAnswer','myExplanation','correctAnswer','correctExplanation','nextReviewDate','createdAt','updatedAt','masteryStatus','attemptStatus']
  if (data.problems.some(p => strings.some(k => typeof p[k] !== 'string') || !Array.isArray(p.tagIds) || !Array.isArray(p.conceptIds)))
    throw new Error('Backup has malformed problem records.')
  const fields: Partial<Record<keyof Data, string[]>> = {
    subjects: ['code','name'], topics: ['name','description'], attachments: ['mimeType'], conceptNotes: ['name'], conceptCheckpoints: ['answer','status'],
    learningGaps: ['concept','unclear','missingPiece','studyNext','status'], reviewRecords: ['rating','localDate'], practiceAttempts: ['answer'],
    tags: ['name'], errorCategories: ['name'], settings: ['value'] }
  for (const t of TABLES) if (data[t].some(r => fields[t]?.some(k => typeof r[k] !== 'string'))) throw new Error(`Backup has malformed records: ${t}.`)
  if (data.conceptCheckpoints.some(c => typeof c.number !== 'number') || data.practiceSessions.some(s => !Array.isArray(s.problemIds)))
    throw new Error('Backup has malformed study records.')
  const topicSubject = new Map(data.topics.map(t => [t.id, t.subjectId]))
  if (data.problems.some(p => topicSubject.get(p.topicId) !== p.subjectId)) throw new Error('Backup has a broken link: problem subject.')
  dropDanglingLinks(data)
  for (const a of data.attachments) {
    const file = zip.file(String(a.file))
    if (!file) throw new Error('Backup is missing an image.')
    a.bytes = await file.async('uint8array')
    if (a.bytes.length !== a.size) throw new Error('A backup image is damaged.')
    delete a.file
  }
  return data
}
