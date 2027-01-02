import Dexie, { type EntityTable } from 'dexie'
import type * as T from './types'
import { defaultErrorCategories, defaultSubjects } from './seed'

export const db = new Dexie('cpa-logbook') as Dexie & {
  subjects: EntityTable<T.Subject,'id'>; topics: EntityTable<T.Topic,'id'>; problems: EntityTable<T.Problem,'id'>
  attachments: EntityTable<T.Attachment,'id'>; conceptNotes: EntityTable<T.ConceptNote,'id'>
  conceptCheckpoints: EntityTable<T.ConceptCheckpoint,'id'>; learningGaps: EntityTable<T.LearningGap,'id'>
  reviewRecords: EntityTable<T.ReviewRecord,'id'>; practiceSessions: EntityTable<T.PracticeSession,'id'>
  practiceAttempts: EntityTable<T.PracticeAttempt,'id'>
  autoBackups: EntityTable<T.AutoBackup,'id'>; schedules: EntityTable<T.SavedSchedule,'id'>; tags: EntityTable<T.Tag,'id'>
  testBanks: EntityTable<T.TestBank,'id'>; testBankSources: EntityTable<T.TestBankSource,'id'>; promptProfiles: EntityTable<T.PromptProfile,'id'>
  errorCategories: EntityTable<T.ErrorCategory,'id'>; settings: EntityTable<T.Setting,'key'>
}
// Schema changes: add version(2).stores(...).upgrade(...). Never edit version 1 or delete the database.
db.version(1).stores({
  subjects: 'id, order', topics: 'id, subjectId',
  problems: 'id, subjectId, topicId, attemptStatus, masteryStatus, nextReviewDate, createdAt, updatedAt, *tagIds, *conceptIds',
  attachments: 'id, problemId', conceptNotes: 'id, subjectId, topicId',
  conceptCheckpoints: 'id, conceptId, &[conceptId+number]', learningGaps: 'id, subjectId, topicId, problemId, conceptId, status',
  reviewRecords: 'id, problemId, localDate', practiceSessions: 'id, createdAt',
  practiceAttempts: 'id, sessionId, problemId', tags: 'id, &name', errorCategories: 'id, &name', settings: 'key',
})
// Version 2 only adds stores; version 1 data is left as it is.
db.version(2).stores({ autoBackups: 'id, createdAt', schedules: 'id, problemId' })
// Version 3 only adds Test Bank Maker stores. promptProfiles is used from v1.11.0.
db.version(3).stores({ testBanks: 'id, updatedAt, subject', testBankSources: 'id, bankId', promptProfiles: 'id' })
// Let a newer tab upgrade the database instead of being blocked by this one.
db.on('versionchange', () => { db.close(); dispatchEvent(new Event('db-stale')) })
db.on('blocked', () => { dispatchEvent(new Event('db-blocked')) })
db.on('populate', tx => {
  tx.table('subjects').bulkAdd(defaultSubjects)
  tx.table('errorCategories').bulkAdd(defaultErrorCategories)
})
