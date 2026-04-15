import { mkdir, writeFile } from 'node:fs/promises'

const target = 'https://prj-267bb0f2e22255e9.igniscloud.app/'
const dream = '我梦见自己沿着一条很长的河边走，天快亮了，水很平静，但我一直担心赶不上什么事情。'
const outputDir = new URL('../.dev/screenshots/', import.meta.url)

async function main() {
  await mkdir(outputDir, { recursive: true })
  await captureHome({
    name: 'deployed-home-desktop',
    width: 1440,
    height: 1100,
    mobile: false,
  })
  await captureHome({
    name: 'deployed-home-mobile',
    width: 390,
    height: 844,
    mobile: true,
  })
  await captureScenario({
    name: 'deployed-result-desktop',
    width: 1440,
    height: 1200,
    mobile: false,
  })
  await captureScenario({
    name: 'deployed-result-mobile',
    width: 390,
    height: 980,
    mobile: true,
  })
}

async function captureHome({ name, width, height, mobile }) {
  const client = await createPage()
  try {
    await client.send('Page.enable')
    await client.send('Runtime.enable')
    await client.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
    })
    await client.send('Page.navigate', { url: target })
    await waitFor(client, () => document.querySelector('#dream-input'))
    const screenshot = await client.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      captureBeyondViewport: true,
    })
    await writeFile(new URL(`${name}.png`, outputDir), Buffer.from(screenshot.data, 'base64'))
  } finally {
    await client.send('Page.close').catch(() => {})
    client.close()
  }
}

async function captureScenario({ name, width, height, mobile }) {
  const client = await createPage()
  try {
    await client.send('Page.enable')
    await client.send('Runtime.enable')
    await client.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
    })
    await client.send('Page.navigate', { url: target })
    await waitFor(client, () => document.querySelector('#dream-input'))
    await client.evaluate((text) => {
      const textarea = document.querySelector('#dream-input')
      textarea.value = text
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
    }, dream)
    await client.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((item) => item.textContent.includes('开始解梦'))
      button.click()
    })
    await waitFor(client, () => document.body.innerText.includes('解读完成'), 10000)
    const screenshot = await client.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      captureBeyondViewport: true,
    })
    await writeFile(new URL(`${name}.png`, outputDir), Buffer.from(screenshot.data, 'base64'))
  } finally {
    await client.send('Page.close').catch(() => {})
    client.close()
  }
}

async function createPage() {
  const response = await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })
  const page = await response.json()
  return connect(page.webSocketDebuggerUrl)
}

function connect(url) {
  const socket = new WebSocket(url)
  let nextId = 1
  const pending = new Map()

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (!message.id) return
    const callbacks = pending.get(message.id)
    if (!callbacks) return
    pending.delete(message.id)
    if (message.error) {
      callbacks.reject(new Error(message.error.message))
    } else {
      callbacks.resolve(message.result ?? {})
    }
  })

  return {
    close() {
      socket.close()
    },
    send(method, params = {}) {
      const id = nextId++
      const payload = JSON.stringify({ id, method, params })
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(payload)
        } else {
          socket.addEventListener('open', () => socket.send(payload), { once: true })
        }
      })
    },
    async evaluate(fn, ...args) {
      const expression = `(${fn.toString()})(...${JSON.stringify(args)})`
      return this.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      })
    },
  }
}

async function waitFor(client, predicate, timeoutMs = 7000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const result = await client.send('Runtime.evaluate', {
      expression: `Boolean((${predicate.toString()})())`,
      returnByValue: true,
    })
    if (result.result?.value) return
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  throw new Error(`Timed out waiting for ${predicate.toString()}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
