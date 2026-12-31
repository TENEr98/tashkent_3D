export const meta = {
  name: 'check-city',
  description: 'Осмотр города после этапа: пять мест днём и ночью, движение и люди за три минуты, скорость, три худшие проблемы с проверкой',
  whenToUse: 'После каждого большого изменения и перед отправкой. args: {tree: "/полный/путь/worktree", before: "origin/main", about: "что менялось"}',
  phases: [{ title: 'Осмотр' }, { title: 'Проверка находок' }],
}

const { tree, before = 'origin/main', about = '' } = args ?? {}
if (!tree) throw new Error('Нужно args: {tree, before, about}')
const FOUND = { type: 'object', required: ['numbers', 'sheets', 'problems'], properties: { numbers: { type: 'array', items: { type: 'string' } }, sheets: { type: 'array', items: { type: 'string' } }, problems: { type: 'array', items: { type: 'object', required: ['title', 'where', 'proof', 'weight'], properties: { title: { type: 'string' }, where: { type: 'string' }, proof: { type: 'string' }, weight: { type: 'integer', minimum: 1, maximum: 10 } } } } } }
const JUDGED = { type: 'object', required: ['judged'], properties: { judged: { type: 'array', items: { type: 'object', required: ['title', 'real', 'new', 'why', 'cause'], properties: { title: { type: 'string' }, real: { type: 'boolean' }, new: { type: 'boolean' }, why: { type: 'string' }, cause: { type: 'string' } } } } } }

phase('Осмотр')
// Both are needed before judging: the worst three are chosen out of everything found.
const found = (await parallel([
  () => agent(`Осмотри город глазами в папке ${tree}. Собери пробную сборку и сними пять мест сверху и с улицы, днём и ночью (tools/look/shots.mjs), и то, что менялось: ${about || 'неизвестно, посмотри git log -5'}. Проверь и на телефоне (--phone). Назови проблемы, которые видно, с весом от 1 до 10.`, { agentType: 'inspector', label: 'глазами', schema: FOUND }),
  () => agent(`Измерь город в папке ${tree}, без разглядывания картинок: node scripts/check-traffic.ts, node scripts/check-people.ts, и скорость кадра до (${before}) и после (tools/look/build.mjs, tools/look/cost.mjs). Проверки движения сравни с тем же на ${before}, если они есть в той сборке. Назови проблемы, которые видно по числам, с весом от 1 до 10.`, { agentType: 'inspector', label: 'числами', schema: FOUND }),
])).filter(Boolean)
const worst = found.flatMap(f => f.problems).sort((a, b) => b.weight - a.weight)
log(`найдено проблем: ${worst.length}, проверяю шесть самых тяжёлых`)
if (!worst.length) return { found, worst: [] }

phase('Проверка находок')
const verdict = await agent(`Вот находки другого приёмщика в папке ${tree}. Попробуй опровергнуть каждую: повтори её сам, снимком или числом. new: true, если этого не было в ${before}. cause: в каком файле и месте причина. Не сумел повторить: real: false.\n${JSON.stringify(worst.slice(0, 6))}`, { agentType: 'inspector', label: 'перепроверка', schema: JUDGED })
const real = (verdict?.judged ?? []).filter(j => j.real)
return { worst: real.slice(0, 3), others: real.slice(3), refuted: (verdict?.judged ?? []).filter(j => !j.real).map(j => j.title), notChecked: worst.slice(6).map(p => p.title), numbers: found.flatMap(f => f.numbers), sheets: found.flatMap(f => f.sheets) }
