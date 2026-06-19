import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { I18nProvider } from '@/i18n'

import { PluginPage } from './PluginPage'
import { exposePluginSDK, setPluginLoadError } from './registry'

function resetPluginGlobals() {
  delete (window as unknown as { __HERMES_PLUGINS__?: unknown }).__HERMES_PLUGINS__
  delete (window as unknown as { __HERMES_PLUGIN_SDK__?: unknown }).__HERMES_PLUGIN_SDK__
}

describe('PluginPage', () => {
  afterEach(() => {
    resetPluginGlobals()
  })

  it('renders the registered plugin component', () => {
    exposePluginSDK()

    function KanbanPlugin() {
      return <div>Kanban plugin loaded</div>
    }

    window.__HERMES_PLUGINS__.register('kanban', KanbanPlugin)

    render(<PluginPage name="kanban" />)

    expect(screen.getByText('Kanban plugin loaded')).toBeTruthy()
  })

  it('renders a load failure message', () => {
    setPluginLoadError('broken-plugin', 'LOAD_FAILED')

    render(<PluginPage name="broken-plugin" />)

    expect(screen.getByRole('alert').textContent).toContain('Could not load this plugin script.')
  })

  it('translates the load failure message for the active locale', () => {
    setPluginLoadError('broken-plugin', 'LOAD_FAILED')

    const { container } = render(
      <I18nProvider configClient={null} initialLocale="zh-hant">
        <PluginPage name="broken-plugin" />
      </I18nProvider>
    )

    expect(within(container).getByRole('alert').textContent).toContain('無法載入此外掛程式指令碼。')
  })
})
