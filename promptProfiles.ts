// The three examination profiles. Their wording is the owner's original: edit with care.
export interface Profile { id: string; name: string; text: string }
export const builtIns: Profile[] = [
{ id: 'builtin-level1', name: 'Level 1 — Hard Undergraduate (CFE-Style)', text: `LEVEL 1 — Hard Undergraduate (CFE-Style)

SETTINGS
· Difficulty: hard end of undergraduate, like a tough final.
· Difficulty split: 15% Easy / 55% Moderate / 30% Hard.
· Easy (1 step); Moderate (2 steps, or a real distinction between similar concepts); Hard (3+ steps, or two rules combined, or one condition/exception that changes the answer).
· Cognitive: at least 60% Apply/Analyze; pure recall at most 15%.
· Suggested pace: 1.5–2 minutes per item (state in instructions).
· Difficulty must come from reasoning — never from vague wording, trivia, or trick phrasing.

FORMAT MIX (total 100%)
· 10% Direct single-concept items
· 30% Statement items (I, II, III; occasionally IV)
· 30% Situational concept + statements (2–4 sentence case + 3 statements)
· 20% Situational computation + statements (short case + amounts/factors + 3 statements, some verifying computed figures)
· 10% Standalone computation items (single numeric answer)

COMPUTATION RULES
· 2 to 5 steps per problem.
· At least one-third of computation items combine two concepts.
· One unneeded detail per case.
· ~20% of computation items chained ("Using the same information in Item X...").
· Distractors are results of specific errors and sit close to the correct value.

CASE FORMAT
· Multiple amounts/dates/parties: markdown table or simple list. No images or charts.
· Journal-entry choices: debit/credit lines.
· If subject is not quantitative, replace with situational application cases, same format.` },
{ id: 'builtin-level2', name: 'Level 2 — CFE Practice', text: `LEVEL 2 — CFE Practice

SETTINGS
· Purpose: practice CFE format, pacing, and reading.
· Difficulty split: 15% Easy / 55% Moderate / 30% Hard.
· Easy (1 step); Moderate (2 steps, or distinguishing similar rules); Hard (3 steps, combined rules, or a deciding condition/exception).
· Cognitive: at least 60% Apply/Analyze; at most 10% pure recall.
· Suggested pace: 1.5–2 minutes per item (state in instructions).

FORMAT MIX (total 100%)
· 10% Direct single-concept items
· 30% Statement items (I–III, occasionally IV)
· 30% Situational concept + statements (3–5 sentence case + rule-application statements)
· 20% Situational computation + statements (short case + data/factors + 3 statements verifying computed figures, 1–3 steps)
· 10% Standalone computation (single numeric answer)

CASE RULES
· ~20% of situational cases are longer (6–8 sentences).
· Exactly one unneeded detail per case.
· Multiple amounts/dates/parties: markdown table or text timeline. No images.
· ~20% of computation items chained.
· If sources lack numbers, use dates, votes, percentages, or counts; if none exist, use situational application cases.` },
{ id: 'builtin-level3', name: 'Level 3 — Board / Licensure Mock', text: `LEVEL 3 — Board / Licensure Mock

SETTINGS
· Purpose: train analysis under complexity — long cases, illustrations, buried details.
· Licensure-style wording, integrated topics.
· Difficulty split: 10% Easy / 40% Moderate / 50% Hard.
· Easy: one rule, but facts must be picked out of a long case.
· Moderate: two rules, or a timeline to work through.
· Hard: 3+ steps, two topics in one case, or an exception hidden in details.
· Cognitive: at least 80% Apply/Analyze. No pure recall.
· Suggested pace: about 3 minutes per item (state in instructions).

FORMAT MIX (total 100%)
· 50% Long case + 3 or 4 statements
· 25% Case + computation (3–5 steps) with table or timeline; statements verify computed figures or the item asks for one numeric answer
· 15% Two-topic cases (one case, rules from two topics)
· 10% Exception-focused items ("Which statement is incorrect?" or statements built on exceptions)

CASE DESIGN
· Each case: 150–250 words, several parties, dates, amounts.
· About one-third of facts are noise — related and plausible, but not needed.
· Every fact needed to answer must appear in the case.
· Illustrations in text: tables, timelines, ownership lists, arrows (A -> B). No images.
· ~30% of items belong to shared-case sets ("Case for Items 21–23"); each item in the set tests different facts.
· Each statement depends on a DIFFERENT fact in the case. No keyword-matching or logic-alone answers.

NUMBER RULES
· False figures come from one specific error and sit within about 10% of the correct figure.

WORDING
· About 60% of statements use one or two wording devices.

SUPPORTED WORDING DEVICES (editable)
· Qualifiers: "only", "always", "never".
· Exceptions: "except".
· Conditions: "unless".
· Reworded rules: the same rule stated in different words from the source.
Use these to test careful reasoning and application. Never use them to create trick questions or ambiguous wording: every statement must have one clearly defensible truth value.` },
]

/** Added to every prompt when copied, so edits to a profile cannot break importing. */
export const example = { accounoteTestBank: 1, title: 'FAR Practice', subject: 'FAR', duration: 10, instructions: 'Choose the best answer.',
  cases: [{ id: 'C1', title: 'Case for Items 1–2', text: 'A company bought equipment on January 1.', tables: [{ title: 'Facts', columns: ['Item', 'Amount'], rows: [['Cost', '₱100,000'], ['Residual value', '₱10,000'], ['Useful life', '5 years']] }] }],
  questions: [
    { id: 'Q1', number: 1, topic: 'PPE', type: 'computational', difficulty: 'easy', cognitive: 'Apply', caseId: 'C1', text: 'What is the **annual** straight-line depreciation?', choices: ['₱18,000', '₱20,000', '₱22,000', '₱16,000'], answer: 'A', explanation: 'Depreciable amount over useful life.', solution: '(100,000 − 10,000) ÷ 5 = 18,000', formula: '(Cost − Residual value) ÷ Life', reference: 'PAS 16' },
    { id: 'Q2', number: 2, topic: 'PPE', type: 'situational', difficulty: 'moderate', cognitive: 'Analyze', caseId: 'C1', text: 'Which statements are correct?', statements: ['The depreciable amount is ₱90,000.', 'Residual value is __never__ reviewed.'], choices: ['I only', 'II only', 'I and II', 'Neither I nor II'], answer: 'A', explanation: 'I is correct. II is wrong: PAS 16 requires review at least at each year end.' },
  ] }
export const outputRules = `ACCOUNOTE OUTPUT REQUIREMENT
This controls only how you deliver the questions. It does not relax any rule above.
1. Reply with one valid JSON object only. No Markdown fences, no text before or after it.
2. Follow exactly the structure of the example below. "accounoteTestBank" is 1.
3. Every question has a unique "id" and a "number". Numbering is continuous.
4. "type" is one of: multiple-choice, true-false, identification, enumeration, computational, essay, short-answer, statement, situational.
5. "difficulty" is easy, moderate or hard. "cognitive" is the level, such as Recall, Apply or Analyze. Do not write either inside the question text.
6. "choices" lists the choice texts without letters. "answer" is the correct letter. For true-false use true or false; for enumeration use a list.
7. Statement items put each statement in "statements", without Roman numerals. The choices refer to them as I, II, III.
8. Give an "explanation" for every question, and "solution" and "formula" whenever there is a computation.
9. Where the instructions above say markdown table, table, timeline or list of amounts, use the "tables" field (columns and rows) instead of Markdown.
10. Shared cases go in "cases" once; each related question has the matching "caseId". Keep those questions next to each other.
11. Journal-entry choices use separate lines such as "Dr. Cash 100\\nCr. Sales 100".
12. Emphasis: **bold**, __underline__, *italic*. No HTML.
13. Include every fact needed to answer. Never invent missing source information; if the sources are not enough, make fewer questions and say why in "description".
14. Keep the requested number of questions and the difficulty split.

EXAMPLE
${JSON.stringify(example)}`

export interface Request { subject: string; count: string; coverage: string; start: string }
export function composePrompt(text: string, r: Request) {
  const wanted = [r.subject.trim() && `Subject: ${r.subject.trim()}`, r.count.trim() && `Number of questions: exactly ${r.count.trim()}`,
    Number(r.start) > 1 && `Number the questions starting at ${Number(r.start)}.`, r.coverage.trim() && `Coverage: ${r.coverage.trim()}`].filter(Boolean)
  return [text.trim(), wanted.length ? `THIS REQUEST\n${wanted.join('\n')}\nBase the questions on the source material I attach or paste.` : 'Base the questions on the source material I attach or paste. If I have not said how many questions I want, ask me first.', outputRules].join('\n\n')
}
/** Built-ins with any saved edits applied, then the person's own copies. */
export function mergeProfiles(saved: Profile[]) {
  const map = new Map(saved.map(p => [p.id, p]))
  return [...builtIns.map(b => ({ ...b, ...(map.get(b.id) && { text: map.get(b.id)!.text }), builtIn: true, edited: map.has(b.id) })),
    ...saved.filter(p => !builtIns.some(b => b.id === p.id)).map(p => ({ ...p, builtIn: false, edited: false }))]
}
