export type AttemptStatus = 'unattempted' | 'incorrect' | 'correct' | 'assisted'
export type MasteryStatus = 'Unattempted' | 'Learning' | 'Needs Review' | 'Mastered'
export type Rating = 'independent' | 'assisted' | 'wrong' | 'dont-understand'
export type Understanding = 'Not Started' | 'Partially Understood' | 'Understood' | 'Needs Clarification'
export type GapStatus = 'Not Started' | 'Learning' | 'Resolved'
interface Base { id: string; createdAt: string; updatedAt: string }
export interface Subject extends Base { code: string; name: string; order: number }
export interface Topic extends Base { subjectId: string; name: string; description: string }
export interface Problem extends Base {
  subjectId: string; topicId: string; title: string; question: string
  myAnswer: string; myExplanation: string; correctAnswer: string; correctExplanation: string
  errorCategoryId?: string; difficulty?: 'Easy' | 'Medium' | 'Hard'; confidence?: 'Low' | 'Medium' | 'High'
  source: string; takeaway: string; tagIds: string[]; conceptIds: string[]; favorite: boolean
  attemptStatus: AttemptStatus; masteryStatus: MasteryStatus
  streak: number; intervalIndex: number; nextReviewDate: string; lastReviewDate?: string; examTrap?: string; relatedIds?: string[]; choices?: string[]; unanswered?: boolean; lastMissDate?: string; masteredAt?: string // YYYY-MM-DD, local
  totalAttempts: number; independentSuccesses: number; assistedSuccesses: number; incorrectAttempts: number
}
export interface Attachment extends Base { problemId: string; blob: Blob; mimeType: string; size: number; width: number; height: number }
export interface ConceptNote extends Base { subjectId: string; topicId: string; name: string }
export interface ConceptCheckpoint extends Base { conceptId: string; number: number; answer: string; status: Understanding }
export interface LearningGap extends Base {
  subjectId: string; topicId: string; concept: string; unclear: string; missingPiece: string; studyNext: string
  problemId?: string; conceptId?: string; status: GapStatus
}
export interface ReviewRecord { id: string; problemId: string; rating: Rating; reviewedAt: string; localDate: string; countedTowardMastery: boolean; difficultyBefore?: string; difficultyAfter?: string; nextReviewDate: string }
export interface PracticeSession extends Base { problemIds: string[]; finishedAt?: string; mock?: { problemId: string; answer: string; correct: boolean }[] }
export interface PracticeAttempt { id: string; sessionId: string; problemId: string; answer: string; rating?: Rating; skipped: boolean; createdAt: string }
export interface Tag { id: string; name: string }
export interface ErrorCategory { id: string; name: string }
export interface Setting { key: 'theme' | 'examDate' | 'examLabel' | 'lastBackup' | 'autoSchedule' | 'autoKeep' | 'tutorialSeen' | 'checklist' | 'lastSeenAppVersion'; value: string }
export interface AutoBackup { id: string; createdAt: string; size: number; sha256: string; data: Uint8Array }
export interface SavedSchedule extends Base { problemId?: string; name: string; inputs: Record<string, string>; rows: Record<string, string | number>[]
  // Added in v1.4.0; older records do not have these.
  tool?: string; columns?: string[]; results?: string[]; explanation?: import('./explain').Explanation }
export interface TestBank extends Base { title: string; subject: string; format: number; data: import('./testbank').BankData }
export interface TestBankSource extends Base { bankId: string; text: string }
export interface PromptProfile extends Base { name: string; text: string }
