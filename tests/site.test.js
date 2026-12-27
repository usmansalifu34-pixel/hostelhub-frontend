// Runs the real site in Chrome against a fake API. Start with: npm test
import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { openBrowser } from './browser.js'
import { CODE, startFakeApi } from './fakeApi.js'

const PHOTO = fileURLToPath(new URL('./photo.png', import.meta.url))
let api, site, page

before(async () => {
  api = await startFakeApi()
  process.env.VITE_API_URL = api.url // wins over .env, so the live API is never used
  site = await createServer({
    cacheDir: 'node_modules/.vite-test',
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 5199 },
  })
  await site.listen()
  page = await openBrowser(`http://127.0.0.1:${site.config.server.port}`)
})

after(async () => {
  await page?.close()
  await site?.close()
  api?.close()
})

// Every test starts logged out, on a phone-sized screen, with fresh data.
beforeEach(async () => {
  await page.goto('/favicon.svg')
  await page.run('localStorage.clear()')
  await page.setWidth(360)
  api.reset()
  page.errors.length = 0
})

afterEach(() => assert.deepEqual(page.errors, [], 'console errors'))

async function openAs(email, path) {
  await page.run(`localStorage.setItem('token', ${JSON.stringify(api.tokenOf(email))})`)
  await page.goto(path)
}

const isLoggedIn = () => page.run(`localStorage.getItem('token') !== null`)

// ---------- Browsing ----------

test('home page shows the name, slogan and tabs', async () => {
  await page.goto('/')
  await page.seeText('Connecting El-Kanemi vendors to residents.')
  assert.equal(await page.run('document.title'), 'ElkaHub')
  assert.equal(await page.run(`document.querySelector('.logo').innerText`), 'ElkaHub')
  assert.equal(await page.run(`document.querySelector('header').innerText.includes('Vendors')`), false)
  assert.equal(await page.count('.tabs a'), 2)
})

test('products come 12 to a page', async () => {
  await page.goto('/')
  await page.seeText('Item 14')
  assert.equal(await page.count('.card'), 12)
  assert.match(api.requestsTo('GET /products')[0].query, /amount=12/)

  await page.click('Next')
  await page.seePath('/?page=2')
  await page.waitFor(`document.querySelectorAll('.card').length === 2`)
  assert.ok(await page.run(`[...document.querySelectorAll('.pager button')].at(-1).disabled`), 'Next is disabled')

  await page.click('Previous')
  await page.seeText('Item 14')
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

test('logging out deletes the token', async () => {
  await openAs('ada@test.com', '/')
  await page.click('Log out')
  await page.seePath('/login')
  assert.equal(await isLoggedIn(), false)
})

test('a 401 logs out and goes to login', async () => {
  await page.run(`localStorage.setItem('token', 'expired')`)
  await page.goto('/')
  await page.seePath('/login?expired=1')
  await page.seeText('Please log in again')
  assert.equal(await isLoggedIn(), false)
})

test('password reset', async () => {
  await page.goto('/login')
  await page.click('Forgot your password?')
  await page.fill({ email: 'ada@test.com' })
  await page.click('Send me a code')
  await page.seeText('Check your spam folder')
  await page.fill({ code: CODE, UserPassword: 'secret2' })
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
  await page.seeText('This is the name visitors will see.')
  assert.ok(await page.run('businessName.required && roomNum.required'))
  await page.fill({ name: 'Bo', email: 'bo@test.com', password: 'secret1', businessName: '  ', roomNum: 'C4' })
  await page.submit()
  await page.seeText('Enter your business name and room number.')
  await page.fill({ businessName: 'Bo Bakes' })
  await page.submit()

  await page.seePath('/verify')
  await page.seeText('Check your spam folder')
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
  await page.fill({ name: 'Chi', email: 'nomail@test.com', password: 'secret1' })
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

test('subscriptions are never mentioned', async () => {
  await openAs('tunde@test.com', '/dashboard/products/new')
  await page.fill({ name: 'Not subscribed', price: '1', description: 'x' })
  await page.chooseFile('image', PHOTO)
  await page.click('Add product')
  await page.seeText("You can't manage products right now.")
})

// ---------- Look ----------

test('fonts and colours', async () => {
  await page.goto('/')
  await page.seeText('Item 14')
  await page.run('document.fonts.ready.then(() => true)')
  assert.match((await page.fontsUsed('.price')).join(), /^IBM Plex Mono[^,]*$/)
  assert.match((await page.fontsUsed('h1')).join(), /^IBM Plex Sans[^,]*$/)
  assert.equal(await page.style('body', 'backgroundColor'), 'rgb(11, 14, 20)')
  assert.equal(await page.style('.logo', 'color'), 'rgb(210, 166, 255)')
  assert.equal(await page.style('.search .button', 'backgroundColor'), 'rgb(89, 194, 255)')
  assert.equal(await page.style('.search input', 'borderTopColor'), 'rgb(98, 107, 122)')

  await page.goto('/vendors')
  await page.seeText('Room 9 Gadgets')
  assert.equal(await page.style('.badge.closed', 'color'), 'rgb(138, 145, 158)')
})

test('nothing overflows on a small phone', async () => {
  await openAs('ada@test.com', '/')
  await page.setWidth(320)
  for (const [path, text] of [['/', 'Item 14'], ['/vendors', 'Room B12'], ['/dashboard', 'Item 14'], ['/dashboard/products/new', 'Photo']]) {
    await page.goto(path)
    await page.seeText(text)
    assert.ok(await page.run('document.documentElement.scrollWidth <= innerWidth'), `${path} scrolls sideways`)
  }
})
