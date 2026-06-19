function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close(error => {
      if (error?.code === 'ERR_SERVER_NOT_RUNNING') {
        resolve()
      } else if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function closeWebSocketServer(wss) {
  for (const client of wss.clients) {
    client.terminate()
  }

  return new Promise((resolve, reject) => {
    wss.close(error => {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

async function closePluginE2eBackend({ server, wss }) {
  await closeWebSocketServer(wss)
  await closeServer(server)
}

module.exports = { closePluginE2eBackend }
