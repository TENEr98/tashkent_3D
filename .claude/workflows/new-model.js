export const meta = {
  name: 'new-model',
  description: 'Модель по задаче GitHub: разведка, замер и сборка, независимая приёмка, до двух доработок',
  whenToUse: 'Кузов машины, салон, станция метро, здание. args: {issue: 299, tree: "/полный/путь/worktree", note: "что важно"} или список таких. Ветку и worktree создать заранее.',
  phases: [{ title: 'Разведка' }, { title: 'Модель' }, { title: 'Приёмка' }],
}

const jobs = (Array.isArray(args) ? args : [args]).filter(Boolean)
if (!jobs.length || jobs.some(j => !j.issue || !j.tree)) throw new Error('Нужно args: {issue, tree, note} или список таких')

const CRITERIA = { type: 'array', items: { type: 'object', required: ['text', 'state', 'proof'], properties: { text: { type: 'string' }, state: { enum: ['да', 'нет', 'не проверено'] }, proof: { type: 'string' } } } }
const REPORT = { type: 'object', required: ['summary', 'commit', 'sheets', 'criteria', 'doubts'], properties: { summary: { type: 'string' }, commit: { type: 'string' }, sheets: { type: 'array', items: { type: 'string' } }, criteria: CRITERIA, doubts: { type: 'array', items: { type: 'string' } } } }
const VERDICT = { type: 'object', required: ['accepted', 'criteria', 'problems', 'sheets'], properties: { accepted: { type: 'boolean' }, criteria: CRITERIA, sheets: { type: 'array', items: { type: 'string' } }, problems: { type: 'array', items: { type: 'object', required: ['where', 'what', 'how'], properties: { where: { type: 'string' }, what: { type: 'string' }, how: { type: 'string' } } } } } }

const scout = job => agent(`Задача №${job.issue} проекта: прочитай её (gh issue view ${job.issue}, выполняй из папки ${job.tree}). Собери всё, что нужно мастеру модели: размеры с источниками, ответы на раздел «Что проверить», фотографии для сверки в .studio/refs главной папки, если их там ещё нет. ${job.note ?? ''}`, { agentType: 'scout', label: `разведка №${job.issue}`, phase: 'Разведка' })

// Blender is one, so models are made one after another; the next one is scouted meanwhile. Never more than two agents at once.
const results = []
let ahead = scout(jobs[0])
for (const [i, job] of jobs.entries()) {
  const facts = await ahead
  ahead = jobs[i + 1] ? scout(jobs[i + 1]) : null
  let [report, verdict] = [null, null]
  for (let round = 0; round < 3; round++) {
    const again = verdict ? `\n\nПриёмщик вернул работу. Исправь именно это, остальное не ломай:\n${JSON.stringify(verdict.problems)}\nНевыполненные критерии: ${JSON.stringify(verdict.criteria.filter(c => c.state !== 'да'))}` : ''
    report = await agent(`Сделай модель по задаче №${job.issue}. Твоя папка: ${job.tree}, ветка в ней уже есть. ${job.note ?? ''}\n\nСведения разведчика:\n${facts ?? 'разведчик ничего не принёс, собери сам'}${again}`, { agentType: 'modeler', label: `модель №${job.issue}${round ? `, доработка ${round}` : ''}`, phase: 'Модель', schema: REPORT })
    if (!report) break
    verdict = await agent(`Прими модель по задаче №${job.issue} в папке ${job.tree}. Проверь каждый критерий сам: six с --holes, beside рядом с фотографиями из .studio/refs, вес и треугольники. Отчёт мастера, которому нельзя верить на слово:\n${JSON.stringify(report)}\nКритерий «владелец согласился» оставь «не проверено»: он решает потом. accepted: true, если остальное выполнено.`, { agentType: 'inspector', label: `приёмка №${job.issue}`, phase: 'Приёмка', schema: VERDICT })
    if (!verdict || verdict.accepted) break
    log(`№${job.issue}: вернули на доработку, проблем ${verdict.problems.length}`)
  }
  results.push({ issue: job.issue, accepted: !!verdict?.accepted, report, verdict })
}
return results
