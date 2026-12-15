const iso = (d) =>
  new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const today = () => iso(new Date())
const dateAt = (p, i) =>
  new Date(Date.parse(p.start) + 86400000 * i).toISOString().slice(0, 10)
const pretty = (s, opt = { month: 'short', day: 'numeric' }) =>
  new Date(s + 'T12:00').toLocaleDateString('en-US', opt)
const validDate = (s) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  isFinite(Date.parse(s)) &&
  dateAt({ start: s }, 0) === s
const num = (n) => Number.isInteger(n) && n >= 0 && n <= 99999
const str = (s) => typeof s === 'string' && !!s.trim()
const https = (s) => {
  try {
    return new URL(s).protocol === 'https:'
  } catch {
    return false
  }
}
const check = (ok, msg = 'Invalid backup') => {
  if (!ok) throw Error(msg)
}
const legacyCategories = [
  'Hanging pieces',
  'Missed opponent threats',
  'Missed captures',
  'Missed tactical opportunities',
  'Poor central control',
  'Unnecessary pawn moves',
  'Poor development',
  'King safety',
  'Time management',
  'Endgame mistakes',
]
const categories = mistakeCategories.map((c) => c.name)
const legacyMistakes = [0, 1, 2, 3, 5, 7, 6, 8, 13, 11]
function validate(p) {
  assertSchema(p)
  check(
    validDate(p.start) && p.stretch >= p.target,
    'Check dates and rating milestones.',
  )
  const reserved = [
    'minutes',
    'games',
    'reviews',
    'rating',
    'notes',
    'time',
    'legacy',
    'lessons',
    'attempts',
    'blunders',
    'target',
    'stretch',
    'control',
  ]
  for (const [k, r] of Object.entries(p.resources)) {
    check(
      !reserved.includes(k) && https(r.url) && (!r.id || r.id === k),
      'Invalid resource ' + k,
    )
  }
  const ref = (k) => Object.hasOwn(p.resources, k)
  check(toolsFor(p).every(ref), 'Keep play and all three analysis resources.')
  check(
    (p.topics || []).every((k) => topicCatalog.some((t) => t.id === k)),
    'Unknown topic',
  )
  assignIds(p)
  check(
    new Set(p.days.map((d) => d.id)).size === p.days.length,
    'Duplicate day ID',
  )
  p.days.forEach((d, j) =>
    check(
      ref(d.lesson) && Object.keys(d.puzzles).every(ref),
      'Unknown resource on day ' + (j + 1),
    ),
  )
  return p
}
function upgrade(s) {
  s.assessments ??= {}
  s.mastery ??= {}
  s.skipped ??= []
  s.carry ??= {}
  if (!s.courseVersion) {
    const initial = s.plans[0]
    if (
      initial?.resources?.habits &&
      initial.start === curriculum.startDate &&
      initial.days.length === 7 &&
      initial.days[0].focus === 'Central control'
    ) {
      const first = generateWeek(course.weeks[0])
      Object.assign(first, {
        target: initial.target,
        stretch: initial.stretch,
        rating: initial.rating,
      })
      s.plans[0] = first
      for (const day of first.days.map((_, j) => dateAt(first, j))) {
        const log = s.logs[day]
        if (!log) continue
        for (const [old, k] of [
          ['hanging', 'hanging-piece'],
          ['one', 'mate-in-one'],
        ]) {
          if (Object.hasOwn(log, old)) {
            log[k] = log[old]
            delete log[old]
          }
        }
      }
    }
    for (const plan of buildSchedule().slice(1))
      if (plan.start > endOf(s.plans.at(-1))) s.plans.push(plan)
    s.courseVersion = course.schemaVersion
  }
  for (const entry of s.entries) {
    const old = legacyCategories.indexOf(entry.category)
    if (old >= 0) entry.category = categories[legacyMistakes[old]]
    if (entry.category)
      entry.categoryId = mistakeCategories.find(
        (c) => c.name === entry.category,
      )?.id
  }
  for (const plan of s.plans)
    for (const [k, r] of Object.entries(plan.resources)) {
      if (s.library[r.url] && r.id) {
        s.library[k] ??= s.library[r.url]
      }
    }
  return s
}
function blank() {
  return {
    version: 2,
    plans: buildSchedule(),
    courseVersion: course.schemaVersion,
    mastery: {},
    assessments: {},
    skipped: [],
    carry: {},
    logs: {},
    reflections: {},
    library: {},
    entries: [],
    games: [],
    user: '',
    stats: null,
  }
}
function migrate(arr) {
  const s = blank(),
    starter = s.plans[0]
  s.plans = arr.map((w, i) => {
    const p = {
      ...structuredClone(starter),
      id: 'legacy-' + i,
      start: dateAt(starter, i * 7),
      rating: +w.start,
      target: +w.target,
      stretch: +w.target + 50,
    }
    check(w.days.length === 7)
    w.days.forEach((d, j) => {
      s.logs[dateAt(p, j)] = {
        games: +d.games,
        reviews: +d.reviews,
        minutes: +d.minutes,
        legacy: +d.puzzles,
        notes: d.notes,
        rating: d.rating === '' ? '' : +d.rating,
      }
    })
    s.reflections[p.start] = w.reflection
    return p
  })
  delete s.courseVersion
  return s
}
function restore(s) {
  if (Array.isArray(s)) s = migrate(s)
  check(
    s.version === 2 &&
      Array.isArray(s.plans) &&
      s.plans.length &&
      Array.isArray(s.entries) &&
      Array.isArray(s.games) &&
      typeof s.user === 'string',
  )
  upgrade(s)
  check(
    new Set(s.plans.map((x) => assignIds(x).id)).size === s.plans.length,
    'Duplicate plan ID',
  )
  check(Array.isArray(s.skipped))
  for (const item of s.skipped) validate(item)
  for (const obj of [s.assessments, s.mastery, s.carry])
    check(obj && Object.getPrototypeOf(obj) === Object.prototype)
  for (const [k, v] of Object.entries(s.carry))
    check(validDate(k) && validDate(v) && v > k)
  s.plans.forEach((p, i) => {
    validate(p)
    check(!i || p.start > endOf(s.plans[i - 1]), 'Overlapping plans')
  })
  for (const obj of [s.logs, s.library, s.reflections])
    check(obj && Object.getPrototypeOf(obj) === Object.prototype)
  for (const [date, l] of Object.entries(s.logs))
    check(
      validDate(date) &&
        l &&
        Object.entries(l).every(([k, v]) =>
          k === 'notes' ? typeof v === 'string' : num(v) || v === '',
        ),
    )
  for (const g of [...s.entries, ...s.games])
    check(
      validDate(g.date) &&
        (!g.lesson || typeof g.lesson === 'string') &&
        (!g.url || https(g.url)) &&
        (!g.category || categories.includes(g.category)),
    )
  for (const g of s.games)
    check(num(g.rating) && num(g.opponentRating) && isFinite(g.end))
  for (const [url, info] of Object.entries(s.library))
    check(
      (https(url) || /^[a-z][a-z0-9_-]+$/.test(url)) &&
        info &&
        typeof info === 'object',
    )
  check(!s.stats || (validDate(s.stats.date) && num(s.stats.rating)))
  return s
}
function actual(s, date) {
  const l = s.logs[date] || {},
    entries = s.entries.filter((e) => e.date === date)
  return {
    ...l,
    games: Math.max(
      l.games || 0,
      s.games.filter((g) => g.date === date).length,
    ),
    reviews: Math.max(l.reviews || 0, entries.filter((e) => e.reviewed).length),
    lessons: Math.max(
      l.lessons || 0,
      entries.filter((e) => e.lesson?.trim()).length,
    ),
  }
}
function goals(d) {
  return {
    minutes: d.minutes,
    ...d.puzzles,
    games: d.games,
    reviews: d.reviews,
    lessons: d.lessons ?? d.reviews,
  }
}
const sum = (a) => a.reduce((x, y) => x + y, 0)
function percent(d, l) {
  const items = Object.entries(goals(d)).filter(([, n]) => n)
  return items.length
    ? (100 * sum(items.map(([k, n]) => Math.min(1, (l[k] || 0) / n)))) /
        items.length
    : 100
}
function ratingHistory(s) {
  const points = {}
  for (const g of [...s.games].sort((a, b) => a.end - b.end))
    points[g.date] = g.rating
  if (s.stats) points[s.stats.date] = s.stats.rating
  for (const [date, l] of Object.entries(s.logs))
    if (num(l.rating)) points[date] = l.rating
  return Object.entries(points).sort(([a], [b]) => a.localeCompare(b))
}
function parseGame(g, user) {
  if (!g.rated || g.time_class !== 'rapid' || g.rules !== 'chess') return
  const white = g.white.username.toLowerCase() === user.toLowerCase()
  const me = white ? g.white : g.black,
    other = white ? g.black : g.white
  if (me.username.toLowerCase() !== user.toLowerCase()) return
  return {
    date: iso(new Date(g.end_time * 1000)),
    end: g.end_time,
    url: g.url,
    pgn: g.pgn || '',
    control: g.time_control,
    color: white ? 'White' : 'Black',
    opponent: other.username,
    opponentRating: other.rating,
    rating: me.rating,
    result:
      me.result === 'win' ? 'Win' : other.result === 'win' ? 'Loss' : 'Draw',
  }
}
