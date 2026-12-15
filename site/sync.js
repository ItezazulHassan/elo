let importId = 0
async function chessImport(user) {
  const id = ++importId,
    original = state
  check(/^[\w-]{2,50}$/.test(user), 'Enter your Chess.com username')
  async function get(path) {
    const res = await fetch(
      'https://api.chess.com/pub/player/' + user + '/' + path,
      { signal: AbortSignal.timeout(20000) },
    )
    check(
      res.ok,
      'Chess.com returned ' + res.status + '. Check username or retry later.',
    )
    return res.json()
  }
  const failures = []
  async function available(path) {
    try {
      return await get(path)
    } catch (err) {
      failures.push(err.message)
      return null
    }
  }
  const stats = (await available('stats'))?.chess_rapid?.last
  const archives = (await available('games/archives'))?.archives || []
  const loaded = new Set(state.user === user ? state.loadedMonths || [] : [])
  const games = new Map(
    state.user === user ? state.games.map((g) => [g.url, g]) : [],
  )
  for (const archive of [...archives].reverse()) {
    const month = archive.match(/\d{4}\/\d{2}$/)?.[0]
    if (!month || (loaded.has(month) && !archives.slice(-2).includes(archive)))
      continue
    const data = await available('games/' + month)
    if (!data) continue
    loaded.add(month)
    for (const raw of data.games) {
      const g = parseGame(raw, user)
      if (g) games.set(g.url, g)
    }
  }
  check(stats || loaded.size || !failures.length, failures[0])
  const patch = {
    loadedMonths: [...loaded].sort(),
    user,
    games: [...games.values()].sort((a, b) => b.end - a.end),
    stats: stats
      ? { rating: stats.rating, date: iso(new Date(stats.date * 1000)) }
      : state.user === user
        ? state.stats
        : null,
  }
  if (state !== original || id !== importId) return
  restore({ ...state, ...patch })
  if (failures.length) syncStatus('Partial Chess.com update. Retry in Games.')
  if (
    Object.keys(patch).every(
      (k) => JSON.stringify(state[k]) === JSON.stringify(patch[k]),
    )
  )
    return
  Object.assign(state, patch)
  save()
}

// The pairing code is kept outside exported training data and sent only in POST bodies.
let pairing = null,
  busy = false,
  pendingTimer,
  statusText = ''
function syncStatus(text) {
  statusText = text
  const el = document.querySelector('#syncStatus')
  if (el) el.textContent = text
}
async function rpc(config, revision, payload = null) {
  const { project, key, code } = config
  check(
    /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(project),
    'Check the Supabase project URL.',
  )
  check(/^sb_publishable_[\w-]+$/.test(key), 'Use a publishable key only.')
  check(/^[a-f0-9]{64}$/.test(code), 'Check the 64-character pairing code.')
  const res = await fetch(project + '/rest/v1/rpc/road_sync', {
    method: 'POST',
    redirect: 'error',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pair_code: code,
      known_revision: revision,
      payload,
    }),
    signal: AbortSignal.timeout(20000),
  })
  check(
    res.ok,
    'Sync failed. Check your connection, project settings and pairing code.',
  )
  const result = await res.json()
  check(
    !result.conflict,
    'Newer cloud copy. Export a backup before loading it in Settings.',
  )
  check(Number.isSafeInteger(result.revision), 'Invalid sync response.')
  return result
}
function queueSync() {
  clearTimeout(pendingTimer)
  syncStatus('Changes saved locally · sync pending')
  pendingTimer = setTimeout(() => syncNow(), 1400)
}
function editing() {
  return dialog.open || document.activeElement?.matches('input,textarea,select')
}
async function syncNow(mode = 'auto', config = pairing) {
  if (!config || busy || (mode === 'auto' && !config.dirty && editing())) return
  busy = true
  clearTimeout(pendingTimer)
  syncStatus('Syncing…')
  const before = JSON.stringify(state)
  const connecting = mode === 'connect',
    forceRead = connecting || mode === 'load'
  const writing = !forceRead && config.dirty
  try {
    let result = await rpc(
      config,
      forceRead ? -1 : config.revision,
      writing ? state : null,
    )
    if (!writing && (forceRead || result.revision !== config.revision)) {
      check(
        before === JSON.stringify(state) && !dialog.open,
        'Local edits detected. Try sync again.',
      )
      if (mode === 'auto' && editing()) {
        syncStatus('Sync paused while editing')
        return
      }
      if (result.revision === 0 && connecting) {
        if (
          !confirm(
            'Start syncing this browser’s progress to your empty Supabase project?',
          )
        )
          return
        result = await rpc(config, 0, state)
      } else {
        const incoming = restore(result.data)
        if (
          forceRead &&
          !confirm(
            'Replace this device’s progress with the cloud copy? Export any local changes first.',
          )
        )
          return
        state = incoming
        selectCurrent()
      }
    }
    pairing = {
      ...config,
      revision: result.revision,
      dirty: writing && before !== JSON.stringify(state),
    }
    persist()
    syncStatus('Synced · revision ' + pairing.revision)
    if (forceRead || (!writing && result.data)) render()
    if (pairing.dirty) queueSync()
  } catch (err) {
    syncStatus(err.message)
    if (mode !== 'auto') alert(err.message)
  } finally {
    busy = false
    if (statusText === 'Syncing…') syncStatus('Sync canceled')
  }
}
