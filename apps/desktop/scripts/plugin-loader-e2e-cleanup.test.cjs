const assert = require('node:assert/strict')
const { once } = require('node:events')
const http = require('node:http')
const test = require('node:test')
const WebSocket = require('ws')

const { closePluginE2eBackend } = require('./plugin-loader-e2e-helpers.cjs')

test('closes active WebSocket clients before closing the fake plugin backend', async () => {
  const server = http.createServer()
  const wss = new WebSocket.Server({ server })

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))

  const client = new WebSocket(`ws://127.0.0.1:${server.address().port}`)
  await once(client, 'open')
  const clientClosed = once(client, 'close')

  await closePluginE2eBackend({ server, wss })
  await clientClosed

  assert.equal(wss.clients.size, 0)
  assert.equal(server.listening, false)
})
