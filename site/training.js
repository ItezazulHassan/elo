// Weekly measurements use played dates and ratings, never the aspirational milestones.
function measure(s, plan) {
  const inRange = (g) => g.date >= plan.start && g.date <= endOf(plan)
  const logs = plan.days.map((_, j) => actual(s, dateAt(plan, j)))
  const total = (k) => sum(logs.map((x) => +x[k] || 0))
  const games = s.games.filter(inRange),
    entries = s.entries.filter(inRange)
  const known = [
    ...games,
    ...entries.filter((e) => !e.url || !games.some((g) => g.url === e.url)),
  ]
  const count = (r) => known.filter((g) => g.result === r).length
  const history = ratingHistory(s)
  const start =
    history.filter(([day]) => day < plan.start).at(-1)?.[1] ?? s.plans[0].rating
  const closes = history.filter(([date]) => inRange({ date })).map((x) => x[1])
  const end = closes.at(-1) ?? start
  const keys = [
    ...new Set([
      ...puzzleIds,
      'adaptive',
      ...plan.days.flatMap((d) => Object.keys(d.puzzles)),
    ]),
  ]
  const solved = (log) => sum(keys.map((k) => +log[k] || 0)) + (log.legacy || 0)
  const solvedCount = sum(logs.map(solved))
  const attempted = logs.every((x) => !solved(x) || x.attempts >= solved(x))
    ? total('attempts')
    : null
  const frequent = mistakeCategories
    .map((c) => ({
      ...c,
      n: entries.filter((e) => e.category === c.name).length,
    }))
    .sort((a, b) => b.n - a.n)
  const done =
    plan.checks?.filter((c) => s.assessments[plan.id]?.[slug(c)]).length || 0
  const gamesPlayed = Math.max(total('games'), known.length),
    reviews = total('reviews')
  const completion = Math.round(
    sum(logs.map((l, j) => percent(plan.days[j], l))) / logs.length,
  )
  const blunders = entries.filter((e) => e.blunder).length
  return {
    start,
    end,
    peak: Math.max(start, ...closes, ...games.map((g) => g.rating)),
    gamesPlayed,
    reviews,
    wins: count('Win'),
    losses: count('Loss'),
    draws: count('Draw'),
    winRate: known.length
      ? Math.round((100 * count('Win')) / known.length)
      : null,
    accuracy: attempted ? Math.round((100 * solvedCount) / attempted) : null,
    attempted,
    solvedCount,
    completion,
    done,
    frequent,
    minutes: total('minutes'),
    time: total('time'),
    blunders,
    streak:
      known
        .sort(
          (a, b) => b.date.localeCompare(a.date) || (b.end || 0) - (a.end || 0),
        )
        .slice(0, 2)
        .filter((e) => e.result === 'Loss').length === 2,
  }
}
function recommendations(plan, m) {
  const checks = plan.checks?.length || 0,
    all = checks > 0 && m.done === checks
  const conditions = [
    m.completion < adaptiveTraining.minimumWeeklyCompletionPercent,
    m.accuracy != null && m.accuracy < 60,
    m.blunders >= 2,
    m.end < plan.target && m.done > 0,
    m.end >= plan.target && checks > 0 && m.done < checks / 2,
    m.frequent.some((c) => c.id === 'time-management' && c.n >= 2),
    m.streak,
    m.frequent[0].n >= 2,
    all,
    plan.week === 16 && m.completion === 100 && m.end < curriculum.targetRating,
  ]
  return adaptiveTraining.rules.filter((_, j) => conditions[j])
}
function suggestPuzzle(s, plan) {
  const map = {
    'hanging-piece': 'hanging-piece',
    'missed-threat': 'defensive-move',
    'missed-capture': 'hanging-piece',
    'missed-tactic': 'fork',
    'calculation-error': 'mate-in-two',
    'central-control': 'opening',
    development: 'opening',
    'pawn-move': 'pawn-endgame',
    'king-safety': 'back-rank-mate',
    'opening-error': 'opening',
    'endgame-error': 'pawn-endgame',
    'missed-checkmate': 'mate-in-one',
    stalemate: 'mate-in-one',
  }
  const recent = s.entries
    .filter((e) => e.date <= endOf(plan))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 20)
  const ranked = mistakeCategories
    .map((c) => ({
      id: c.id,
      n: recent.filter((e) => e.category === c.name).length,
    }))
    .sort((a, b) => b.n - a.n)
  return map[ranked.find((c) => c.n && map[c.id])?.id] || 'hanging-piece'
}
function report() {
  const m = measure(state, p),
    a = state.assessments[p.id] || {},
    pct = (n) => (n == null ? '—' : n + '%')
  const stats = [
    ['Starting / ending Elo', m.start + ' / ' + m.end],
    ['Peak / change', m.peak + ' / ' + delta(m.end - m.start)],
    ['Games played', m.gamesPlayed],
    ['Known W / L / D', [m.wins, m.losses, m.draws].join(' / ')],
    ['Win rate', pct(m.winRate)],
    ['Reviews', m.reviews],
    [
      'Review rate',
      pct(m.gamesPlayed ? Math.round((m.reviews * 100) / m.gamesPlayed) : null),
    ],
    ['Solved / attempted', m.solvedCount + ' / ' + (m.attempted ?? '—')],
    ['Accuracy · aim for 75%', pct(m.accuracy)],
    ['Learning / total min', m.minutes + ' / ' + m.time],
    ['Mean daily completion', pct(m.completion)],
    [
      'One-move blunders / game',
      m.gamesPlayed ? (m.blunders / m.gamesPlayed).toFixed(2) : '—',
    ],
    ['Most frequent mistake', m.frequent[0].n ? m.frequent[0].name : '—'],
    ['Mastery checks', m.done + ' / ' + (p.checks?.length || 0)],
  ]
  const advice = recommendations(p, m)
  return section(
    'Weekly assessment',
    stats.map(([title, v]) => row(title, '<b>' + v + '</b>')).join('') +
      '<small>Results use known games. Mark one-move blunders in the journal and log puzzle attempts for accuracy.</small>' +
      (m.reviews < adaptiveTraining.minimumReviewedGamesForAssessment
        ? '<p>Review at least 8 games for a stronger assessment.</p>'
        : '') +
      '<h3>Recommendations</h3>' +
      (advice.length
        ? '<ul>' +
          advice
            .map(
              (x) =>
                '<li>' +
                x.action +
                (x.condition === 'recurringMistakeCategory'
                  ? ' · ' + m.frequent[0].name
                  : '') +
                '</li>',
            )
            .join('') +
          '</ul>'
        : 'Keep training and record your mistakes.') +
      '<small>Suggestions only. Rating never locks the next week.</small>' +
      (advice.some((x) => x.condition === 'repeatedTimePressure')
        ? button('Use 15+10 this week', 'slower')
        : '') +
      button('Add targeted practice', 'practice') +
      (advice.some((x) => x.condition === 'curriculumCompletedBelow1000')
        ? button('Create reinforcement week', 'reinforce')
        : '') +
      '<h3>Mastery checks</h3>' +
      (p.checks || [])
        .map(
          (c) =>
            '<label>' +
            tick('check:' + slug(c), c, a[slug(c)]) +
            ' ' +
            esc(c) +
            '</label>',
        )
        .join('') +
      '<details><summary>Reflection questions</summary>' +
      course.weeklyAssessment.reflectionQuestions
        .map((q, j) => area('answer' + j, q, a['answer' + j]))
        .join('') +
      area('reflection', 'Other notes', state.reflections[p.start]) +
      '</details>',
  )
}
function topicPanel(all = false) {
  const status = (id, name) =>
    `<label class="status">${esc(name)}<select data-skill="${id}">${['Not started', 'Learned', 'Practising', 'Mastered'].map((x) => `<option ${state.mastery[id] === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`
  const topics = topicCatalog.filter((t) => all || p.topics?.includes(t.id))
  return section(
    all ? 'All skills' : 'This week’s skills',
    topics
      .map(
        (t) =>
          `<article>${status(t.id, t.name)}<details><summary>${t.subtopics.filter((x) => state.mastery[x.id] === 'Mastered').length} of ${t.subtopics.length} subtopics mastered</summary>${t.subtopics.map((x) => status(x.id, x.name)).join('')}</details></article>`,
      )
      .join(''),
  )
}
function weekIntro() {
  return section(
    esc(p.title || 'Personal plan'),
    `<b>${esc(p.phase || 'Training')} · ${pretty(p.start)} – ${pretty(endOf(p))}</b><p>${esc(p.objective)}</p>
 <p>Milestone ${p.target} · Stretch ${p.stretch} Elo</p><div class="actions">${button('Edit weekly targets', 'targets', 'primary')}${button('Repeat', 'repeat')}${button('Extend one day', 'extend')}${button('Skip week', 'skip')}${button('Carry unfinished work', 'carryWeek')}${button('Import plan', 'page7')}</div>`,
  )
}
function routine() {
  const list = (items) =>
    '<ol>' + items.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol>'
  return `<details><summary>Before moving · review routine</summary>${list(dailyRoutine.preMoveChecklist)}<b>Review · 5 min per game</b>${list(dailyRoutine.reviewWorkflow)}${analysisLinks()}</details>`
}
function editGoals(weekly) {
  const days = weekly ? p.days : [d]
  const keys = [
    ...new Set([...days.flatMap((x) => Object.keys(x.puzzles)), ...puzzleIds]),
  ]
  const metric = (k, title) =>
    quantity(k, title, sum(days.map((x) => goals(x)[k] || 0)))
  const puzzle = (k) => metric(k, esc((p.resources[k] || catalog[k]).title))
  modal(
    weekly ? 'Weekly targets' : 'Daily targets',
    weekly ? 'targets' : 'dayGoals',
    (weekly
      ? quantity('target', 'Elo milestone', p.target) +
        quantity('stretch', 'Stretch', p.stretch) +
        '<small>Changing weekly activity totals redistributes those goals across the scheduled days. Logged work stays on its original date.</small>'
      : '<small>Daily changes update weekly totals.</small>') +
      metric('minutes', 'Learning minutes') +
      metric('games', 'Rated Rapid games') +
      metric('reviews', 'Games to review') +
      keys
        .filter((k) => days.some((x) => Object.hasOwn(x.puzzles, k)))
        .map(puzzle)
        .join('') +
      '<details><summary>Other puzzle categories</summary>' +
      keys
        .filter((k) => !days.some((x) => Object.hasOwn(x.puzzles, k)))
        .map(puzzle)
        .join('') +
      '</details>',
  )
}
function revisedPlan(plan, dayIndex, values) {
  const copy = structuredClone(plan),
    weekly = dayIndex === null,
    days = weekly ? copy.days : [copy.days[dayIndex]]
  const counts = {}
  let changed = false
  for (const [k, v] of Object.entries(values)) {
    const n = Number(v)
    check(num(n), 'Use whole numbers from 0 to 99999.')
    if (['target', 'stretch'].includes(k)) {
      copy[k] = n
      continue
    }
    const previous = sum(days.map((x) => goals(x)[k] || 0))
    if (['minutes', 'games', 'reviews'].includes(k)) {
      if (previous !== n)
        days.forEach((day, j) => (day[k] = equalShare(n, j, days.length)))
    } else {
      if (n || days.some((day) => Object.hasOwn(day.puzzles, k))) {
        counts[k] = n
        copy.resources[k] ??= catalog[k]
      }
      if (previous !== n) changed = true
    }
  }
  if (changed) {
    for (const day of days)
      for (const k in day.puzzles)
        counts[k] ??= sum(days.map((x) => x.puzzles[k] || 0))
    distribute(days, counts)
    for (const k in counts) if (counts[k] === 0) days[0].puzzles[k] = 0
  }
  return validate(copy)
}
function carryList() {
  return Object.entries(state.carry)
    .filter(([, to]) => to === date)
    .map(([source]) => {
      const index = state.plans.findIndex(
        (plan) => plan.start <= source && endOf(plan) >= source,
      )
      if (index < 0) return ''
      const plan = state.plans[index],
        j = plan.days.findIndex((_, n) => dateAt(plan, n) === source),
        day = plan.days[j]
      const log = actual(state, source)
      const left = Object.entries(goals(day)).filter(
        ([k, n]) => n > (log[k] || 0),
      )
      if (!left.length) return ''
      const links = toolsFor(plan)
      return (
        '<article><b>From ' +
        pretty(source) +
        ' · ' +
        esc(day.focus) +
        '</b>' +
        left
          .map(([k, n]) => {
            const r =
              plan.resources[k] ||
              plan.resources[
                k === 'minutes'
                  ? day.lesson
                  : k === 'games'
                    ? links[0]
                    : links[1]
              ]
            return row(
              link(r.url, plan.resources[k]?.title || k),
              '<b>' + (n - (log[k] || 0)) + ' left</b>',
            )
          })
          .join('') +
        button('Log against original day', 'origin' + index + '-' + j) +
        '</article>'
      )
    })
    .join('')
}
function carryForward(whole) {
  const target = whole ? dateAt(p, p.days.length) : dateAt(p, i + 1)
  const to = target < today() ? today() : target
  check(
    state.plans.some((plan) => plan.start <= to && endOf(plan) >= to),
    'Extend or repeat the week first to create the destination day.',
  )
  const sources = p.days.flatMap((day, j) =>
    (whole || j === i) && percent(day, logs[j]) < 100 ? [dateAt(p, j)] : [],
  )
  for (const [k, v] of Object.entries(state.carry))
    if (sources.includes(v) || (v === date && v < to)) sources.push(k)
  check(sources.length, 'No unfinished work.')
  if (
    confirm(
      'Show unfinished tasks from ' +
        sources.length +
        ' day(s) on ' +
        to +
        '? They stay credited to the original schedule.',
    )
  ) {
    for (const source of sources) state.carry[source] = to
    save()
  }
}
function practice() {
  const key = suggestPuzzle(state, p)
  modal(
    'Targeted practice',
    'practice',
    `<p>Based on up to 20 journal entries. Without a matching pattern, start with hanging pieces.</p><label>Category<select name="category">${puzzleIds.map((k) => `<option value="${k}" ${k === key ? 'selected' : ''}>${catalog[k].title}</option>`).join('')}</select></label>` +
      quantity('amount', 'Extra puzzles for ' + pretty(date), 5) +
      '<small>Save to add these puzzles to today’s selected session.</small>',
  )
}
