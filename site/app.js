const $ = (s) => document.querySelector(s),
  dialog = $('dialog')
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k))
  } catch {
    return null
  }
}
let state = blank(),
  page = 0,
  w = 0,
  i = 0,
  p,
  d,
  date,
  l,
  logs,
  rating,
  weekPct,
  theme = ['light', 'dark'].includes(read('roadTheme'))
    ? read('roadTheme')
    : 'auto'
try {
  const stored = read('road2')
  state = restore(stored?.training || stored || read('chessRoad1000') || state)
  pairing = stored?.pairing || null
} catch {
  alert('Unable to read saved data. Export any previous backup before editing.')
}
function save() {
  if (pairing) pairing.dirty = true
  persist()
  if (pairing) queueSync()
}
function persist() {
  try {
    localStorage.setItem(
      'road2',
      JSON.stringify(pairing ? { training: state, pairing } : state),
    )
  } catch {
    alert('Storage unavailable or full. Export a backup before closing.')
    throw Error('Storage unavailable')
  }
}
function selectCurrent() {
  w = Math.max(
    0,
    state.plans.findLastIndex((x) => x.start <= today()),
  )
  i = Math.max(
    0,
    state.plans[w].days.findIndex(
      (_, j) => dateAt(state.plans[w], j) === today(),
    ),
  )
}
const pages = [
  'Overview',
  'Daily Training',
  'Weekly Plan',
  'Games',
  'Mistake Journal',
  'Resources',
  'Progress',
  'Settings',
]
const paths = [
  'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  'M4 5h16v16H4zM8 3v4m8-4v4M8 13l3 3 5-6',
  'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 14h1m5 0h1m-7 3h1',
  'M6 3h12v4q0 8-6 8T6 7zM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 15v5m-5 1h10',
  'M5 3h14v18H5zM3 8h4m-4 8h4m4-8h5m-5 4h5',
  'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  'M3 3v18h18M6 15l5-6 4 3 6-8',
  'M4 7h6m4 0h6M4 17h10m4 0h2M10 5h4v4h-4zM14 15h4v4h-4z',
  'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
]
const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[n]}"/></svg>`
const button = (label, action, cls = '') =>
  `<button class="${cls}" data-do="${action}">${label}</button>`
const link = (url, title) =>
  https(url)
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`
    : ''
const resource = (k) => link(p.resources[k].url, p.resources[k].title)
const bar = (a, b, label) =>
  `<progress aria-label="${label}" max="${b || 1}" value="${a}"></progress>`
const section = (title, html, extra = '') =>
  `<section><header><h2>${title}</h2>${extra}</header>${html}</section>`
const row = (a, b) => `<div class="row"><div>${a}</div>${b}</div>`
const field = (name, label, value = '', type = 'text', attrs = '') =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`
const area = (name, label, v) =>
  `<label>${label}<textarea name="${name}" rows="3">${esc(v)}</textarea></label>`
const tick = (id, label, on) =>
  `<input aria-label="${esc(label)}" type="checkbox" data-tick="${id}" ${on ? 'checked' : ''}>`
const delta = (n) => (n > 0 ? '+' : '') + n
function hero() {
  const start = curriculum.startingRating
  const measured = ratingHistory(state).length > 0
  return `<section class="hero"><strong>${measured ? 'RAPID RATING' : 'STARTING RATING'}</strong><div class="elo">${rating} ${measured ? '<span>' + delta(rating - start) + ' Elo</span>' : button('Link Chess.com →', 'page3', 'connect')}</div>
 <div class="track">${bar(Math.max(0, rating - start), curriculum.targetRating - start, 'Rating gained toward 1000')}${row('Start · ' + start, 'Goal · ' + curriculum.targetRating)}</div></section>`
}
function weekly() {
  return section(
    'Week ' + (w + 1),
    `<div class="summary"><div class="ring" style="--pct:${weekPct}%"><b>${weekPct}%<span>done</span></b></div>
 <div>${row('Target', '<b>' + p.target + '</b>')}${row('Stretch', '<b>' + p.stretch + '</b>')}${row(
   'Elo change',
   '<b>' + delta(measure(state, p).end - measure(state, p).start) + '</b>',
 )}</div></div>`,
    button('View plan →', 'page2', 'text'),
  )
}
function totals() {
  const puzzleKeys = [
    ...new Set(p.days.flatMap((day) => Object.keys(day.puzzles))),
  ]
  const total = (k) => sum(logs.map((x) => x[k] || 0)),
    target = (k) => sum(p.days.map((x) => goals(x)[k] || 0))
  const metric = (title, a, b) =>
    `<div class="metric">${row(title, `<span><b>${a}</b> / ${b}</span>`)}${bar(a, b, title)}</div>`
  return section(
    'Weekly goals',
    metric('Rated Rapid games', total('games'), target('games')) +
      metric('Games reviewed', total('reviews'), target('reviews')) +
      metric(
        'Puzzles solved',
        sum(puzzleKeys.map(total)) + total('legacy'),
        sum(puzzleKeys.map(target)),
      ) +
      metric('Learning minutes', total('minutes'), target('minutes')) +
      `<details ${page === 2 ? 'open' : ''}><summary>Puzzle breakdown</summary>${puzzleKeys.map((k) => metric(esc(p.resources[k].title), total(k), target(k))).join('')}${total('legacy') ? 'Unclassified · ' + total('legacy') : ''}</details>`,
  )
}
function tasks() {
  const items = {
    minutes: ['Study · ' + d.minutes + ' min', resource(d.lesson)],
    games: [
      'Play rated Rapid',
      resource(toolsFor(p)[0]) + ' · ' + (p.control || '10+5'),
    ],
    reviews: [
      'Review your games',
      button('Open games', 'page3', 'text') +
        ' · ' +
        link(p.resources[toolsFor(p)[1]].url, 'ChessDesk') +
        ' · ' +
        link(p.resources[toolsFor(p)[3]].url, 'Lichess'),
    ],
    lessons: [
      'Record a lesson per game',
      button('Add journal entry +', 'new', 'text'),
    ],
  }
  const pct = Math.round(percent(d, l))
  const personal = suggestPuzzle(state, p)
  const extras = carryList()
  return section(
    date === today()
      ? 'Today’s training'
      : pretty(date, { weekday: 'long', month: 'short', day: 'numeric' }),
    `<small class="phase">${esc(p.phase || 'Personal plan')} · ${esc(p.title || 'Week ' + (w + 1))}</small>
    <div class="focus"><b>${esc(d.focus)}</b><small>${esc(d.tip)}</small><small>${d.minutes} min study · ${dailyRoutine.puzzleMinutes} min tactics · ${d.games} Rapid games</small></div>
    ${extras}
    ${measure(state, p).streak ? '<p>Two consecutive losses. Take a break and review both games before continuing.</p>' : ''}

 ${Object.entries(goals(d))
   .filter(([, n]) => n)
   .map(([k, n]) => {
     const [title, sub] =
       items[k] ||
       (k === 'adaptive'
         ? [
             'Personalised · ' + catalog[personal].title,
             link(catalog[personal].url, 'Suggested practice') +
               ' · ' +
               resource('adaptive'),
           ]
         : [
             'Tactics · ' + esc(p.resources[k].title),
             link(p.resources[k].url, 'Solve puzzles'),
           ])
     return `<div class="task" data-task="${p.id}:${d.id}:${k}">${tick(k, title, (l[k] || 0) >= n)}<div><b>${title}</b><small>${sub}</small></div><button class="count" data-do="log" data-field="${k}" aria-label="Log ${title} · ${l[k] || 0} of ${n}">${l[k] || 0} / ${n}</button></div>`
   })
   .join('')}
 <div class="actions">${button('Edit day', 'goalsDay', 'text')}${button('Carry unfinished work', 'carryDay', 'text')}</div>${routine()}
 <footer>${l.time || 0} min logged · 60–90 min goal</footer>`,
    `<div class="session"><strong class="badge">${pct}% done</strong>${button('Log progress', 'log', 'primary')}</div>`,
  )
}
function schedule() {
  return section(
    'Daily schedule',
    p.days
      .map(
        (day, j) =>
          `<button class="day ${i === j ? 'active' : ''}" data-do="day${j}"><b>${pretty(dateAt(p, j), { weekday: 'short' })}</b><span>${esc(day.focus)}<small>${sum(Object.values(day.puzzles))} puzzles · ${day.games} games · ${day.minutes} min study</small></span>${Math.round(percent(day, logs[j]))}%</button>`,
      )
      .join(''),
  )
}
function chart() {
  const a = [
    [state.plans[0].start, state.plans[0].rating],
    ...ratingHistory(state).filter(([s]) => s >= state.plans[0].start),
  ]
  const values = a.map((x) => x[1]),
    low = Math.min(...values) - 10,
    high = Math.max(...values, p.target) + 10
  const y = (v) => 122 - (98 * (v - low)) / (high - low),
    x = (j) => 76 + (514 * j) / Math.max(1, a.length - 1)
  return section(
    'Rating history',
    `<svg class="chart" viewBox="0 0 610 170" role="img" aria-label="Rapid Elo by recorded day">
 ${[high, Math.round((low + high) / 2), low].map((v) => `<text x="1" y="${y(v) + 7}">${v}</text><path d="M76 ${y(v)}H590"/>`).join('')}
 <path stroke-dasharray="5 5" style="stroke:var(--accent)" d="M76 ${y(p.target)}H590"/>
 <polyline points="${a.map(([, v], j) => x(j) + ',' + y(v)).join(' ')}"/>
 ${a.map(([s, v], j) => `<circle cx="${x(j)}" cy="${y(v)}" r="4"><title>${s} · ${v}</title></circle>`).join('')}
 <text x="76" y="162">${pretty(a[0][0])}</text><text x="590" text-anchor="end" y="162">${a.length > 1 ? pretty(a.at(-1)[0]) : ''}</text></svg>
 <small>${a.length === 1 ? 'Log an ending rating or refresh games to start your chart.' : 'Daily closing ratings since the start of training.'}</small>`,
    `<small>Target · ${p.target}</small>`,
  )
}
function library(all = false) {
  return section(
    'Learning library',
    Object.entries(all ? { ...catalog, ...p.resources } : p.resources)
      .map(([k, r]) => {
        const saved = state.library[r.id || r.url] || {}
        return `<article>${row(link(r.url, r.title), tick('lib:' + k, r.title, saved.done))}<small>${[r.topic, r.type, r.difficulty, r.rating, r.priority, r.cost || ''].map(esc).join(' · ')}</small><details><summary>Notes</summary>${area('lib:' + k, 'Resource notes', saved.notes)}</details></article>`
      })
      .join(''),
  )
}
function patterns() {
  const rows = categories
    .map((c) => {
      const all = state.entries.filter((e) => e.category === c)
      const count = (start) =>
        all.filter((e) => e.date >= start && e.date <= dateAt({ start }, 6))
          .length
      return [
        c,
        all.filter((e) => e.date >= p.start && e.date <= endOf(p)).length,
        count(dateAt(p, -7)),
        all.length,
      ]
    })
    .filter((a) => a[3])
    .sort((a, b) => b[1] - a[1] || b[3] - a[3])
  return section(
    'Recurring mistakes',
    rows.length
      ? '<small>Selected week / previous 7 days / all time</small>' +
          rows
            .map(([c, a, b, n]) => row(c, `<b>${a} / ${b} / ${n}</b>`))
            .join('')
      : '<p>Categorize a game in the journal to see patterns here.</p>',
  )
}
const analysisLinks = () => toolsFor(p).slice(1).map(resource).join(' &nbsp; ')
function games() {
  const list = state.games
  return (
    section(
      'Chess.com Rapid',
      `<form id="chess">${field('user', 'Public username', state.user || new URLSearchParams((location.hash || '').slice(1)).get('player') || '', 'text', 'required')}<button class="primary">Refresh games</button></form><p>All rated Rapid games count. Chess.com may delay updates. Log missing totals with Daily Training.</p>${analysisLinks()}`,
    ) +
    section(
      'Imported games',
      list.length
        ? row(
            ['Win', 'Loss', 'Draw']
              .map((r) => r + ' ' + list.filter((g) => g.result === r).length)
              .join(' · '),
            '<b>' + list.length + ' games</b>',
          ) +
            list
              .map(
                (g, j) =>
                  `<article>${row(link(g.url, g.result + ' vs ' + g.opponent + ' (' + g.opponentRating + ')'), button(state.entries.some((e) => e.url === g.url) ? 'Edit review' : 'Review', 'game' + j))}<small>${esc(g.date)} · ${esc(g.color)} · ${esc(g.control === '600+5' ? '10+5' : g.control + ' seconds')} · ${g.rating} Elo</small><details><summary>PGN</summary><textarea readonly aria-label="PGN">${esc(g.pgn)}</textarea></details></article>`,
              )
              .join('')
        : '<p>Refresh to load your Rapid history.</p>',
    )
  )
}
function journal() {
  return (
    section(
      'Game reviews',
      analysisLinks() +
        state.entries
          .map(
            (e, j) =>
              `<article>${row(link(e.url, e.result) || esc(e.result), button('Edit', 'edit' + j))}<small>${esc(e.date)} · ${e.reviewed ? 'Reviewed' : 'Pending'} · ${esc(e.category)}</small><p>${esc(e.move)} ${esc(e.mistake)} ${e.better ? '→ ' + esc(e.better) : ''}</p><b>${esc(e.lesson)}</b></article>`,
          )
          .join(''),
      button('+ Add game', 'new', 'primary'),
    ) + patterns()
  )
}
function edit(j = -1, g = {}) {
  const e = state.entries[j] || g
  const choices = (name, label, values) =>
    `<label>${label}<select name="${name}">${values.map((v) => `<option value="${v}" ${e[name] === v ? 'selected' : ''}>${v || 'Uncategorized'}</option>`).join('')}</select></label>`
  modal(
    'Game review',
    `entry${j}`,
    field('date', 'Played on', e.date || date, 'date', 'required') +
      field('url', 'Game link', e.url, 'url', 'pattern="https://.+"') +
      choices('result', 'Result', ['Win', 'Loss', 'Draw']) +
      `<label><input name="reviewed" type="checkbox" ${e.reviewed ? 'checked' : ''}> Reviewed</label>` +
      `<label><input type="checkbox" name="blunder" ${e.blunder ? 'checked' : ''}> One-move blunder</label>` +
      choices('category', 'Category', ['', ...categories]) +
      field('move', 'Move number', e.move, 'number', 'min=1') +
      field('mistake', 'Critical mistake', e.mistake) +
      field('better', 'Better alternative', e.better) +
      area('lesson', 'Lesson learned', e.lesson) +
      (j >= 0 ? button('Remove entry', 'delete' + j) : ''),
  )
}
function settings() {
  return (
    section(
      'Plans & backups',
      `<p>Progress saves in this browser. Export before restoring or clearing data.</p>${button('Export backup', 'backup')} ${button('Export selected plan', 'export')} ${button('Download plan schema', 'schema')}
 <label>Import personalised plan<input type="file" id="plan" accept=".json"></label><label>Restore backup (including original tracker)<input type="file" id="restore" accept=".json"></label>`,
    ) +
    section('Appearance', button('Theme · ' + theme, 'theme')) +
    section(
      'Supabase sync',
      pairing
        ? `<p>Connected to ${esc(pairing.project)}. Changes upload automatically. Updates are checked every 15 seconds while open and when you return.</p>
      ${button('Sync now', 'refreshSync', 'primary')} ${button('Load cloud copy', 'loadCloud')} ${button('Disconnect', 'disconnect')}`
        : `<p>Optional. For the provisioned elo project, use the same details from your private pairing file on both devices. Anyone with these details can read and change your progress.</p>
      <form id="pair" autocomplete="off">
      ${field('project', 'Project URL', '', 'url', 'required')}
      ${field('key', 'Publishable key', '', 'text', 'required')}
      ${field('code', 'Private pairing code', '', 'password', 'required autocomplete="off"')}
      <button class="primary">Connect device</button></form>`,
    )
  )
}
function roadmap() {
  return section(
    'Training roadmap',
    state.plans
      .map(
        (plan, j) =>
          `<button class="day ${j === w ? 'active' : ''}" data-do="visit${j}"><b>${j + 1}</b><span>${esc(plan.title || 'Personal plan')}<small>${pretty(plan.start)} · ${esc(plan.phase || 'Training')}</small></span>${plan.target}</button>`,
      )
      .join('') +
      state.skipped
        .map(
          (plan) =>
            '<small>Skipped · ' + esc(plan.title || plan.start) + '</small>',
        )
        .join(''),
  )
}
function libraryKey(k) {
  const r = p.resources[k] || catalog[k]
  return r.id || r.url
}
const grid = (a, b) =>
  '<div class="grid"><div>' + a + '</div><div>' + b + '</div></div>'
function weekLabel(plan, j) {
  const last = endOf(plan)
  const end =
    last.slice(0, 7) === plan.start.slice(0, 7)
      ? Number(last.slice(-2))
      : pretty(last)
  return 'Week ' + (j + 1) + ' · ' + pretty(plan.start) + '–' + end
}
function render() {
  p = state.plans[w]
  d = p.days[i]
  date = dateAt(p, i)
  logs = p.days.map((_, j) => actual(state, dateAt(p, j)))
  l = logs[i]
  weekPct = Math.round(
    sum(p.days.map((day, j) => percent(day, logs[j]))) / p.days.length,
  )
  rating = ratingHistory(state).at(-1)?.[1] ?? state.plans[0].rating
  document.documentElement.dataset.theme =
    theme === 'auto'
      ? matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme
  const navItem = (name, j) =>
    `<button data-do="page${j}" class="${page === j ? 'active' : ''}" ${page === j ? 'aria-current="page"' : ''} aria-label="${name}">${icon(j)}<span>${name}</span><span class="short">${['Home', 'Daily', 'Weekly', 'Games'][j] || name}</span></button>`
  $('aside').innerHTML =
    `<div class="brand"><img src="icon192.png" alt="">Road to 1000</div><nav aria-label="Dashboard">${pages.map(navItem).join('')}<button data-do="more" class="more ${page > 3 ? 'active' : ''}" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>More</button></nav>${button(icon(8) + 'Theme · ' + theme, 'theme', 'mode')}`
  const views = [
    () =>
      '<div class="overview">' +
      hero() +
      weekly() +
      tasks() +
      '<div class="side-stack">' +
      totals() +
      chart() +
      section('Weekly focus', esc(p.objective)) +
      '</div>' +
      '</div>',
    () =>
      grid(
        tasks() +
          section(
            'Session notes',
            area('notes', 'What will you repeat or change?', l.notes),
          ),
        schedule(),
      ),
    () =>
      '<div class="week-layout"><div>' +
      weekIntro() +
      schedule() +
      '</div><div>' +
      totals() +
      patterns() +
      '</div><div>' +
      report() +
      '</div><div>' +
      topicPanel() +
      '</div></div>' +
      library(),
    games,
    journal,
    () => library(true),
    () =>
      grid(hero() + chart() + patterns(), weekly() + roadmap()) +
      topicPanel(true),
    settings,
  ]
  $('main').innerHTML =
    `<header class="top"><div><h1 tabindex="-1">${pages[page]}</h1><small>${pretty(today(), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</small></div>
 <div class="week-picker">${button('Today', 'today', 'text')} <select aria-label="Training week" id="week">${state.plans.map((x, j) => `<option value="${j}" ${j === w ? 'selected' : ''}>${weekLabel(x, j)}</option>`).join('')}</select></div></header><small id="syncStatus" role="status">${esc(statusText)}</small>${views[page]()}`
}
function modal(title, id, body) {
  dialog.setAttribute('aria-label', title)
  dialog.innerHTML = `<header><h2>${title}</h2>${button('Close', 'close', 'text')}</header><form id="${id}">${body}<div class="save"><button class="primary">Save changes</button></div></form>`
  dialog.showModal()
}
const quantity = (k, title, v) =>
  field(k, title, v, 'number', 'min="0" max="99999"')
function log(key) {
  modal(
    'Log progress · ' + pretty(date),
    'daily',
    Object.entries(goals(d))
      .map(([k, n]) =>
        quantity(
          k,
          esc(
            p.resources[k]?.title ||
              {
                minutes: 'Study minutes',
                games: 'Rated games',
                reviews: 'Reviews',
                lessons: 'Lessons recorded',
              }[k],
          ) +
            ' / ' +
            n,
          l[k] || 0,
        ),
      )
      .join('') +
      quantity('attempts', 'Puzzles attempted (including solved)', l.attempts) +
      quantity('time', 'Total session minutes', l.time) +
      quantity('rating', 'Ending Elo override', l.rating) +
      '<small>Imported games and journal entries count automatically. Enter daily totals here.</small>',
  )
  if (key) {
    const field = dialog.querySelector('input[name="' + key + '"]')
    field.focus()
    field.select()
  }
}
function download(data, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function addPlan(plan) {
  validate(plan)
  check(
    plan.start >= state.plans[0].start,
    'Choose a date in or after your curriculum.',
  )
  const existing = state.plans.filter(
    (x) => x.start <= endOf(plan) && endOf(x) >= plan.start,
  )
  if (existing.length) {
    check(
      existing.length === 1 &&
        existing[0].start === plan.start &&
        endOf(existing[0]) === endOf(plan),
      'Use matching dates to replace one unused plan or append after the final week.',
    )
    protectHistory(state, existing)
    if (!confirm('Replace the unused plan starting ' + plan.start + '?')) return
  }
  if (state.plans.some((x) => x.id === plan.id))
    plan.id = 'import-' + crypto.randomUUID()
  const plans = [
    ...state.plans.filter((x) => !existing.includes(x)),
    plan,
  ].sort((a, b) => a.start.localeCompare(b.start))
  restore({ ...state, plans })
  state.plans = plans
  w = plans.indexOf(plan)
  i = 0
  page = 2
  save()
}
document.onclick = (e) => {
  const action = e.target.closest('[data-do]')?.dataset.do
  if (!action) return
  e.preventDefault()
  const j = Number(action.match(/\d+$/)?.[0])
  try {
    if (action === 'more') {
      dialog.setAttribute('aria-label', 'More pages')
      dialog.innerHTML = `<header><h2>More</h2>${button('Close', 'close', 'text')}</header><div class="menu">${pages
        .slice(4)
        .map((name, j) =>
          button(
            icon(j + 4) + name,
            'page' + (j + 4),
            page === j + 4 ? 'active' : '',
          ),
        )
        .join('')}</div>`
      return dialog.showModal()
    }
    if (action === 'refreshSync') return syncNow('manual')
    if (action === 'loadCloud') return syncNow('load')
    if (action === 'disconnect') {
      check(!busy, 'Wait for the current sync to finish.')
      if (
        !confirm(
          'Forget pairing details on this device? Local and cloud progress will stay intact.',
        )
      )
        return
      clearTimeout(pendingTimer)
      pairing = null
      persist()
      syncStatus('')
      return render()
    }
    if (action.startsWith('visit')) {
      w = j
      i = 0
      page = 2
      window.scrollTo(0, 0)
    }
    if (action.startsWith('origin')) {
      w = +action.slice(6).split('-')[0]
      i = j
      page = 1
    }
    if (action === 'schema') return download(planSchema, 'weekly-plan.schema')
    if (action === 'goalsDay') return editGoals(false)
    if (action === 'practice') return practice()
    if (
      action === 'slower' &&
      confirm('Change the recommended control to 15+10 for this week?')
    ) {
      p.control = '15+10'
      save()
    }
    if (action.startsWith('carry')) carryForward(action === 'carryWeek')
    if (['repeat', 'extend', 'skip', 'reinforce'].includes(action)) {
      const message = {
        repeat: 'Insert another copy after this week?',
        extend: 'Add a review day with the last day’s workload?',
        skip: 'Skip this unused week?',
        reinforce:
          'Insert a repeat week with 35 puzzles focused on your recent mistakes?',
      }
      if (!confirm(message[action] + ' Later weeks will shift.')) return
      adjustSchedule(state, w, action === 'reinforce' ? 'repeat' : action)
      if (action === 'repeat' || action === 'reinforce') w++
      if (action === 'reinforce') {
        const next = state.plans[w],
          key = suggestPuzzle(state, p)
        next.resources[key] = catalog[key]
        next.title = 'Reinforcement · ' + catalog[key].title
        distribute(next.days, { [key]: 35 })
      }
      w = Math.min(w, state.plans.length - 1)
      i = action === 'extend' ? state.plans[w].days.length - 1 : 0
      save()
    }
    if (action.startsWith('page')) {
      if (dialog.open) dialog.close()
      page = j
      if (!page) selectCurrent()
      window.scrollTo(0, 0)
    }
    if (action.startsWith('day')) {
      i = j
      page = 1
      window.scrollTo(0, 0)
    }
    if (action === 'today') {
      selectCurrent()
      if (page > 2) page = 0
      render()
      return
    }
    if (action.startsWith('edit')) return edit(j)
    if (action.startsWith('game'))
      return edit(
        state.entries.findIndex((x) => x.url === state.games[j].url),
        state.games[j],
      )
    if (action.startsWith('delete')) {
      if (!confirm('Remove this review?')) return
      state.entries.splice(j, 1)
      save()
      dialog.close()
    }
    switch (action) {
      case 'new':
        return edit()
      case 'log':
        return log(e.target.closest('[data-do]').dataset.field)
      case 'targets':
        return editGoals(true)
      case 'close':
        return dialog.close()
      case 'theme':
        theme = { auto: 'dark', dark: 'light', light: 'auto' }[theme]
        localStorage.setItem('roadTheme', JSON.stringify(theme))
        break
      case 'backup':
        return download(state, 'road-backup-' + today())
      case 'export':
        return download(p, 'plan-' + p.start)
    }
    render()
    if (action.startsWith('page') || action.startsWith('day'))
      $('main h1').focus({ preventScroll: true })
  } catch (err) {
    alert(err.message)
  }
}
document.oninput = (e) => {
  const { name, value } = e.target
  if (name?.startsWith('answer')) (state.assessments[p.id] ??= {})[name] = value
  else if (name === 'reflection') state.reflections[p.start] = value
  else if (name === 'notes') (state.logs[date] ??= {}).notes = value
  else if (name?.startsWith('lib:'))
    (state.library[libraryKey(name.slice(4))] ??= {}).notes = value
  else return
  save()
}
document.onchange = async (e) => {
  const el = e.target,
    k = el.dataset.tick
  try {
    if (el.dataset.skill) {
      state.mastery[el.dataset.skill] = el.value
      const article = el.closest('article')
      const group = article.querySelectorAll('details select')
      article.querySelector('summary').textContent =
        [...group].filter((opt) => opt.value === 'Mastered').length +
        ' of ' +
        group.length +
        ' subtopics mastered'
      save()
      return
    }
    if (k) {
      if (k.startsWith('check:'))
        (state.assessments[p.id] ??= {})[k.slice(6)] = el.checked
      else if (k.startsWith('lib:'))
        (state.library[libraryKey(k.slice(4))] ??= {}).done = el.checked
      else {
        const manual = (state.logs[date] ??= {})
        manual[k] = el.checked ? Math.max(goals(d)[k], l[k] || 0) : 0
        if (!el.checked && actual(state, date)[k] >= goals(d)[k])
          alert('Imported games or journal entries already meet this goal.')
      }
      save()
    } else if (el.id === 'week') {
      w = +el.value
      i = Math.max(
        0,
        state.plans[w].days.findIndex(
          (_, j) => dateAt(state.plans[w], j) === today(),
        ),
      )
    } else if (el.files?.length) {
      const data = JSON.parse(await el.files[0].text())
      if (el.id === 'plan') addPlan(data)
      else {
        const next = restore(data)
        if (!confirm('Replace all local progress?')) return
        state = next
        selectCurrent()
        page = 0
        save()
      }
    } else return
    const expanded = k
      ? [...(document.querySelectorAll?.('main details') || [])].map(
          (x) => x.open,
        )
      : []
    render()
    if (k) {
      document
        .querySelectorAll?.('main details')
        .forEach((x, j) => (x.open = expanded[j]))
      document
        .querySelector(`[data-tick="${k}"]`)
        ?.focus?.({ preventScroll: true })
    }
  } catch (err) {
    alert(err.message)
    render()
  }
}
document.onsubmit = async (e) => {
  e.preventDefault()
  const form = e.target,
    v = Object.fromEntries(new FormData(form)),
    id = form.id
  try {
    if (id === 'pair') {
      form.inert = true
      await syncNow('connect', {
        project: v.project.trim().replace(/\/$/, ''),
        key: v.key.trim(),
        code: v.code.trim(),
      })
      form.inert = false
      return
    }
    if (id === 'daily') {
      const manual = (state.logs[date] ??= {})
      for (const [k, x] of Object.entries(v)) {
        const value = x === '' ? '' : Number(x)
        if (value !== (l[k] ?? 0)) manual[k] = value
      }
    } else if (id === 'practice') {
      const key = v.category
      check(
        puzzleIds.includes(key) && +v.amount > 0,
        'Choose a category and positive count.',
      )
      state.plans[w] = revisedPlan(p, i, {
        [key]: (d.puzzles[key] || 0) + Number(v.amount),
      })
    } else if (id === 'targets' || id === 'dayGoals') {
      state.plans[w] = revisedPlan(p, id === 'targets' ? null : i, v)
    } else if (id.startsWith('entry')) {
      const j = Number(id.slice(5))
      check(!v.url || https(v.url), 'Use an HTTPS link')
      check(
        !v.url || !state.entries.some((x, n) => n !== j && x.url === v.url),
        'Edit the existing review for this game.',
      )
      v.blunder = !!v.blunder
      v.categoryId = mistakeCategories.find((c) => c.name === v.category)?.id
      v.reviewed = !!v.reviewed
      if (j < 0) state.entries.unshift(v)
      else state.entries[j] = v
    } else if (id === 'chess') {
      form.inert = true
      form.insertAdjacentHTML('beforeend', '<p role="status">Connecting…</p>')
      await chessImport(v.user.trim().toLowerCase())
      localStorage.setItem('lastFetch', Date.now())
      return render()
    }
    save()
    dialog.close()
    render()
  } catch (err) {
    alert(err.message)
    form.inert = false
    form.querySelector('[role=status]')?.remove()
  }
}
selectCurrent()
render()
startDashboard()
async function startDashboard() {
  if (pairing) await syncNow()
  if (location.protocol === 'https:' && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js')
  const handle =
    state.user ||
    new URLSearchParams((location.hash || '').slice(1)).get('player')
  if (
    handle &&
    navigator.onLine &&
    (!state.user || Date.now() - (read('lastFetch') || 0) > 3600000)
  ) {
    chessImport(handle.trim().toLowerCase())
      .then(() => {
        localStorage.setItem('lastFetch', Date.now())
        if (!dialog.open && !document.activeElement.matches('input,textarea'))
          render()
      })
      .catch(() => console.warn('Refresh unavailable'))
  }
}
// Visibility alone misses a second device that stays open or resumes from iOS's page cache.
if (typeof window !== 'undefined') {
  window.setInterval(checkForUpdates, 15000)
  window.addEventListener('focus', checkForUpdates)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) checkForUpdates()
  })
  window.addEventListener('online', checkForUpdates)
}
let lastDay = today()
document.addEventListener?.('visibilitychange', () => {
  if (!document.hidden) checkForUpdates()
  else if (pairing?.dirty) syncNow()
  if (!document.hidden && lastDay !== today() && !dialog.open) {
    lastDay = today()
    if (page === 0) {
      selectCurrent()
      render()
    }
  }
})
