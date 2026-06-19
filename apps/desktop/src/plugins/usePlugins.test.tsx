import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { exposePluginSDK } from './registry'
import type { PluginManifest } from './types'
import { usePlugins } from './usePlugins'

const manifest: PluginManifest = {
  name: 'kanban',
  label: 'Kanban',
  description: 'Kanban board',
  icon: 'kanban',
  version: '1.0.0',
  tab: { path: 'kanban' },
  entry: 'dashboard/dist/index.js',
  css: 'dashboard/dist/style.css',
  has_api: true,
  integrity: 'sha384-test',
  source: 'user'
}

function installDesktopBridge(manifests: PluginManifest[]) {
  Object.defineProperty(window, 'hermesDesktop', {
    configurable: true,
    value: {
      api: vi.fn(async ({ path }: { path: string }) => {
        if (path === '/api/dashboard/plugins') {
          return manifests
        }

        return null
      }),
      getConnection: vi.fn(async () => ({
        baseUrl: 'http://127.0.0.1:8765',
        mode: 'local',
        token: 'session-token'
      }))
    }
  })
}

describe('usePlugins', () => {
  afterEach(() => {
    document.head.innerHTML = ''
    document.body.innerHTML = ''
    delete (window as unknown as { hermesDesktop?: unknown }).hermesDesktop
    delete (window as unknown as { __HERMES_PLUGINS__?: unknown }).__HERMES_PLUGINS__
    delete (window as unknown as { __HERMES_PLUGIN_SDK__?: unknown }).__HERMES_PLUGIN_SDK__
    vi.restoreAllMocks()
  })

  it('discovers manifests and injects plugin css and script assets', async () => {
    installDesktopBridge([manifest])
    exposePluginSDK()

    const { result } = renderHook(() => usePlugins())

    await waitFor(() => expect(result.current.manifests).toHaveLength(1))

    const css = document.head.querySelector<HTMLLinkElement>('link[data-hermes-plugin="kanban"]')
    const script = document.body.querySelector<HTMLScriptElement>('script[data-hermes-plugin="kanban"]')

    expect(css?.href).toBe('http://127.0.0.1:8765/dashboard-plugins/kanban/dashboard/dist/style.css')
    expect(script?.src).toMatch(
      /^http:\/\/127\.0\.0\.1:8765\/dashboard-plugins\/kanban\/dashboard\/dist\/index\.js\?hermes_dv=\d+$/
    )
    expect(script?.integrity).toBe('sha384-test')
    expect(script?.crossOrigin).toBe('anonymous')
  })

  it('finishes manifest discovery before waiting for plugin registration', async () => {
    installDesktopBridge([manifest])
    exposePluginSDK()

    const { result } = renderHook(() => usePlugins())

    await waitFor(() => expect(result.current.manifests).toHaveLength(1))

    expect(result.current.discovering).toBe(false)
    expect(result.current.loading).toBe(true)
  })

  it('resolves a registered plugin after its script loads', async () => {
    installDesktopBridge([manifest])
    exposePluginSDK()

    const { result } = renderHook(() => usePlugins())

    await waitFor(() => expect(result.current.manifests).toHaveLength(1))

    const script = document.body.querySelector<HTMLScriptElement>('script[data-hermes-plugin="kanban"]')

    function KanbanPlugin() {
      return null
    }

    act(() => {
      window.__HERMES_PLUGINS__.register('kanban', KanbanPlugin)
      script?.dispatchEvent(new Event('load'))
    })

    await waitFor(() => expect(result.current.plugins).toHaveLength(1))
    expect(result.current.plugins[0]?.component).toBe(KanbanPlugin)
  })

  it('records a load error when a plugin script fails', async () => {
    installDesktopBridge([manifest])
    exposePluginSDK()

    const { result } = renderHook(() => usePlugins())

    await waitFor(() => expect(result.current.manifests).toHaveLength(1))

    const script = document.body.querySelector<HTMLScriptElement>('script[data-hermes-plugin="kanban"]')

    act(() => {
      script?.dispatchEvent(new Event('error'))
    })

    await waitFor(() => expect(result.current.errors.get('kanban')).toBe('LOAD_FAILED'))
  })

  it('exposes a discovery error when manifest discovery fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    Object.defineProperty(window, 'hermesDesktop', {
      configurable: true,
      value: {
        api: vi.fn(async ({ path }: { path: string }) => {
          if (path === '/api/dashboard/plugins') {
            throw new Error('discovery boom')
          }

          return null
        }),
        getConnection: vi.fn(async () => ({
          baseUrl: 'http://127.0.0.1:8765',
          mode: 'local',
          token: 'session-token'
        }))
      }
    })
    exposePluginSDK()

    const { result } = renderHook(() => usePlugins())

    await waitFor(() => expect(result.current.discoveryError).toBe('discovery boom'))
    expect(result.current.discovering).toBe(false)
    expect(result.current.loading).toBe(false)

    warn.mockRestore()
  })

  it('rescans before refreshing plugin manifests', async () => {
    const refreshedManifest = { ...manifest, label: 'Kanban refreshed' }

    const apiMock = vi.fn(async ({ path }: { path: string }) => {
      if (path === '/api/dashboard/plugins/rescan') {
        return { count: 1, ok: true }
      }

      if (path === '/api/dashboard/plugins') {
        return apiMock.mock.calls.filter(([request]) => request.path === '/api/dashboard/plugins').length === 1
          ? [manifest]
          : [refreshedManifest]
      }

      return null
    })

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
    exposePluginSDK()

    const { result } = renderHook(() => usePlugins())

    await waitFor(() => expect(result.current.manifests).toEqual([manifest]))
    await act(async () => result.current.refresh())

    await waitFor(() => expect(result.current.manifests).toEqual([refreshedManifest]))
    expect(apiMock.mock.calls.slice(-2).map(([request]) => request.path)).toEqual([
      '/api/dashboard/plugins/rescan',
      '/api/dashboard/plugins'
    ])
  })
})
