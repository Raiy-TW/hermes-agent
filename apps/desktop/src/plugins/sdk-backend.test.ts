import { afterEach, describe, expect, it, vi } from 'vitest'

import { api, authedFetch, buildDashboardPluginAssetUrl, buildWsAuthParam, buildWsUrl, fetchJSON } from './sdk-backend'

function installDesktopApi(apiMock: Window['hermesDesktop']['api']) {
  Object.defineProperty(window, 'hermesDesktop', {
    configurable: true,
    value: {
      api: apiMock,
      getConnection: vi.fn(async () => ({
        baseUrl: 'http://127.0.0.1:8765',
        mode: 'local',
        token: 'session-token'
      }))
    }
  })
}

describe('desktop plugin backend sdk', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    delete (window as unknown as { hermesDesktop?: unknown }).hermesDesktop
  })

  it('fetches plugin manifests through the desktop bridge', async () => {
    const apiMock = vi.fn(async () => [{ name: 'kanban' }])
    installDesktopApi(apiMock as Window['hermesDesktop']['api'])

    await expect(api.getPlugins()).resolves.toEqual([{ name: 'kanban' }])

    expect(apiMock).toHaveBeenCalledWith({ path: '/api/dashboard/plugins' })
  })

  it('rescans dashboard plugins through the desktop bridge', async () => {
    const apiMock = vi.fn(async () => ({ count: 2, ok: true }))
    installDesktopApi(apiMock as Window['hermesDesktop']['api'])

    await expect(api.rescanPlugins()).resolves.toEqual({ count: 2, ok: true })

    expect(apiMock).toHaveBeenCalledWith({ path: '/api/dashboard/plugins/rescan' })
  })

  it('normalizes JSON API paths before calling the desktop bridge', async () => {
    const apiMock = vi.fn(async () => ({ ok: true }))
    installDesktopApi(apiMock as Window['hermesDesktop']['api'])

    await expect(fetchJSON('api/example')).resolves.toEqual({ ok: true })

    expect(apiMock).toHaveBeenCalledWith({ path: '/api/example' })
  })

  it('fails clearly when the desktop bridge is unavailable', async () => {
    await expect(fetchJSON('/api/example')).rejects.toThrow('Hermes desktop API bridge is unavailable')
  })

  it('builds dashboard plugin asset URLs from the active desktop connection', async () => {
    installDesktopApi(vi.fn() as Window['hermesDesktop']['api'])

    await expect(buildDashboardPluginAssetUrl('kanban', 'dashboard/dist/index.js')).resolves.toBe(
      'http://127.0.0.1:8765/dashboard-plugins/kanban/dashboard/dist/index.js'
    )
  })

  it('uses the desktop session token for raw authenticated fetches', async () => {
    installDesktopApi(vi.fn() as Window['hermesDesktop']['api'])
    const fetchMock = vi.spyOn(window, 'fetch').mockResolvedValue(new Response('ok'))

    await authedFetch('/api/plugins/kanban/upload', { method: 'POST' })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8765/api/plugins/kanban/upload',
      expect.objectContaining({
        credentials: 'include',
        headers: expect.any(Headers),
        method: 'POST'
      })
    )
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Headers
    expect(headers.get('X-Hermes-Session-Token')).toBe('session-token')
  })

  it('builds websocket URLs with token auth in local mode', async () => {
    installDesktopApi(vi.fn() as Window['hermesDesktop']['api'])

    await expect(buildWsAuthParam()).resolves.toEqual(['token', 'session-token'])
    await expect(buildWsUrl('/api/plugins/kanban/events', { tenant: 'demo' })).resolves.toBe(
      'ws://127.0.0.1:8765/api/plugins/kanban/events?tenant=demo&token=session-token'
    )
  })
})
