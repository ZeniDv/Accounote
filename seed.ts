const at = '2026-01-01T00:00:00.000Z'
export const defaultSubjects = [
  ['FAR','Financial Accounting and Reporting'], ['AFAR','Advanced Financial Accounting and Reporting'],
  ['AUD','Auditing'], ['TAX','Taxation'], ['RFBT','Regulatory Framework for Business Transactions'],
  ['MAS','Management Advisory Services'],
].map(([code, name], order) => ({ id: `subject-${code.toLowerCase()}`, code, name, order, createdAt: at, updatedAt: at }))
export const defaultErrorCategories = ['Knowledge Gap','Concept Misunderstanding','Application Error','Carelessness']
  .map(name => ({ id: `error-${name.toLowerCase().replace(/ /g, '-')}`, name }))
