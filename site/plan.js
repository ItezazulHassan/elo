const {
  curriculum,
  topicCatalog,
  puzzleCategories,
  mistakeCategories,
  dailyRoutine,
  adaptiveTraining,
} = course
const toolIds = [
  'chesscom-play',
  'chessdesk',
  'chesscom-analysis',
  'lichess-analysis',
]
const oldTools = ['play', 'desk', 'analysis', 'lichess']
const toolsFor = (plan) =>
  toolIds.every((k) => Object.hasOwn(plan.resources, k)) ? toolIds : oldTools
const puzzleIds = puzzleCategories.map((x) => x.id)
const catalog = {}
for (const r of [...course.resources, ...puzzleCategories]) {
  const weeks = course.weeks.filter(
    (x) => x.resourceIds.includes(r.id) || x.targets.puzzles[r.id],
  )
  const ratings = weeks.map((x) => x.targetRating)
  catalog[r.id] = {
    id: r.id,
    title: r.title || r.name,
    url: r.url,
    type: r.type || 'puzzles',
    topic: r.name || weeks[0]?.title || 'Practice',
    priority: r.priority || 'primary',
    rating:
      r.recommendedRating?.join('–') ||
      (ratings.length
        ? Math.min(...ratings) + '–' + Math.max(...ratings)
        : 'All'),
    difficulty: ratings[0] > 650 ? 'Improver' : 'Beginner',
    cost: r.cost || 'free',
  }
}
catalog.adaptive = {
  ...catalog.mixed,
  id: 'adaptive',
  title: 'Personalised tactics',
}
const endOf = (plan) => dateAt(plan, plan.days.length - 1)
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const equalShare = (total, index, n) =>
  Math.floor(total / n) + (index < total % n ? 1 : 0)
const puzzleHints = {
  'hanging-piece': /undefended|protection|attacked|material|blunder/i,
  'mate-in-one': /mate in one|ladder|checkmate/i,
  'mate-in-two': /mate in two|mating|checkmate/i,
  'pawn-endgame': /pawn|opposition|square/i,
  'rook-endgame': /rook/i,
  'defensive-move': /defen|threat|blocking|king/i,
  opening: /opening|castling|development|e4|d4/i,
  promotion: /race|passed/i,
  adaptive: /frequent|weakest/i,
  mixed: /review|revision|assessment|mixed/i,
}
// Reserve balanced daily capacities. Allocate matching motifs first, then fill
// the least represented category on the least loaded day.
function distribute(days, counts) {
  const room = days.map((_, j) =>
    equalShare(sum(Object.values(counts)), j, days.length),
  )
  const left = { ...counts }
  for (const day of days) day.puzzles = {}
  const put = (key, j) => {
    const puzzles = days[j].puzzles
    puzzles[key] = (puzzles[key] || 0) + 1
    room[j]--
    left[key]--
  }
  for (const key of Object.keys(left)) {
    const hint = puzzleHints[key] || new RegExp(key.replaceAll('-', ' '), 'i')
    const matches = days.flatMap((d, j) => (hint.test(d.focus) ? [j] : []))
    const reserve = Math.ceil(left[key] / Math.max(2, 2 * matches.length))
    for (const j of matches)
      for (let n = 0; n < reserve && room[j] && left[key]; n++) put(key, j)
  }
  while (room.some(Boolean)) {
    const j = room.indexOf(Math.max(...room))
    const weight = (k) => left[k] / (1 + (days[j].puzzles[k] || 0))
    const k = Object.keys(left).sort((a, b) => weight(b) - weight(a))[0]
    put(k, j)
  }
}
function assignIds(plan) {
  plan.id ??= 'plan-' + plan.start
  plan.days.forEach((x, j) => (x.id ??= 'day-' + (j + 1)))
  return plan
}
function generateWeek(
  spec,
  start = dateAt({ start: curriculum.startDate }, (spec.week - 1) * 7),
) {
  const { week, title, phase, targets, masteryChecks, topics, resourceIds } =
    spec
  const puzzles = { ...targets.puzzles }
  if (targets.adaptivePuzzles) puzzles.adaptive = targets.adaptivePuzzles
  const days = (spec.days || spec.dailyFocus.map((focus) => ({ focus }))).map(
    (item, j) => ({
      focus: item.focus,
      lesson: item.resourceId || resourceIds[j % resourceIds.length],
      tip:
        item.tip ||
        'Practice this to ' +
          masteryChecks[Math.floor((j * masteryChecks.length) / 7)].replace(
            /^./,
            (s) => s.toLowerCase(),
          ) +
          '.',
      minutes: equalShare(targets.learningMinutes, j, 7),
      games: equalShare(targets.games, j, 7),
      reviews: equalShare(targets.reviews, j, 7),
      puzzles: { ...item.puzzles },
    }),
  )
  if (!spec.days) distribute(days, puzzles)
  return assignIds({
    version: 1,
    id: 'road-week-' + week,
    week,
    title,
    phase,
    start,
    rating: curriculum.startingRating,
    target: spec.targetRating,
    stretch: spec.stretchRating,
    control: curriculum.preferredTimeControl,
    topics: [...topics],
    checks: [...masteryChecks],
    objective: (spec.objectives || masteryChecks).join(' · '),
    days,
    resources: Object.fromEntries(
      [...resourceIds, ...Object.keys(puzzles), ...toolIds].map((k) => [
        k,
        { ...catalog[k] },
      ]),
    ),
  })
}
const buildSchedule = () => course.weeks.map((x) => generateWeek(x))
function protectHistory(s, plans) {
  for (const plan of plans) {
    const used = plan.days.some((_, j) => {
      const day = dateAt(plan, j)
      return (
        s.logs[day] ||
        s.entries.some((e) => e.date === day) ||
        s.games.some((g) => g.date === day)
      )
    })
    check(
      !used &&
        !s.assessments[plan.id] &&
        !s.reflections[plan.start] &&
        plan.start >= today(),
      'This would move a past week or one with progress. Choose an unused future week.',
    )
  }
}
function adjustSchedule(s, index, action) {
  const plans = structuredClone(s.plans),
    plan = plans[index]
  const from = action === 'skip' ? index : index + 1
  protectHistory(s, plans.slice(from))
  const offset =
    action === 'skip'
      ? -plan.days.length
      : action === 'repeat'
        ? plan.days.length
        : 1
  for (const item of plans.slice(from)) item.start = dateAt(item, offset)
  if (action === 'skip') {
    check(plans.length > 1, 'Keep at least one scheduled week.')
    plans.splice(index, 1)
  } else if (action === 'repeat') {
    const copy = structuredClone(plan)
    copy.id = 'repeat-' + crypto.randomUUID()
    copy.start = dateAt(plan, plan.days.length)
    plans.splice(index + 1, 0, copy)
  } else {
    check(plan.days.length < 28, 'A plan can span up to 28 days.')
    const extra = {
      ...structuredClone(plan.days.at(-1)),
      id: 'extra-' + crypto.randomUUID(),
      focus: 'Review · ' + (plan.title || 'weak areas'),
      tip: 'Revisit mistakes and retest unfinished mastery checks.',
    }
    plan.days.push(extra)
  }
  restore({ ...s, plans })
  if (action === 'skip') s.skipped.push(s.plans[index])
  s.plans = plans
}
