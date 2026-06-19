import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PluginPage } from './PluginPage'
import { exposePluginSDK } from './registry'
import type { PluginManifest } from './types'
import { usePlugins } from './usePlugins'

const kanbanManifest: PluginManifest = {
  name: 'kanban',
  label: 'Kanban',
  description: 'Kanban board',
  icon: 'kanban',
  version: '1.0.0',
  tab: { path: 'kanban' },
  entry: 'dashboard/dist/index.js',
  css: 'dashboard/dist/style.css',
  has_api: true,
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
        isFullscreen: false,
        logs: [],
        mode: 'local',
        nativeOverlayWidth: 0,
        token: 'session-token',
        windowButtonPosition: null,
        wsUrl: 'ws://127.0.0.1:8765/ws'
      }))
    }
  })
}

function PluginRouteHarness() {
  usePlugins()

  return (
    <Routes>
      <Route element={<PluginPage name="kanban" />} path="/kanban" />
    </Routes>
  )
}

describe('desktop plugin loader integration', () => {
  afterEach(() => {
    document.head.innerHTML = ''
    document.body.innerHTML = ''
    delete (window as unknown as { hermesDesktop?: unknown }).hermesDesktop
    delete (window as unknown as { __HERMES_PLUGINS__?: unknown }).__HERMES_PLUGINS__
    delete (window as unknown as { __HERMES_PLUGIN_SDK__?: unknown }).__HERMES_PLUGIN_SDK__
    vi.restoreAllMocks()
  })

  it('loads a manifest, injects assets, registers the plugin, and renders its route', async () => {
    installDesktopBridge([kanbanManifest])
    exposePluginSDK()

    render(
      <MemoryRouter initialEntries={['/kanban']}>
        <PluginRouteHarness />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(document.head.querySelector('link[data-hermes-plugin="kanban"]')).toBeTruthy()
      expect(document.body.querySelector('script[data-hermes-plugin="kanban"]')).toBeTruthy()
    })

    function KanbanPlugin() {
      return <div>Desktop Kanban Plugin</div>
    }

    window.__HERMES_PLUGINS__.register('kanban', KanbanPlugin)

    expect(await screen.findByText('Desktop Kanban Plugin')).toBeTruthy()
  })
})
