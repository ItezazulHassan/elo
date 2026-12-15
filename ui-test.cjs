const { chromium } = require('playwright')
const fs = require('fs'),
  assert = require('assert/strict')
const http = require('http')
const output = process.env.UI_SCREENSHOTS
if (output) fs.mkdirSync(output, { recursive: true })
const server = http.createServer((req, res) => {
  const file = req.url === '/' ? 'index.html' : req.url.slice(1)
  if (!fs.readdirSync('site').includes(file)) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'Content-Type',
    {
      js: 'application/javascript',
      html: 'text/html; charset=utf-8',
      css: 'text/css',
      svg: 'image/svg+xml',
      png: 'image/png',
      webmanifest: 'application/manifest+json',
    }[file.split('.').pop()],
  )
  res.end(fs.readFileSync('site/' + file))
})
server.listen(0, '127.0.0.1', async () => {
  const origin = 'http://127.0.0.1:' + server.address().port
  let b
  try {
    b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    const errors = []
    for (const width of [1440, 390, 320, 768, 1024, 1100]) {
      const p = await b.newPage({
        viewport: { width, height: width === 390 ? 844 : 900 },
        isMobile: width <= 390,
        hasTouch: width <= 390,
        colorScheme: width === 320 ? 'dark' : 'light',
      })
      p.setDefaultTimeout(5000)
      await p.clock.setFixedTime(new Date(2026, 11, 15, 12, 0))
      await p.route('**/*', (r) =>
        r.request().url().startsWith(origin) ? r.continue() : r.abort(),
      )
      p.on('pageerror', (e) => {
        console.error(e.message)
        errors.push(e.message)
      })
      p.on('dialog', (d) => {
        errors.push(d.message())
        return d.dismiss()
      })
      await p.goto(origin)
      await p.waitForSelector('main h1')
      const go = async (j) => {
        if (j >= 4 && width <= 1050) {
          await p.locator('.more').click()
          await p.locator('dialog [data-do=page' + j + ']').click()
        } else await p.locator('nav [data-do=page' + j + ']').click()
      }
      for (let j = 0; j < 8; j++) {
        if (j) await go(j)
        assert.equal(
          await p.locator('h1').innerText(),
          await p
            .locator('nav [data-do=page' + j + ']')
            .getAttribute('aria-label'),
        )
        const problems = await p.evaluate(() =>
          [
            ...document.querySelectorAll(
              'main,section,.row,button,form,article,.task,body',
            ),
          ]
            .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
            .map((e) => [
              e.className,
              e.textContent.slice(0, 18),
              e.scrollWidth - e.clientWidth,
            ]),
        )
        if (problems.length) {
          console.log(width, j, problems.slice(0, 4))
          errors.push('overflow')
        }
        if (output && [1440, 390].includes(width) && j === 0)
          await p.screenshot({
            path: output + (width === 390 ? '/mobile.png' : '/desktop.png'),
          })
      }
      if ([390, 1440, 320].includes(width)) {
        const click = (key) =>
          p
            .locator('[data-do="' + key + '"]')
            .first()
            .click()
        const fill = (k, v) => p.locator('dialog [name="' + k + '"]').fill(v)
        const save = async () => {
          await p.locator('dialog .save button').click()
          await p.locator('dialog').waitFor({ state: 'hidden' })
        }
        await go(0)
        await p.locator('[data-field="hanging-piece"]').click()
        assert.equal(
          await p.locator('dialog :focus').getAttribute('name'),
          'hanging-piece',
        )
        if (output && width === 390)
          await p.screenshot({ path: output + '/log-progress.png' })
        await fill('hanging-piece', '3')
        await fill('attempts', '4')
        await fill('time', '22')
        await fill('rating', '361')
        await save()
        await p.reload()
        assert.equal(
          await p.locator('[data-field="hanging-piece"]').innerText(),
          '3 / 5',
        )
        await p.locator('[data-tick="minutes"]').check()
        assert.ok(await p.locator('[data-tick="minutes"]').isChecked())
        await go(2)
        await click('targets')
        await fill('target', '420')
        await save()
        await p.locator('[data-tick^="check:"]').first().check()
        await p.locator('[data-skill]').first().selectOption('Practising')
        await p.locator('[data-do=day1]').click()
        await click('goalsDay')
        await fill('games', '3')
        await save()
        assert.equal(await p.locator('[data-field=games]').innerText(), '0 / 3')
        await p.locator('#week').selectOption('15')
        await click('today')
        assert.equal(await p.locator('#week').inputValue(), '0')
        await go(4)
        await click('new')
        await fill('lesson', 'Check loose pieces')
        await p.locator('dialog input[name=reviewed]').check()
        await p
          .locator('dialog select[name=category]')
          .selectOption({ index: 1 })
        await save()
        assert.ok(
          (await p.locator('main').innerText()).includes('Check loose pieces'),
        )
        await go(5)
        await p.locator('article input').first().check()
        await go(6)
        await p.locator('article details summary').first().click()
        await p.locator('details select').first().selectOption('Mastered')
        assert.ok(
          (
            await p.locator('article details summary').first().innerText()
          ).startsWith('1 of'),
        )
        await go(0)
        await p.locator('.mode').click()
        if (output && width === 390)
          await p.screenshot({ path: output + '/dark-sample.png' })
        await p.keyboard.press('Tab')
        await click('log')
        await p.keyboard.press('Escape')
        assert.ok(!(await p.locator('dialog').isVisible()))
      }
      console.log(width, 'checked')
      await p.close()
    }
    // Isolated desktop and phone sessions, using a mock of the revision RPC.
    const devices = []
    let serverState = { revision: 0 }
    for (const width of [1440, 390]) {
      const device = await b.newPage({
        viewport: { width, height: 844 },
        isMobile: width === 390,
        hasTouch: width === 390,
      })
      devices.push(device)
      device.on('pageerror', (err) => errors.push(err.message))
      device.on('dialog', (d) => d.accept())
      await device.clock.install({ time: new Date(2026, 11, 15, 12, 0) })
      await device.route('**/*', async (route) => {
        const request = route.request()
        if (request.url().startsWith(origin)) return route.continue()
        if (
          request.url() !== 'https://example.supabase.co/rest/v1/rpc/road_sync'
        )
          return route.abort()
        const { known_revision, payload } = request.postDataJSON()
        if (payload) {
          assert.equal(known_revision, serverState.revision)
          serverState = { revision: known_revision + 1, data: payload }
        }
        return route.fulfill({
          json:
            payload || known_revision === serverState.revision
              ? { revision: serverState.revision }
              : serverState,
          headers: { 'Access-Control-Allow-Origin': '*' },
        })
      })
      device.setDefaultTimeout(4500)
      await device.goto(origin)
      if (width === 390) await device.locator('.more').click()
      await device.locator('[data-do=page7]:visible').click()
      await device.fill('[name=project]', 'https://example.supabase.co')
      await device.fill('[name=key]', 'sb_publishable_mock')
      await device.fill('[name=code]', 'a'.repeat(64))
      await device.click('#pair button')
      await device.getByText('Synced · revision 1', { exact: true }).waitFor()
      await device.locator('nav [data-do=page0]').click()
    }
    const [mac, phone] = devices
    const task = '[data-tick="minutes"]'
    await phone.locator(task).focus()
    await mac.locator(task).check()
    await mac.clock.fastForward(1800)
    await mac.getByText('Synced · revision 2', { exact: true }).waitFor()
    await phone.clock.fastForward(16000)
    await phone.getByText('Synced · revision 2', { exact: true }).waitFor()
    assert.ok(await phone.locator(task).isChecked())
    await phone.locator('[data-tick="mate-in-one"]').check()
    await phone.clock.fastForward(1800)
    await phone.getByText('Synced · revision 3', { exact: true }).waitFor()
    await mac.evaluate(() => window.dispatchEvent(new Event('focus')))
    await mac.getByText('Synced · revision 3', { exact: true }).waitFor()
    assert.ok(await mac.locator('[data-tick="mate-in-one"]').isChecked())
    console.log('Passed automatic checklist sync in both directions')
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error(e)
    process.exitCode = 1
  } finally {
    await b?.close()
    server.close()
  }
})
