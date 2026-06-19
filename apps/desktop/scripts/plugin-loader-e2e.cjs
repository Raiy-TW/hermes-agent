const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const WebSocket = require('ws')

const { closePluginE2eBackend } = require('./plugin-loader-e2e-helpers.cjs')

const appDir = path.resolve(__dirname, '..')
const electronPath = require(path.join(appDir, 'node_modules/electron'))
const pluginName = 'e2e-plugin'
const token = 'plugin-e2e-token'
const screenshotPath = process.env.HERMES_PLUGIN_E2E_SCREENSHOT || path.join(os.tmpdir(), 'hermes-desktop-plugin-e2e.png')
const debug = process.env.HERMES_PLUGIN_E2E_DEBUG === '1'

function trace(stage) {
  if (debug) {
    console.log(`[plugin-e2e] ${stage}`)
  }
}

const pluginScript = `
(() => {
  const sdk = window.__HERMES_PLUGIN_SDK__;
  const registry = window.__HERMES_PLUGINS__;
  const React = sdk.React;
  const Button = sdk.components.Button || 'button';

  function PluginBanner() {
    return React.createElement('div', { id: 'e2e-plugin-banner' }, 'E2E shell slot loaded');
  }

  function E2EPlugin() {
    const [count, setCount] = sdk.hooks.useState(0);
    return React.createElement('main', { id: 'e2e-plugin-root', style: { padding: '24px' } },
      React.createElement('h1', null, 'E2E Desktop Plugin Loaded'),
      React.createElement(Button, {
        'data-testid': 'plugin-button',
        onClick: () => setCount(value => value + 1)
      }, 'Clicked ' + count)
    );
  }

  registry.registerSlot('${pluginName}', 'header-banner', PluginBanner);
  registry.register('${pluginName}', E2EPlugin);
})();
`

function sendJson(res, body) {
  res.writeHead(200, {
    'access-control-allow-origin': '*',
    'content-type': 'application/json'
  })
  res.end(JSON.stringify(body))
}

function startBackend() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')

    if (url.pathname === '/api/status') {
      sendJson(res, { auth_required: false, ok: true, version: 'plugin-e2e' })
      return
    }

    if (url.pathname === '/api/dashboard/plugins') {
      sendJson(res, [
        {
          css: 'dashboard/dist/style.css',
          description: 'Desktop plugin loader E2E fixture',
          entry: 'dashboard/dist/index.js',
          has_api: false,
          icon: 'puzzle',
          label: 'E2E Plugin',
          name: pluginName,
          source: 'user',
          tab: { path: '/e2e-plugin' },
          version: '1.0.0'
        }
      ])
      return
    }

    if (url.pathname === '/api/dashboard/plugins/rescan') {
      sendJson(res, { count: 1, ok: true })
      return
    }

    if (url.pathname === `/dashboard-plugins/${pluginName}/dashboard/dist/index.js`) {
      res.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'application/javascript' })
      res.end(pluginScript)
      return
    }

    if (url.pathname === `/dashboard-plugins/${pluginName}/dashboard/dist/style.css`) {
      res.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'text/css' })
      res.end('#e2e-plugin-root { color: inherit; }')
      return
    }

    if (url.pathname === '/api/profiles/active') {
      sendJson(res, { profile: 'default' })
      return
    }

    if (url.pathname === '/api/profiles') {
      sendJson(res, { profiles: [] })
      return
    }

    if (url.pathname.includes('/sessions')) {
      sendJson(res, { profile_totals: {}, sessions: [], total: 0 })
      return
    }

    sendJson(res, {})
  })

  const wss = new WebSocket.Server({ noServer: true })
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://127.0.0.1')

    if (url.pathname !== '/api/ws' || url.searchParams.get('token') !== token) {
      socket.destroy()
      return
    }

    wss.handleUpgrade(req, socket, head, ws => {
      ws.on('message', raw => {
        const message = JSON.parse(String(raw))

        if (message?.id !== undefined) {
          ws.send(JSON.stringify({ id: message.id, result: null }))
        }
      })
    })
  })

  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ port: server.address().port, server, wss }))
  })
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function getJson(url) {
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`${url} responded ${response.status}`)
  }

  return response.json()
}

async function allocateDebugPort() {
  const server = http.createServer()

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  await new Promise(resolve => server.close(resolve))

  return port
}

async function waitForDebuggerTarget(debugPort) {
  const deadline = Date.now() + 20_000
  let lastError

  while (Date.now() < deadline) {
    try {
      const targets = await getJson(`http://127.0.0.1:${debugPort}/json/list`)
      const target = targets.find(item => item.type === 'page' && item.webSocketDebuggerUrl)

      if (target) {
        return target
      }
    } catch (error) {
      lastError = error
    }

    await delay(250)
  }

  throw new Error(`Timed out waiting for Electron CDP target: ${lastError?.message || 'no page target'}`)
}

function createCdp(wsUrl) {
  const ws = new WebSocket(wsUrl)
  const pending = new Map()
  const events = []
  let nextId = 1

  ws.on('message', raw => {
    const message = JSON.parse(String(raw))

    if (message.id && pending.has(message.id)) {
      const { reject, resolve } = pending.get(message.id)
      pending.delete(message.id)

      if (message.error) {
        reject(new Error(`${message.error.message}: ${message.error.data || ''}`))
      } else {
        resolve(message.result)
      }
      return
    }

    events.push(message)
  })

  return {
    close() {
      ws.close()
    },
    events,
    send(method, params) {
      const id = nextId++
      ws.send(JSON.stringify({ id, method, params }))
      return new Promise((resolve, reject) => pending.set(id, { reject, resolve }))
    },
    waitOpen() {
      if (ws.readyState === WebSocket.OPEN) {
        return Promise.resolve()
      }

      return new Promise((resolve, reject) => {
        ws.once('open', resolve)
        ws.once('error', reject)
      })
    }
  }
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { awaitPromise: true, expression, returnByValue: true })

  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'Runtime.evaluate failed')
  }

  return result.result.value
}

async function waitFor(cdp, expression, label, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs
  let value

  while (Date.now() < deadline) {
    value = await evaluate(cdp, expression).catch(error => ({ error: error.message }))

    if (value) {
      return value
    }

    await delay(250)
  }

  throw new Error(`Timed out waiting for ${label}; last=${JSON.stringify(value)}`)
}

function assertBuildExists() {
  if (!fs.existsSync(path.join(appDir, 'dist', 'index.html'))) {
    throw new Error('Desktop build is missing. Run npm run build before npm run test:desktop:plugin-loader.')
  }
}

async function main() {
  assertBuildExists()
  trace('build-ready')

  const backend = await startBackend()
  trace('backend-ready')
  const debugPort = await allocateDebugPort()
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-plugin-e2e-'))
  const remoteUrl = `http://127.0.0.1:${backend.port}`
  const electron = spawn(electronPath, [`--remote-debugging-port=${debugPort}`, '.'], {
    cwd: appDir,
    env: {
      ...process.env,
      ELECTRON_DISABLE_SECURITY_WARNINGS: 'true',
      HERMES_DESKTOP_BOOT_FAKE: '1',
      HERMES_DESKTOP_BOOT_FAKE_STEP_MS: '1',
      HERMES_DESKTOP_DISABLE_GPU: '1',
      HERMES_DESKTOP_REMOTE_TOKEN: token,
      HERMES_DESKTOP_REMOTE_URL: remoteUrl,
      HERMES_DESKTOP_USER_DATA_DIR: userDataDir
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  trace('electron-spawned')
  let cdp

  try {
    const target = await waitForDebuggerTarget(debugPort)
    trace('debugger-target-ready')
    cdp = createCdp(target.webSocketDebuggerUrl)
    await cdp.waitOpen()
    trace('cdp-ready')
    await cdp.send('Runtime.enable')
    await cdp.send('Log.enable')
    await cdp.send('Page.enable')

    await waitFor(cdp, 'Boolean(window.__HERMES_PLUGIN_SDK__ && window.__HERMES_PLUGINS__)', 'plugin SDK exposure')
    trace('sdk-ready')
    await waitFor(
      cdp,
      "window.__HERMES_PLUGIN_SDK__?.capabilities?.host === 'desktop' && window.__HERMES_PLUGIN_SDK__.capabilities.tabs.directPath && !window.__HERMES_PLUGIN_SDK__.capabilities.managementUi && window.__HERMES_PLUGIN_SDK__.capabilities.slots.includes('header-banner')",
      'desktop plugin capabilities'
    )
    trace('capabilities-ready')
    await evaluate(cdp, "localStorage.setItem('hermes-onboarding-skipped-v1', '1'); location.reload(); true")
    await waitFor(cdp, `!document.body.innerText.includes("Let's get you setup with Hermes Agent")`, 'onboarding dismissal')
    trace('onboarding-dismissed')
    await waitFor(cdp, `Boolean(document.querySelector('script[data-hermes-plugin="${pluginName}"]'))`, 'plugin script injection')
    await waitFor(cdp, "document.body.innerText.includes('E2E shell slot loaded')", 'plugin shell slot render')
    trace('plugin-slot-ready')

    await evaluate(cdp, "location.hash = '#/e2e-plugin'; true")
    await waitFor(cdp, "document.body.innerText.includes('E2E Desktop Plugin Loaded')", 'direct plugin route render')
    trace('plugin-route-ready')

    const clickPoint = await evaluate(cdp, `(() => {
      const element = document.querySelector('[data-testid="plugin-button"]');
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`)
    await cdp.send('Page.bringToFront')
    await cdp.send('Input.dispatchMouseEvent', { button: 'left', type: 'mouseMoved', x: clickPoint.x, y: clickPoint.y })
    await cdp.send('Input.dispatchMouseEvent', { button: 'left', buttons: 1, clickCount: 1, type: 'mousePressed', x: clickPoint.x, y: clickPoint.y })
    await cdp.send('Input.dispatchMouseEvent', { button: 'left', clickCount: 1, type: 'mouseReleased', x: clickPoint.x, y: clickPoint.y })
    await delay(500)

    let clickMode = 'cdp-mouse'

    if ((await evaluate(cdp, "document.querySelector('[data-testid=\"plugin-button\"]')?.textContent")) !== 'Clicked 1') {
      await evaluate(cdp, "document.querySelector('[data-testid=\"plugin-button\"]')?.click(); true")
      clickMode = 'renderer-dom-fallback'
    }

    await waitFor(cdp, "document.querySelector('[data-testid=\"plugin-button\"]')?.textContent === 'Clicked 1'", 'plugin button interaction')
    trace('plugin-interaction-ready')

    const screenshot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: false })
    fs.writeFileSync(screenshotPath, Buffer.from(screenshot.data, 'base64'))

    const consoleProblems = cdp.events.filter(event => {
      if (event.method === 'Runtime.exceptionThrown') {
        return true
      }

      return event.method === 'Log.entryAdded' && ['error', 'warning'].includes(event.params?.entry?.level)
    })

    if (consoleProblems.length > 0) {
      throw new Error(`Renderer console problems: ${JSON.stringify(consoleProblems.slice(0, 5))}`)
    }

    trace('renderer-console-clean')

    console.log(JSON.stringify({
      backendPort: backend.port,
      clickMode,
      ok: true,
      screenshotPath,
      userDataDir
    }))
  } finally {
    trace('cleanup')
    cdp?.close()
    electron.kill('SIGTERM')
    await closePluginE2eBackend(backend)
  }
}

main().catch(error => {
  console.error(error.stack || error.message)
  process.exitCode = 1
})
