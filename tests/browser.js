// Drives the installed Chrome through its DevTools protocol, so no test library is needed.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const TIMEOUT = 10000
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function openBrowser(siteUrl) {
  const profile = mkdtempSync(join(tmpdir(), 'elkahub-test-'))
  const chrome = spawn(process.env.CHROME_PATH || 'google-chrome', [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--disable-gpu', '--disable-extensions', 'about:blank',
  ], { stdio: 'ignore' })
  let startError
  chrome.on('error', (err) => (startError = err))

  // Chrome writes the port it picked to this file.
  const portFile = join(profile, 'DevToolsActivePort')
  let page
  for (const end = Date.now() + 20000; !page; await sleep(100)) {
    if (startError) throw new Error(`Can't start Chrome. Set CHROME_PATH to its location. (${startError.message})`)
    if (Date.now() > end) throw new Error('Chrome did not start in time')
    if (!existsSync(portFile)) continue
    const port = readFileSync(portFile, 'utf8').split('\n')[0]
    const targets = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => [])
    page = targets.find((t) => t.type === 'page')
  }

  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve) => (socket.onopen = resolve))
  const waiting = new Map()
  const errors = [] // console errors and crashes
  const scripts = []
  let id = 0

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      waiting.set(++id, (reply) => (reply.error ? reject(new Error(reply.error.message)) : resolve(reply.result)))
      socket.send(JSON.stringify({ id, method, params }))
    })
  }

  socket.onmessage = (event) => {
    const { id, method, params, ...reply } = JSON.parse(event.data)
    if (id) {
      waiting.get(id)(reply)
      waiting.delete(id)
    } else if (method === 'Runtime.exceptionThrown') {
      errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text)
    } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      errors.push(params.args.map((a) => a.value ?? a.description).join(' '))
    } else if (method === 'Fetch.requestPaused') {
      answerRequest(params)
    } else if (method === 'Page.javascriptDialogOpening') {
      send('Page.handleJavaScriptDialog', { accept: true }) // say yes to "Delete?"
    }
  }
  for (const domain of ['Page', 'Runtime', 'DOM', 'CSS']) await send(`${domain}.enable`)

  // Requests caught by pretendToBe() get their answer from here
  let answer
  async function answerRequest({ requestId, request }) {
    const { status = 200, type = 'text/plain', body = '' } = (await answer(request)) || {}
    await send(status ? 'Fetch.fulfillRequest' : 'Fetch.failRequest', status
      ? { requestId, responseCode: status, responseHeaders: [{ name: 'Content-Type', value: type }], body: Buffer.from(body).toString('base64') }
      : { requestId, errorReason: 'ConnectionFailed' }).catch(() => {}) // the page may be gone already
  }

  // Runs code in the page and returns its value
  async function run(code) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression: code, awaitPromise: true, returnByValue: true,
    })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text)
    return result.value
  }

  async function waitFor(code, what = code) {
    for (const end = Date.now() + TIMEOUT; Date.now() < end; await sleep(50)) {
      if (await run(code).catch(() => false)) return
    }
    throw new Error(`Timed out waiting for: ${what}\nPage was: ${await run('location.pathname + "\\n" + document.body?.innerText')}`)
  }

  async function findNode(selector) {
    const { root } = await send('DOM.getDocument')
    return (await send('DOM.querySelector', { nodeId: root.nodeId, selector })).nodeId
  }

  return {
    errors,
    run,
    waitFor,
    // Runs code in every page before the site loads, until resetBeforeLoad()
    async beforeLoad(code) {
      const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: code })
      scripts.push(identifier)
    },
    async resetBeforeLoad() {
      for (const identifier of scripts.splice(0)) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier })
    },
    // Answers every request to an address from here, so nothing reaches the real one. Status 0 is a failed connection.
    async pretendToBe(origin, handler) {
      answer = handler
      await send('Fetch.enable', { patterns: [{ urlPattern: `${origin}/*` }] })
    },
    stopPretending: () => send('Fetch.disable'),
    goto: (path) => send('Page.navigate', { url: new URL(path, siteUrl).href }),
    setWidth: (width) =>
      send('Emulation.setDeviceMetricsOverride', { width, height: 780, deviceScaleFactor: 1, mobile: true }),
    count: (selector) => run(`document.querySelectorAll(${JSON.stringify(selector)}).length`),
    style: (selector, name) => run(`getComputedStyle(document.querySelector(${JSON.stringify(selector)})).${name}`),
    seeText: (text) => waitFor(`document.body?.innerText.includes(${JSON.stringify(text)})`, `text "${text}"`),
    seePath: (path) => waitFor(`location.pathname + location.search === ${JSON.stringify(path)}`, `path ${path}`),
    submit: () => run(`document.querySelector('main form').requestSubmit()`),

    // Clicks a link, button or label by its text or aria-label
    async click(text) {
      const find = `[...document.querySelectorAll('a, button, label')].find((el) => !el.disabled &&
        (el.innerText.trim() === ${JSON.stringify(text)} || el.getAttribute('aria-label') === ${JSON.stringify(text)}))`
      await waitFor(`!!${find}`, `something to click: "${text}"`)
      await run(`${find}.click()`)
    },

    // Types into inputs by name, in a way React notices
    async fill(values) {
      for (const [name, value] of Object.entries(values)) {
        const input = `document.querySelector('main [name="${name}"]')`
        await waitFor(`!!${input}`, `field ${name}`)
        await run(`{
          const el = ${input}
          Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set.call(el, ${JSON.stringify(value)})
          el.dispatchEvent(new Event('input', { bubbles: true }))
        }`)
      }
    },

    async chooseFile(name, path) {
      await send('DOM.setFileInputFiles', { nodeId: await findNode(`[name="${name}"]`), files: [path] })
    },

    // The fonts Chrome really used to draw an element
    async fontsUsed(selector) {
      const { fonts } = await send('CSS.getPlatformFontsForNode', { nodeId: await findNode(selector) })
      return fonts.map((font) => font.familyName)
    },

    async close() {
      const exited = new Promise((resolve) => chrome.once('exit', resolve))
      send('Browser.close').catch(() => {}) // lets Chrome finish writing its files
      const killTimer = setTimeout(() => chrome.kill('SIGKILL'), 5000)
      await exited
      clearTimeout(killTimer)
      socket.close()
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
      } catch {
        console.warn(`Couldn't delete the temporary folder ${profile}`)
      }
    },
  }
}
