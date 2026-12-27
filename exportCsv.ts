import type { Problem } from './types'
export function problemRows(problems: Problem[], names: Map<string, string>): (string | number)[][] {
  return [['Subject', 'Topic', 'Title', 'Question', 'My Answer', 'My Explanation', 'Correct Answer', 'Correct Explanation', 'Exam Trap', 'Takeaway', 'Error Type', 'Difficulty', 'Mastery', 'Attempts', 'Incorrect', 'Next Review'],
    ...problems.map(p => [names.get(p.subjectId) ?? '', names.get(p.topicId) ?? '', p.title, p.question, p.myAnswer, p.myExplanation, p.correctAnswer, p.correctExplanation,
      p.examTrap ?? '', p.takeaway, names.get(p.errorCategoryId ?? '') ?? '', p.difficulty ?? '', p.masteryStatus, p.totalAttempts, p.incorrectAttempts, p.nextReviewDate])]
}
