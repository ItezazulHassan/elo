const fs = require('node:fs'),
  assert = require('node:assert/strict')
const files = [
  'curriculum',
  'schema',
  'plan',
  'model',
  'sync',
  'training',
  'app',
].map((k) => fs.readFileSync('site/' + k + '.js', 'utf8'))
const dom = {},
  store = new Map()
const document = {
  documentElement: { dataset: {} },
  querySelector: (k) => (dom[k] ??= {}),
}
const localStorage = {
  setItem: (k, v) => store.set(k, v),
  getItem: (k) => store.get(k),
}
const test = async function () {
  assert.equal(state.plans.length, 16)
  for (const spec of course.weeks) {
    const plan = state.plans[spec.week - 1]
    validate(plan)
    const amounts = {
      ...spec.targets.puzzles,
      minutes: spec.targets.learningMinutes,
      games: 14,
      reviews: 14,
    }
    if (spec.week === 15) amounts.adaptive = 50
    for (const [key, n] of Object.entries(amounts))
      assert.equal(sum(plan.days.map((day) => goals(day)[key] || 0)), n, key)
    if (spec.week === 1)
      assert.deepEqual(
        plan.days.map((day) => day.puzzles),
        spec.days.map((day) => day.puzzles),
      )
    else
      assert.deepEqual(
        plan.days.map((day) => day.focus),
        spec.dailyFocus,
      )
    for (w = spec.week - 1, i = 0; i < 7; i++) {
      page = 0
      render()
      assert.ok(dom.main.innerHTML.includes('data-task='))
    }
    page = 2
    i = 0
    render()
    assert.ok(dom.main.innerHTML.includes('Weekly assessment'))
  }
  w = i = page = 0
  render()
  const trial = blank()
  trial.plans.forEach(
    (plan, j) => (plan.start = dateAt({ start: '2090-01-01' }, 7 * j)),
  )
  trial.logs[trial.plans[0].start] = { minutes: 13 }
  adjustSchedule(trial, 0, 'repeat')
  assert.equal(trial.plans.length, 17)
  adjustSchedule(trial, 1, 'skip')
  assert.equal(trial.plans.length, 16)
  adjustSchedule(trial, 0, 'extend')
  assert.equal(trial.plans[0].days.length, 8)
  assert.equal(trial.plans[1].start, '2090-01-09')
  assert.throws(() => adjustSchedule(trial, 0, 'skip'))
  assert.equal(trial.logs['2090-01-01'].minutes, 13)
  assert.equal(revisedPlan(p, 0, { games: 3 }).days[0].games, 3)
  const changed = revisedPlan(p, null, { fork: 42, minutes: 110 })
  assert.equal(sum(changed.days.map((x) => x.puzzles.fork || 0)), 42)
  assert.equal(sum(changed.days.map((x) => x.minutes)), 110)
  assert.throws(() => validate({ ...p, days: p.days.slice(1) }))
  assert.throws(() => validate({ ...p, target: '400' }))
  assert.throws(() => validate({ ...p, extra: 1 }))
  assert.ok(
    recommendations(p, measure(state, p)).some(
      (x) => x.condition === 'weeklyCompletionBelow70Percent',
    ),
  )
  console.log(
    'Passed 112 days, weekly quotas, schedule edits, history protection and schema checks',
  )
  assert.equal(validate(p).days.length, 7)
  assert.deepEqual(
    p.days.map((x) => sum(Object.values(x.puzzles))),
    [10, 15, 15, 10, 15, 15, 10],
  )
  for (const [k, n] of Object.entries({
    games: 14,
    reviews: 14,
    minutes: 120,
    'hanging-piece': 35,
    'mate-in-one': 35,
    fork: 20,
  })) {
    assert.equal(sum(p.days.map((x) => goals(x)[k] || 0)), n)
  }
  for (page = 0; page < 8; page++) {
    render()
    assert.ok(dom.main.innerHTML.includes(pages[page]))
    assert.ok(!dom.main.innerHTML.includes('NaN'))
  }
  const wrong = structuredClone(p)
  wrong.resources['building-habits'].url = 'javascript:alert(1)'
  assert.throws(() => validate(wrong))
  assert.throws(() => addPlan({ ...p, start: dateAt(p, 6) }))
  addPlan({ ...p, id: 'added', start: dateAt(p, 112) })
  assert.equal(state.plans.length, 17)
  const old = restore([
    {
      start: 350,
      target: 400,
      reflection: 'ok',
      days: p.days.map(() => ({
        games: 1,
        reviews: 1,
        puzzles: 12,
        minutes: 10,
        notes: '<x>',
        rating: 355,
      })),
    },
  ])
  assert.equal(old.logs[p.start].legacy, 12)
  assert.equal(ratingHistory(old).at(-1)[1], 355)
  state = blank()
  w = i = page = 0
  render()
  await document.onchange({
    target: { dataset: { tick: 'hanging-piece' }, checked: true },
  })
  assert.equal(
    restore(JSON.parse(store.get('road2'))).logs[p.start]['hanging-piece'],
    5,
  )
  assert.equal(percent(d, goals(d)), 100)
  const end_time = Date.parse(p.start + 'T12:00') / 1000
  const game = {
    rules: 'chess',
    rated: true,
    time_class: 'rapid',
    url: 'https://example.org/game',
    end_time,
    white: { username: 'Aaa', rating: 360, result: 'win' },
    black: { username: 'bbb', rating: 370, result: 'timeout' },
    pgn: '1.e4',
    time_control: '600+5',
  }
  assert.equal(parseGame(game, 'bbb').result, 'Loss')
  assert.equal(parseGame({ ...game, rated: false }, 'aaa'), undefined)
  const response = (x) => ({ ok: true, json: async () => x })
  fetch = async (url) =>
    response(
      url.endsWith('stats')
        ? { chess_rapid: { last: { rating: 360, date: end_time } } }
        : url.endsWith('archives')
          ? { archives: ['/2026/12'] }
          : { games: [game, game] },
    )
  await chessImport('aaa')
  await chessImport('aaa')
  assert.equal(state.games.length, 1)
  state.logs[p.start].games = 1
  state.entries.push({
    date: p.start,
    reviewed: true,
    lesson: 'look',
    category: categories[0],
  })
  assert.equal(actual(state, p.start).games, 1)
  assert.equal(actual(state, p.start).reviews, 1)
  assert.equal(ratingHistory(state)[0][1], 360)
  for (page = 0; page < 8; page++) render()
  assert.doesNotMatch(settings(), /email|sign in/i)
  assert.ok(sameData({a:1,b:2},{b:2,a:1}))
  assert.ok(!sameData({a:1,b:2},{b:3,a:1}))
  const cfg = {
    project: 'https://example.supabase.co',
    key: 'sb_publishable_mock',
    code: 'a'.repeat(64),
  }
  let remote = { revision: 0, data: null }
  fetch = async (url, options) => {
    assert.equal(url, cfg.project + '/rest/v1/rpc/road_sync')
    assert.equal(options.headers.apikey, cfg.key)
    const { pair_code, known_revision, payload } = JSON.parse(options.body)
    if (pair_code !== cfg.code) return { ok: false }
    if (!payload)
      return response(
        known_revision === remote.revision
          ? { revision: known_revision }
          : structuredClone(remote),
      )
    if (known_revision !== remote.revision) return response({ conflict: true })
    remote = { revision: remote.revision + 1, data: payload }
    return response({ revision: remote.revision })
  }
  await assert.rejects(
    () => rpc({ ...cfg, code: 'b'.repeat(64) }, -1),
    /Sync failed/,
  )
  await assert.rejects(
    () => rpc({ ...cfg, project: 'https:\/\/example.org' }, -1),
    /project URL/,
  )
  await syncNow('connect', cfg)
  assert.equal(pairing.revision, 1)
  assert.ok(!JSON.stringify(remote).includes(cfg.code))
  state.logs[p.start].games = 3
  save()
  await syncNow()
  assert.equal(remote.data.logs[p.start].games, 3)
  assert.equal(pairing.dirty, false)
  state = blank()
  pairing = null
  await syncNow('connect', cfg)
  assert.equal(state.logs[p.start].games, 3)
  const originalFetch=fetch
  fetch=async (...args)=>{
    const result=await originalFetch(...args)
    state.logs[p.start].minutes=18
    save()
    return result
  }
  await checkForUpdates()
  assert.equal(pairing.dirty,true)
  fetch=originalFetch
  await syncNow()
  assert.equal(remote.data.logs[p.start].minutes,18)
  remote.data.logs[p.start].games = 4
  remote.revision++
  await syncNow()
  assert.equal(state.logs[p.start].games, 4)
  remote.revision++
  state.logs[p.start].games = 5
  save()
  await syncNow()
  assert.match(statusText, /Newer cloud copy/)
  assert.equal(remote.data.logs[p.start].games, 4)
  assert.equal(pairing.dirty, true)
  await syncNow('load')
  assert.equal(state.logs[p.start].games, 4)
  assert.equal(pairing.dirty, false)
  assert.ok(!JSON.stringify(state).includes(cfg.code))
  console.log(
    'Passed pairing, two-device sync, credential isolation and stale write checks',
  )
  const transferred = restore(JSON.parse(JSON.stringify(state)))
  assert.deepEqual(transferred, state)
  console.log(
    'Passed plan, views, persistence, migration, game import and backup transfer tests',
  )
}
const run = new Function(
  'dom',
  'store',
  'assert',
  'document',
  'localStorage',
  'matchMedia',
  'location',
  'navigator',
  'alert',
  'confirm',
  'fetch',
  files.join('\n') + '\nreturn (' + test.toString() + ')()',
)
run(
  dom,
  store,
  assert,
  document,
  localStorage,
  () => ({}),
  { protocol: 'file:' },
  {},
  () => {},
  () => true,
).catch((err) => {
  console.error(err)
  process.exitCode = 1
})

const assets = new Set(fs.readdirSync('site'))
const manifest = JSON.parse(
  fs.readFileSync('site/manifest.webmanifest', 'utf8'),
)
const html = fs.readFileSync('site/index.html', 'utf8')
const worker = fs.readFileSync('site/sw.js', 'utf8')
const publish = fs.readFileSync('publish.sh', 'utf8')
for (const [, file] of html.matchAll(/(?:src|href)="([^"]+)"/g))
  assert.ok(assets.has(file), file)
for (const icon of manifest.icons) {
  const png = fs.readFileSync('site/' + icon.src)
  assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes)
}
for (const file of assets) {
  assert.ok(publish.includes(file), file)
  if (file !== 'sw.js') assert.ok(worker.includes("'" + file + "'"), file)
}
console.log('Passed asset, manifest, offline list and publication checks')
