export const meta = {
  name: 'issues',
  description: 'Задачи GitHub по коду: каждую делает строитель и независимо принимает приёмщик, не больше двух сразу',
  whenToUse: 'Список готовых к работе задач по коду, не моделей. args: [{issue: 57, tree: "/полный/путь/worktree", small: true}]. Ветки и worktree создать заранее, small запускает Sonnet.',
  phases: [{ title: 'Работа' }, { title: 'Приёмка' }],
}

const jobs = (Array.isArray(args) ? args : [args]).filter(Boolean)
if (!jobs.length || jobs.some(j => !j.issue || !j.tree)) throw new Error('Нужно args: [{issue, tree, small, note}]')
const CRITERIA = { type: 'array', items: { type: 'object', required: ['text', 'state', 'proof'], properties: { text: { type: 'string' }, state: { enum: ['да', 'нет', 'не проверено'] }, proof: { type: 'string' } } } }
const REPORT = { type: 'object', required: ['summary', 'commits', 'criteria', 'doubts'], properties: { summary: { type: 'string' }, commits: { type: 'array', items: { type: 'string' } }, criteria: CRITERIA, doubts: { type: 'array', items: { type: 'string' } } } }
const VERDICT = { type: 'object', required: ['accepted', 'criteria', 'problems'], properties: { accepted: { type: 'boolean' }, criteria: CRITERIA, problems: { type: 'array', items: { type: 'string' } } } }

async function one(job) {
  let [report, verdict] = [null, null]
  for (let round = 0; round < 3; round++) {
    const again = verdict ? `\n\nПриёмщик вернул работу: ${JSON.stringify(verdict.problems)}\nНевыполненные критерии: ${JSON.stringify(verdict.criteria.filter(c => c.state !== 'да'))}` : ''
    report = await agent(`Сделай задачу №${job.issue}. Твоя папка: ${job.tree}, ветка в ней уже есть. ${job.note ?? ''}${again}`, { agentType: 'builder', label: `№${job.issue}${round ? `, доработка ${round}` : ''}`, phase: 'Работа', schema: REPORT, ...(job.small && round < 2 ? { model: 'sonnet' } : {}) })
    if (!report) break
    verdict = await agent(`Прими задачу №${job.issue} в папке ${job.tree}. Проверь каждый критерий сам и прочитай изменения: git diff main...HEAD. Отчёт строителя, которому нельзя верить на слово:\n${JSON.stringify(report)}`, { agentType: 'inspector', label: `приёмка №${job.issue}`, phase: 'Приёмка', schema: VERDICT })
    if (!verdict || verdict.accepted) break
    log(`№${job.issue}: вернули на доработку, проблем ${verdict.problems.length}`)
  }
  return { issue: job.issue, accepted: !!verdict?.accepted, report, verdict }
}

// Two at a time is what the computer can take.
const results = []
let next = 0
await parallel([0, 1].map(() => async () => { while (next < jobs.length) { const i = next++; results[i] = await one(jobs[i]) } }))
return results
