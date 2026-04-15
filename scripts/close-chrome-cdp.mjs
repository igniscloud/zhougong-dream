const response = await fetch('http://127.0.0.1:9222/json/version')
const { webSocketDebuggerUrl } = await response.json()
const socket = new WebSocket(webSocketDebuggerUrl)
socket.addEventListener('open', () => {
  socket.send(JSON.stringify({ id: 1, method: 'Browser.close' }))
})
socket.addEventListener('message', () => {
  socket.close()
})
setTimeout(() => process.exit(0), 1000)
