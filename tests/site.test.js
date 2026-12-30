// Runs the real site in Chrome against a fake API. Start with: npm test
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build, preview } from 'vite'
import { openBrowser } from './browser.js'
import { CODE, startFakeApi } from './fakeApi.js'

const PHOTO = fileURLToPath(new URL('./photo.png', import.meta.url))
const BUILD = 'node_modules/.test-build'
let api, page, siteUrl, jajaUrl
const sites = []

// Test a built copy: it loads one file per page, where the dev server sends dozens.
async function startSite(outDir, port) {
  await build({ mode: 'development', logLevel: 'error', build: { outDir, emptyOutDir: true, minify: false } })
  const site = await preview({ logLevel: 'error', build: { outDir }, preview: { host: '127.0.0.1', port } })
  sites.push(site)
  return `http://127.0.0.1:${site.httpServer.address().port}`
}

before(async () => {
  api = await startFakeApi()
  process.env.VITE_API_URL = api.url // wins over .env, so the live API is never used
  process.env.NODE_ENV = 'development' // keeps React's warnings, which fail the tests

  siteUrl = await startSite(BUILD, 5199)
  Object.assign(process.env, {
    VITE_APP_NAME: 'JajaHub', VITE_HOSTEL_NAME: 'Jaja', VITE_SLOGAN: 'The Marketplace of Kings', VITE_THEME: 'jaja',
  })
  jajaUrl = await startSite(`${BUILD}-jaja`, 5299)
  page = await openBrowser(siteUrl)
})

after(async () => {
  await page?.close()
  for (const site of sites) await site.close()
  api?.close()
})

// Every test starts logged out, on a phone-sized screen, with fresh data.
beforeEach(async () => {
  await page.resetBeforeLoad()
  await page.goto('/favicon.svg') // leaves the last test's page
  await page.setWidth(360)
  api.reset()
  await startWithToken(null)
  page.errors.length = 0
})

afterEach(() => assert.deepEqual(page.errors, [], 'console errors'))

// Sets the saved token on the next page load, before the site's code runs.
// It only happens once, so logging in or out during a test still works.
let starts = 0
async function startWithToken(token) {
  await page.beforeLoad(`if (Number(sessionStorage.start || 0) < ${++starts}) {
    sessionStorage.start = ${starts}
    localStorage.clear()
    ${token ? `localStorage.setItem('token', '${token}')` : ''}
  }`)
}

async function openAs(email, path) {
  await startWithToken(api.tokenOf(email))
  await page.goto(path)
}

const isLoggedIn = () => page.run(`localStorage.getItem('token') !== null`)

// ---------- Browsing ----------

test('home page shows the name, slogan and tabs', async () => {
  await page.goto('/')
  await page.seeText('Connecting El-Kanemi vendors to residents.')
  await page.seeText('Find what you need, check the seller is open, then message them or go to their room.')
  assert.equal(await page.run('document.title'), 'ElkaHub')
  assert.equal(await page.run(`document.querySelector('.logo').innerText`), 'ElkaHub')
  assert.equal(await page.run(`document.querySelector('header').innerText.includes('Vendors')`), false)
  assert.equal(await page.count('.tabs a'), 2)
})

// Text of every product card title, in order
const titles = () => page.run(`[...document.querySelectorAll('.card h3')].map((el) => el.innerText)`)
const cardCount = (n) => page.waitFor(`document.querySelectorAll('.card').length === ${n}`, `${n} products`)
const scrollDown = () => page.run('window.scrollTo(0, document.documentElement.scrollHeight)')

test('scrolling loads more products, 12 at a time, without duplicates', async () => {
  api.addProducts(16) // 30 in total
  await page.goto('/')
  await cardCount(12)
  assert.match(api.requestsTo('GET /products')[0].query, /amount=12&sort=-_id/)

  api.addProducts(1) // pushes "Item 19" onto the second page, so the API repeats it
  await scrollDown()
  await cardCount(23)
  await scrollDown()
  await cardCount(30)
  const all = await titles()
  assert.equal(new Set(all).size, 30)
  assert.equal(all.at(-1), 'Item 1')
  assert.equal(api.requestsTo('GET /products').length, 3)
  assert.equal(await page.run(`document.body.innerText.includes('Load more')`), false)
})

test('Load more button works when scrolling is not detected', async () => {
  await page.beforeLoad('delete window.IntersectionObserver')
  await page.goto('/')
  await cardCount(12)
  await page.click('Load more')
  await cardCount(14)
})

test('the back button returns to the same place in the list', async () => {
  api.addProducts(26) // 40 in total
  for (const start of ['/', `/vendors/${api.idOf('ada@test.com')}`]) {
    await page.goto(start)
    await cardCount(12)
    await scrollDown()
    await cardCount(24)
    await page.run(`document.querySelectorAll('.card')[15].scrollIntoView()`)
    await page.run('new Promise((done) => setTimeout(done, 200))')
    const before = await page.run('scrollY')
    assert.ok(before > 500)
    const loaded = await page.count('.card')

    await page.run(`document.querySelectorAll('.card a')[15].click()`)
    await page.seeText('Log in to see the room number')
    await page.waitFor(`location.pathname.startsWith('/products/') && !!document.querySelector('.product')`)
    assert.equal(await page.run('scrollY'), 0)
    await page.run('history.back()')
    await page.waitFor(`document.querySelectorAll('.card').length >= ${loaded}`)
    assert.ok(Math.abs((await page.run('scrollY')) - before) <= 2, `${start} went to ${await page.run('scrollY')}, not ${before}`)
  }
})

test('a new search starts again from the top', async () => {
  api.addProducts(16)
  await page.goto('/')
  await cardCount(12)
  await scrollDown()
  await cardCount(24)
  await page.fill({ name: 'item 2' })
  await page.click('Search')
  await cardCount(11) // Item 2 and Item 20 to 29
  assert.equal((await titles())[0], 'Item 29')
  assert.equal(await page.run('scrollY'), 0)
})

test('sorting by price restarts the list and stays in the URL', async () => {
  const choose = (value) => page.run(`{
    const el = document.querySelector('#sort')
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, '${value}')
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }`)
  await page.goto('/')
  await cardCount(12)
  await scrollDown()
  await cardCount(14)
  await choose('price-low')
  await page.seePath('/?sort=price-low')
  await cardCount(12)
  assert.equal((await titles())[0], 'Item 1')
  assert.equal(await page.run('scrollY'), 0)

  await page.fill({ name: 'item' })
  await page.click('Search')
  await page.seePath('/?sort=price-low&name=item')
  await choose('price-high')
  await page.waitFor(`document.querySelector('.card h3')?.innerText === 'Item 14'`)
  assert.match(api.requestsTo('GET /products').at(-1).query, /sort=-price%2C_id/)
  await choose('newest')
  await page.seePath('/?name=item')
})

test('product search handles special characters and the back button', async () => {
  await page.goto('/')
  await page.fill({ name: 'item (1' })
  await page.click('Search')
  await page.seeText('Nothing found for "item (1"')
  await page.fill({ name: 'item 14' })
  await page.click('Search')
  await page.waitFor(`document.querySelectorAll('.card').length === 1`)
  await page.run('history.back()')
  await page.seeText('Nothing found for "item (1"')
})

test('"Open now" lists only open vendors', async () => {
  await page.goto('/')
  await page.waitFor(`document.querySelectorAll('.open-now li').length === 2`)
  const text = await page.run(`document.querySelector('.open-now').innerText`)
  assert.ok(!text.includes('Room 9 Gadgets'))
})

test('vendor search filters the list', async () => {
  await page.goto('/')
  await page.click('Vendors')
  await page.seeText('Room 9 Gadgets')
  await page.fill({ name: 'mama' })
  await page.click('Search')
  await page.waitFor(`document.querySelectorAll('.vendor-list li').length === 1`)
  await page.fill({ name: 'zzz' })
  await page.click('Search')
  await page.seeText('Nothing found for "zzz"')
})

test('"Open now" on the Vendors page shows only open vendors', async () => {
  await page.goto('/vendors')
  await page.seeText('Room 9 Gadgets')
  await page.click('Open now')
  await page.seePath('/vendors?open=1')
  await page.waitFor(`document.querySelectorAll('.vendor-list li').length === 2`)
  await page.fill({ name: 'room 9' })
  await page.click('Search')
  await page.seeText('No open vendors found for "room 9".')
  await page.click('Open now')
  await page.seePath('/vendors?name=room+9')
  await page.waitFor(`document.querySelectorAll('.vendor-list li').length === 1`)
})

test('visitors get Log in and Sign up, and both fit on a small phone', async () => {
  await page.setWidth(320)
  await page.goto('/')
  await page.click('Sign up')
  await page.seePath('/register')
  assert.ok(await page.run('document.documentElement.scrollWidth <= innerWidth'))
  assert.ok(await page.run(`document.querySelector('.sign-up').getBoundingClientRect().right <= 320`))
})

test('unknown pages say so', async () => {
  await page.goto('/nothing-here')
  await page.seeText('Page not found')
})

// ---------- Login ----------

test('visitors log in to see the room number and return to the product', async () => {
  await page.goto('/')
  await page.seeText('Item 14')
  await page.run(`document.querySelector('.card a').click()`)
  await page.seeText('Log in to see the room number')
  assert.equal(await page.run(`document.body.innerText.includes('B12')`), false)
  const productPath = await page.run('location.pathname')

  await page.click('Log in to see the room number')
  await page.fill({ email: 'ada@test.com', password: 'wrong' })
  await page.submit()
  await page.seeText('Wrong password')
  await page.fill({ password: 'secret1' })
  await page.submit()
  await page.seePath(productPath)
  await page.seeText('Room B12')
})

// ---------- Contacting a vendor ----------

const whatsappLink = () => page.run(`document.querySelector('a[href^="https://wa.me/"]')?.href`)

test('product and vendor pages show who to ask for and a WhatsApp button', async () => {
  await openAs('tunde@test.com', '/')
  await page.seeText('Item 14')
  await page.run(`document.querySelector('.card a').click()`)
  await page.seeText('Message on WhatsApp')
  await page.seeText('Ask for Ada')
  assert.equal(
    await whatsappLink(),
    'https://wa.me/2348012345678?text=' +
      encodeURIComponent('Hi, I saw Item 14 (₦21,000) on ElkaHub. Is it available?'),
  )
  await page.click("Ada's Snacks")
  await page.waitFor(`location.pathname.startsWith('/vendors/')`)
  await page.seeText('Ask for Ada')
  assert.equal(await whatsappLink(), `https://wa.me/2348012345678?text=${encodeURIComponent('Hi, I found you on ElkaHub.')}`)
})

test('no WhatsApp button for a vendor without a number', async () => {
  await openAs('ada@test.com', `/vendors/${api.idOf('tunde@test.com')}`)
  await page.seeText('Ask for Tunde')
  assert.equal(await whatsappLink(), undefined)
})

test('visitors are asked to log in to contact a vendor', async () => {
  await page.goto(`/vendors/${api.idOf('ada@test.com')}`)
  await page.seeText('Log in to contact this vendor')
  assert.equal(await page.run(`document.body.innerText.includes('Ask for')`), false)
  assert.equal(await whatsappLink(), undefined)
})

test('logging out deletes the token', async () => {
  await openAs('ada@test.com', '/')
  await page.click('Log out')
  await page.seePath('/login')
  assert.equal(await isLoggedIn(), false)
})

test('a 401 logs out and goes to login', async () => {
  await startWithToken('expired')
  await page.goto('/')
  await page.seePath('/login?expired=1')
  assert.ok(api.requestsTo('GET /vendor/profile').length > 0)
  await page.seeText('Please log in again')
  assert.equal(await isLoggedIn(), false)
})

test('password reset', async () => {
  await page.goto('/login')
  await page.click('Forgot your password?')
  await page.fill({ email: 'ada@test.com' })
  await page.click('Send me a code')
  await page.seeText('Check your spam folder')
  await page.seeText('expires in 15 minutes')
  await page.fill({ code: CODE, UserPassword: 'short12' })
  await page.click('Change password')
  await page.seeText('Your password must be at least 8 characters.')
  assert.equal(api.requestsTo('POST /auth/password/change').length, 0)
  await page.fill({ UserPassword: 'longer12' })
  await page.click('Change password')
  await page.seePath('/login')
  await page.seeText('Password changed')
})

// ---------- Sign-up ----------

test('vendor sign-up, resend and verify', async () => {
  await page.goto('/register')
  await page.seeText('Create an account')
  assert.equal(await page.count('[name=roomNum]'), 0, 'buyers are not asked for a room')

  await page.run(`document.querySelector('[value=vendor]').click()`)
  await page.seeText('Everyone can see this.')
  await page.seeText('Logged-in buyers will see this so they know who to ask for.')
  assert.ok(await page.run('businessName.required && roomNum.required'))
  await page.fill({ name: 'Bo', email: 'bo@test.com', password: 'short12', businessName: '  ', roomNum: 'C4' })
  await page.submit()
  await page.seeText('Enter your business name and room number.')
  await page.fill({ businessName: 'Bo Bakes' })
  await page.submit()
  await page.seeText('Your password must be at least 8 characters.')
  assert.equal(api.requestsTo('POST /auth/register').length, 0)
  await page.fill({ password: 'longer12', whatsapp: '0801 234' })
  await page.submit()
  await page.seeText('Enter a valid WhatsApp number')
  await page.fill({ whatsapp: '0801 234-5678' })
  await page.submit()

  await page.seePath('/verify')
  assert.equal(api.requestsTo('POST /auth/register')[0].body.whatsapp, '2348012345678')
  await page.seeText('Check your spam folder')
  await page.seeText('expires in 15 minutes')
  assert.equal(await isLoggedIn(), true)
  await page.click('Send a new code')
  await page.waitFor(`!document.querySelector('.button.secondary').disabled`)
  assert.equal(api.requestsTo('GET /auth/email/code').length, 1)

  await page.fill({ code: '000000' })
  await page.click('Verify')
  await page.seeText('Invalid verification code')
  await page.fill({ code: CODE })
  await page.click('Verify')
  await page.seePath('/dashboard')
  await page.seeText("You're closed")
})

test('sign-up still works when the email fails to send', async () => {
  await page.goto('/register')
  await page.fill({ name: 'Chi', email: 'nomail@test.com', password: 'longer12' })
  await page.submit()
  await page.seePath('/verify')
  await page.seeText("We couldn't send your code")
  assert.equal(await isLoggedIn(), true)
})

// ---------- Dashboard ----------

test('the dashboard needs a vendor login', async () => {
  await page.goto('/dashboard')
  await page.seePath('/login')
})

test('Open/Closed switch', async () => {
  await openAs('tunde@test.com', '/dashboard')
  await page.seeText("You're closed")
  await page.click('Open for buyers')
  await page.seeText("Buyers can see you're open")
  const sent = api.requestsTo('PATCH /vendor/profile')
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0].body, { isOpen: true })
})

test('edit profile', async () => {
  await openAs('tunde@test.com', '/dashboard')
  await page.click('Edit profile')
  await page.fill({ roomNum: 'D9' })
  await page.click('Save changes')
  await page.seeText('Room D9')
})

test('change and clear the WhatsApp number', async () => {
  const lastSaved = () => api.requestsTo('PATCH /vendor/profile').at(-1).body.whatsapp
  await openAs('ada@test.com', '/dashboard/profile')
  await page.fill({ whatsapp: 'call me' })
  await page.click('Save changes')
  await page.seeText('Enter a valid WhatsApp number')
  assert.equal(api.requestsTo('PATCH /vendor/profile').length, 0)
  await page.fill({ whatsapp: '+234 901-234-5678' })
  await page.click('Save changes')
  await page.seePath('/dashboard')
  assert.equal(lastSaved(), '2349012345678')

  await page.click('Edit profile')
  await page.fill({ whatsapp: '' })
  await page.click('Save changes')
  await page.seePath('/dashboard')
  assert.equal(lastSaved(), '')
})

test('add, edit and delete a product', async () => {
  await openAs('tunde@test.com', '/dashboard')
  await page.click('Add product')
  await page.fill({ name: 'Cake', price: '500', description: 'x'.repeat(160) })
  await page.seeText('160/160')
  await page.chooseFile('image', PHOTO)
  await page.click('Add product')
  await page.seePath('/dashboard')
  await page.seeText('₦500')
  const added = api.requestsTo('POST /products')[0].body
  assert.equal(added.inStock, 'true')
  assert.equal(added.image.type, 'image/jpeg', 'photo is converted before upload')

  await page.click('Edit Cake')
  await page.waitFor(`document.querySelector('[name=price]')?.value === '500'`)
  await page.fill({ price: '750' })
  await page.click('In stock')
  await page.click('Save changes')
  await page.seePath('/dashboard')
  await page.seeText('₦750')
  await page.seeText('Out of stock')
  assert.equal(api.requestsTo('PATCH /products')[0].body.image, undefined, 'photo is only sent when replaced')

  await page.click('Delete Cake')
  await page.seeText('Nothing here yet')
})

test('adding a product while closed shows a reminder that opens the shop', async () => {
  await openAs('tunde@test.com', '/dashboard/products/new')
  await addProduct(PHOTO)
  await page.seeText('Product added, but your shop is closed.')
  await page.click('Switch to Open')
  await page.seeText("Buyers can see you're open")
  assert.deepEqual(api.requestsTo('PATCH /vendor/profile')[0].body, { isOpen: true })
})

test('adding a product while open shows no reminder', async () => {
  await openAs('ada@test.com', '/dashboard/products/new')
  await addProduct(PHOTO)
  await page.seeText("Buyers can see you're open")
  assert.equal(await page.run(`document.body.innerText.includes('Product added')`), false)
})

// ---------- Photos ----------

async function addProduct(photo) {
  await page.fill({ name: 'Cake', price: '500', description: 'Fresh' })
  await page.chooseFile('image', photo)
  await page.click('Add product')
}

// Reads the width and height stored in a JPEG file
async function jpegSize(file) {
  const bytes = Buffer.from(await file.arrayBuffer())
  let i = 2
  while (bytes[i + 1] < 0xc0 || bytes[i + 1] > 0xc2) i += 2 + bytes.readUInt16BE(i + 2)
  return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)]
}

test('photos are shrunk to 800px', async () => {
  await openAs('ada@test.com', '/dashboard/products/new')
  await addProduct(PHOTO) // 1600 x 1200
  await page.seePath('/dashboard')
  assert.deepEqual(await jpegSize(api.requestsTo('POST /products')[0].body.image), [800, 600])
})

test("a photo that can't be shrunk is sent as it is, unless it's over 5 MB", async () => {
  const folder = mkdtempSync(join(tmpdir(), 'elkahub-photos-'))
  try {
    const big = join(folder, 'big.jpg')
    const small = join(folder, 'small.jpg')
    writeFileSync(big, Buffer.alloc(5_100_000))
    writeFileSync(small, 'not a real photo')

    await openAs('ada@test.com', '/dashboard/products/new')
    await addProduct(big)
    await page.seeText('That photo is too big. Choose one smaller than 5 MB.')
    assert.equal(api.requestsTo('POST /products').length, 0)

    await addProduct(small)
    await page.seePath('/dashboard')
    const sent = api.requestsTo('POST /products')[0].body.image
    assert.equal(sent.name, 'small.jpg')
    assert.equal(await sent.text(), 'not a real photo')
  } finally {
    rmSync(folder, { recursive: true })
  }
})

test('works without features that older phones lack', async () => {
  await page.beforeLoad(`
    delete AbortSignal.timeout
    delete window.createImageBitmap
    delete Array.prototype.at
    delete Object.hasOwn
    delete window.structuredClone
  `)
  await openAs('ada@test.com', '/dashboard/products/new')
  await addProduct(PHOTO)
  await page.seePath('/dashboard')
  await page.seeText('Cake')
  assert.deepEqual(await jpegSize(api.requestsTo('POST /products')[0].body.image), [800, 600])
})

// ---------- Sharing ----------

const fakeShare = (code) =>
  `Object.defineProperty(navigator, 'share', { configurable: true, value: ${code} })`
const fakeClipboard = `Object.defineProperty(navigator, 'clipboard', {
  value: { writeText: async (text) => { window.copied = text } } })`

test('Share opens the phone share menu with the vendor link', async () => {
  await page.beforeLoad(fakeShare('async (data) => { window.shared = data }'))
  await page.goto('/vendors')
  await page.click('Vendors')
  await page.seeText('Mama T Kitchen')
  await page.run(`document.querySelector('.vendor-list a').click()`)
  await page.click('Share')
  await page.waitFor('window.shared')
  assert.equal(await page.run('shared.url === location.origin + location.pathname'), true)
})

test('Share my page copies the link when there is no share menu', async () => {
  await page.beforeLoad(`${fakeShare('undefined')}; ${fakeClipboard}`)
  await openAs('tunde@test.com', '/dashboard')
  await page.click('Share my page')
  await page.seeText('Link copied')
  const id = api.idOf('tunde@test.com')
  assert.equal(await page.run(`copied === location.origin + '/vendors/${id}'`), true)
})

test('closing the share menu shows nothing', async () => {
  await page.beforeLoad(`${fakeShare(`async () => {
    window.menuClosed = true
    throw new DOMException('Share canceled', 'AbortError')
  }`)}; ${fakeClipboard}`)
  await openAs('tunde@test.com', '/dashboard')
  await page.click('Share my page')
  await page.waitFor('window.menuClosed')
  assert.equal(await page.run(`document.querySelector('.share [role=status]').innerText`), '')
  assert.equal(await page.run('window.copied === undefined'), true)
})

test('subscriptions are never mentioned', async () => {
  await openAs('tunde@test.com', '/dashboard/products/new')
  await page.fill({ name: 'Not subscribed', price: '1', description: 'x' })
  await page.chooseFile('image', PHOTO)
  await page.click('Add product')
  await page.seeText("You can't manage products right now.")
})

// ---------- Counting visits ----------

test('the live site counts each visit once, and a failure changes nothing', async () => {
  const live = 'https://elkahub.test'
  const outDir = `${BUILD}-live`
  const before = { ...process.env }
  Object.assign(process.env, { VITE_API_URL: `${live}/market/v1`, NODE_ENV: 'production' })
  try {
    await build({ mode: 'production', logLevel: 'error', build: { outDir, emptyOutDir: true } })
  } finally {
    Object.assign(process.env, before)
  }

  const visits = []
  let visitStatus = 200
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
  const answer = async ({ url, method, headers, postData }) => {
    const { pathname, search } = new URL(url)
    if (pathname === '/market/v1/visits') {
      visits.push({ method, postData, loggedIn: 'Authorization' in headers })
      return { status: visitStatus }
    }
    if (pathname.startsWith('/market/v1')) {
      const res = await fetch(api.url + pathname.replace('/market/v1', '') + search, { headers })
      return { status: res.status, type: 'application/json', body: await res.text() }
    }
    const file = extname(pathname) ? pathname : '/index.html'
    return { type: types[extname(file)], body: readFileSync(join(outDir, file)) }
  }

  await page.pretendToBe(live, answer)
  try {
    await page.goto(live)
    await page.seeText('Item 14')
    await page.waitFor(`sessionStorage.visited === '1'`)
    await page.click('Vendors')
    await page.seeText('Room 9 Gadgets')
    await page.goto(`${live}/login`) // a full page load in the same visit
    await page.seeText('Forgot your password?')
    assert.deepEqual(visits, [{ method: 'POST', postData: undefined, loggedIn: false }])

    // The API failing or being out of reach shows nothing, with storage blocked too
    await page.beforeLoad(`Object.defineProperty(window, 'sessionStorage', {
      get() { throw new DOMException('Access is denied', 'SecurityError') },
    })`)
    for (const [i, status] of [500, 401, 0].entries()) {
      visitStatus = status
      await page.goto(`${live}/?try=${i}`)
      await page.waitFor(`location.search === '?try=${i}'`)
      await page.seeText('Item 14')
      assert.equal(visits.length, i + 2)
      assert.equal(await page.count('.message'), 0)
      assert.equal(await page.run('location.pathname'), '/')
    }
  } finally {
    await page.stopPretending()
    await page.resetBeforeLoad()
  }

  // The same build on localhost doesn't count
  const local = await preview({ logLevel: 'error', build: { outDir }, preview: { host: '127.0.0.1', port: 5399 } })
  sites.push(local)
  const url = `http://127.0.0.1:${local.httpServer.address().port}`
  await page.pretendToBe(live, answer)
  try {
    const seen = visits.length
    await page.goto(`${url}/login`)
    await page.seeText('Forgot your password?')
    assert.equal(await page.run('sessionStorage.visited === undefined'), true)
    assert.equal(visits.length, seen)
  } finally {
    await page.stopPretending()
  }
})

// ---------- Look ----------

test('fonts and colours', async () => {
  await page.goto('/')
  await page.seeText('Item 14')
  await page.run('document.fonts.ready.then(() => true)')
  assert.match((await page.fontsUsed('.price')).join(), /^IBM Plex Mono[^,]*$/)
  assert.match((await page.fontsUsed('h1')).join(), /^IBM Plex Sans[^,]*$/)
  assert.equal(await page.style('body', 'backgroundColor'), 'rgb(0, 0, 0)')
  assert.equal(await page.style('.logo', 'color'), 'rgb(210, 166, 255)')
  assert.equal(await page.style('.search .button', 'backgroundColor'), 'rgb(89, 194, 255)')
  assert.equal(await page.style('.search input', 'borderTopColor'), 'rgb(98, 107, 122)')

  await page.goto('/vendors')
  await page.seeText('Room 9 Gadgets')
  assert.equal(await page.style('.badge.closed', 'color'), 'rgb(138, 145, 158)')
})

test('dark is the default, and the choice of light mode is remembered', async () => {
  const theme = () => page.run('document.documentElement.dataset.theme')
  const themeColor = () => page.run(`document.querySelector('meta[name="theme-color"]').content`)
  // Notes the theme once the HTML is read, which is before React starts
  await page.beforeLoad(`document.addEventListener('readystatechange', () => {
    window.firstTheme ??= document.documentElement.dataset.theme
  })`)

  for (const [url, dark] of [['/', '#000000'], [jajaUrl, '#0a1230']]) {
    await page.goto(url)
    await page.seeText('Item 14')
    assert.equal(await theme(), 'dark')
    assert.equal(await themeColor(), dark)

    await page.click('Switch to light mode')
    await page.waitFor(`!!document.querySelector('[aria-label="Switch to dark mode"]')`)
    assert.equal(await themeColor(), '#ffffff')
    assert.equal(await page.style('body', 'backgroundColor'), 'rgb(255, 255, 255)')

    await page.goto(new URL('/vendors', new URL(url, siteUrl)).href)
    await page.seeText('Room 9 Gadgets')
    assert.equal(await page.run('window.firstTheme'), 'light')
    assert.equal(await themeColor(), '#ffffff')

    await page.click('Switch to dark mode')
    assert.equal(await theme(), 'dark')
    assert.equal(await themeColor(), dark)
    assert.equal(await page.run(`localStorage.getItem('theme')`), 'dark')
  }
})

test('the site works when localStorage is blocked', async () => {
  await page.beforeLoad(`Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Access is denied', 'SecurityError') },
  })`)
  await page.goto('/login')
  await page.click('Switch to light mode')
  assert.equal(await page.style('body', 'backgroundColor'), 'rgb(255, 255, 255)')
  await page.fill({ email: 'ada@test.com', password: 'secret1' })
  await page.submit()
  await page.seeText('Log out')
  await page.click('Log out')
  await page.seeText('Sign up')
})

test('text, buttons and field borders are easy to see in every theme', () => {
  const brightness = (hex) => {
    const [r, g, b] = hex.match(/\w\w/g).map((c) => parseInt(c, 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a, b) => {
    const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y)
    return (high + 0.05) / (low + 0.05)
  }
  for (const file of ['default', 'jaja']) {
    const css = readFileSync(new URL(`../src/themes/${file}.css`, import.meta.url), 'utf8')
    const palettes = css.split("[data-theme='light']")
    assert.equal(palettes.length, 2)
    palettes.forEach((palette, i) => {
      const colors = Object.fromEntries([...palette.matchAll(/--([\w-]+): (#\w{6})/g)].map((m) => [m[1], m[2]]))
      const check = (name, on, least) => {
        const ratio = contrast(colors[name], colors[on])
        assert.ok(ratio >= least, `${file} ${i ? 'light' : 'dark'}: ${name} on ${on} is ${ratio.toFixed(2)}, needs ${least}`)
      }
      for (const on of ['bg', 'card']) {
        for (const name of ['text', 'muted', 'main', 'logo', 'open', 'closed', 'red']) check(name, on, 4.5)
        check('input-border', on, 3)
        check('border', on, 1.6)
      }
    })
  }
})

test('JajaHub has its own slogan, crown, colours and tab icon', async () => {
  await page.goto(jajaUrl)
  await page.seeText('Connecting Jaja vendors to residents.')
  await page.seeText('Item 14')
  assert.equal(await page.run('document.title'), 'JajaHub')
  assert.equal(await page.run(`document.querySelector('h1').innerText`), 'The Marketplace of Kings')
  assert.equal(await page.run(`[...document.querySelectorAll('h2')].at(-1).innerText`), 'For sale in the hostel')
  assert.match(await page.run(`document.querySelector('meta[name="description"]').content`), /^JajaHub: The Marketplace of Kings\. Connecting Jaja/)
  assert.equal(await page.count('.logo svg'), 1)
  assert.equal(await page.style('.logo', 'color'), 'rgb(255, 201, 60)')
  assert.equal(await page.style('body', 'backgroundColor'), 'rgb(10, 18, 48)')
  assert.match(await page.run(`fetch('/favicon.svg').then((res) => res.text())`), /#0a1230.*#ffc93c/)
})

test('nothing from JajaHub is on ElkaHub', async () => {
  await page.goto('/')
  await page.seeText('Item 14')
  assert.equal(await page.run(`document.querySelector('h1').innerText`), 'For sale in the hostel')
  assert.equal(await page.count('.logo svg'), 0)
  assert.match(await page.run(`document.querySelector('meta[name="description"]').content`), /^ElkaHub: connecting El-Kanemi/)
  const files = readdirSync(BUILD, { recursive: true }).filter((file) => /\.(html|css|js|svg)$/.test(file))
  assert.ok(files.length >= 4)
  for (const file of files) {
    // The build tool's comments name source files, so they are ignored
    const text = readFileSync(join(BUILD, file), 'utf8').replace(/^\/\/#(end)?region.*$/gm, '')
    assert.doesNotMatch(text, /jajahub|marketplace of kings|#ffc93c|#0a1230/i, file)
  }
})

test('nothing overflows on a small phone', async () => {
  for (const site of [siteUrl, jajaUrl]) {
    for (const email of [null, 'ada@test.com']) {
      await (email ? openAs(email, site) : startWithToken(null))
      await page.setWidth(320)
      const paths = [['/', 'Item 14'], ['/vendors', email ? 'Room B12' : 'Room 9 Gadgets']]
      if (email) paths.push(['/dashboard', 'Item 14'], ['/dashboard/products/new', 'Photo'])
      for (const [path, text] of paths) {
        await page.goto(site + path)
        await page.seeText(text)
        await page.seeText(email ? 'Log out' : 'Log in')
        assert.ok(await page.run('document.documentElement.scrollWidth <= innerWidth'), `${site}${path} scrolls sideways`)
        assert.ok(await page.run(`[...document.querySelectorAll('nav > *')].every((el) =>
          el.getBoundingClientRect().right <= innerWidth - 8 && el.scrollWidth <= el.clientWidth + 1)`), `${site}${path} navbar is cut off`)
      }
    }
  }
})
