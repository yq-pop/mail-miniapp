import { resolveWsUrl } from '@/config/env.js'
import { getStorage } from '@/utils/storage.js'

const HEARTBEAT_MS = 25000
const RECONNECT_DELAYS = [1500, 3000, 6000, 12000, 25000]

export function isAutoRefreshEnabled(autoRefresh) {
  return Number(autoRefresh) === 2
}

export function createRealtimeClient(scope) {
  let socketTask = null
  let running = false
  let heartbeatTimer = null
  let reconnectTimer = null
  let retryIndex = 0
  let hasOpenedOnce = false
  let opts = {
    isEnabled: () => true,
    onMessage: null,
    onReconnect: null,
    onStatusChange: null,
  }

  function emitStatus(status) {
    try {
      opts.onStatusChange && opts.onStatusChange(status)
    } catch {
      // ignore
    }
  }

  function clearTimers() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
  }

  function closeSocket() {
    clearTimers()
    if (socketTask) {
      const task = socketTask
      socketTask = null
      try {
        task.close({ code: 1000, reason: 'client-close' })
      } catch {
        // ignore
      }
    }
  }

  function scheduleReconnect() {
    if (!running || !opts.isEnabled()) return
    if (reconnectTimer) return
    const delay = RECONNECT_DELAYS[Math.min(retryIndex, RECONNECT_DELAYS.length - 1)]
    retryIndex += 1
    emitStatus('reconnecting')
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, delay)
  }

  function connect() {
    if (!running || !opts.isEnabled()) {
      closeSocket()
      emitStatus('idle')
      return
    }
    const token = getStorage('token', '')
    if (!token || typeof uni === 'undefined' || typeof uni.connectSocket !== 'function') {
      emitStatus('idle')
      return
    }

    closeSocket()
    const url = resolveWsUrl(scope, token)
    emitStatus('connecting')

    const task = uni.connectSocket({
      url,
      complete: () => {},
    })
    socketTask = task

    task.onOpen(() => {
      if (socketTask !== task) return
      const isReconnect = hasOpenedOnce
      hasOpenedOnce = true
      retryIndex = 0
      emitStatus('open')

      heartbeatTimer = setInterval(() => {
        if (socketTask !== task) return
        try {
          task.send({ data: JSON.stringify({ type: 'ping', ts: Date.now() }) })
        } catch {
          // 忽略发送失败，交由 onClose 触发重连
        }
      }, HEARTBEAT_MS)

      if (isReconnect && opts.onReconnect) {
        opts.onReconnect()
      }
    })

    task.onMessage((res) => {
      if (socketTask !== task) return
      let payload = res?.data
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload)
        } catch {
          return
        }
      }
      if (!payload || payload.type === 'pong') return
      if (opts.onMessage) {
        opts.onMessage(payload)
      }
    })

    task.onError(() => {
      if (socketTask !== task) return
      clearTimers()
      socketTask = null
      scheduleReconnect()
    })

    task.onClose(() => {
      if (socketTask !== task) return
      clearTimers()
      socketTask = null
      scheduleReconnect()
    })
  }

  return {
    start(nextOpts = {}) {
      opts = { ...opts, ...nextOpts }
      running = true
      retryIndex = 0
      connect()
    },
    stop() {
      running = false
      hasOpenedOnce = false
      closeSocket()
      emitStatus('idle')
    },
    sync() {
      if (!running) return
      if (!opts.isEnabled()) {
        closeSocket()
        emitStatus('idle')
        return
      }
      if (!socketTask) {
        retryIndex = 0
        connect()
      }
    },
    retryNow() {
      if (!running || !opts.isEnabled()) return
      if (socketTask) return
      retryIndex = 0
      clearTimers()
      connect()
    },
  }
}

export const inboxWs = createRealtimeClient('inbox')
export const allEmailWs = createRealtimeClient('all-email')
