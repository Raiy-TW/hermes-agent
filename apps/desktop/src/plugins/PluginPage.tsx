import { useSyncExternalStore } from 'react'

import { GlyphSpinner } from '@/components/ui/glyph-spinner'
import { useI18n } from '@/i18n'

import { getPluginComponent, getPluginLoadError, onPluginRegistered } from './registry'

export function PluginPage({ name }: { name: string }) {
  const { t } = useI18n()

  const Component = useSyncExternalStore(
    onPluginRegistered,
    () => getPluginComponent(name) ?? null,
    () => null
  )

  const loadError = useSyncExternalStore(
    onPluginRegistered,
    () => getPluginLoadError(name) ?? null,
    () => null
  )

  if (Component) {
    return <Component />
  }

  if (loadError) {
    return (
      <div className="p-4 text-sm text-muted-foreground" role="alert">
        {loadError === 'LOAD_FAILED' ? t.plugins.loadFailed : t.plugins.notRegistered}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
      <GlyphSpinner className="shrink-0" />
      <span>{t.plugins.loading}</span>
    </div>
  )
}
