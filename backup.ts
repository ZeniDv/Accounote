import JSZip from 'jszip'

export const SCHEMA = 1
export const TABLES = ['subjects','topics','problems','attachments','conceptNotes','conceptCheckpoints','learningGaps','reviewRecords','practiceSessions','practiceAttempts','tags','errorCategories','settings'] as const
export type Row = Record<string, any>
export type Data = Record<(typeof TABLES)[number], Row[]>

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
  } catch { throw new Error('This file is damaged or is not a CPA Logbook backup.') }
  if (manifest?.app !== 'cpa-logbook') throw new Error('This is not a CPA Logbook backup.')
  if (manifest.schemaVersion !== SCHEMA) throw new Error('This backup was made by a different data version.')
  const data = manifest.data as Data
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
  const strings = ['title','question','myAnswer','myExplanation','correctAnswer','correctExplanation','nextReviewDate','createdAt','updatedAt','masteryStatus','attemptStatus']
  if (data.problems.some(p => strings.some(k => typeof p[k] !== 'string') || !Array.isArray(p.tagIds) || !Array.isArray(p.conceptIds)))
    throw new Error('Backup has malformed problem records.')
  for (const a of data.attachments) {
    const file = zip.file(String(a.file))
    if (!file) throw new Error('Backup is missing an image.')
    a.bytes = await file.async('uint8array')
    if (a.bytes.length !== a.size) throw new Error('A backup image is damaged.')
    delete a.file
  }
  return data
}
