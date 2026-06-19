import { useCallback, useEffect, useRef, useState } from 'react'

import {
  getPluginComponent,
  notifyPluginRegistry,
  onPluginRegistered,
  pluginRegistrySnapshot,
  setPluginLoadError
} from './registry'
import { api, buildDashboardPluginAssetUrl } from './sdk-backend'
import type { PluginManifest, RegisteredPlugin } from './types'

// After a plugin's <script> is injected we give it a brief window to call
// register() before clearing the global loading state. Plugins that register
// synchronously on load resolve well under this; the timeout only bounds the
// wait for a plugin that loaded but never registered.
const PLUGIN_LOAD_TIMEOUT_MS = 2000

export function usePlugins() {
  const [manifests, setManifests] = useState<PluginManifest[]>([])
  const [plugins, setPlugins] = useState<RegisteredPlugin[]>([])
  const [errors, setErrors] = useState<Map<string, string>>(new Map())
  const [discoveryError, setDiscoveryError] = useState<string | null>(null)
  const [discovering, setDiscovering] = useState(true)
  const [loading, setLoading] = useState(true)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const loadedScripts = useRef<Set<string>>(new Set())

  const refresh = useCallback(async () => {
    setLoading(true)

    try {
      await api.rescanPlugins()
      setRefreshVersion(version => version + 1)
    } catch (error) {
      setLoading(false)
      throw error
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    api
      .getPlugins()
      .then(list => {
        if (cancelled) {
          return
        }

        setManifests(list)
        setDiscoveryError(null)
        setDiscovering(false)

        if (list.length === 0) {
          setLoading(false)
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return
        }

        setDiscoveryError(error instanceof Error ? error.message : String(error))
        setDiscovering(false)
        setLoading(false)
        console.warn('Hermes plugin discovery failed:', error)
      })

    return () => {
      cancelled = true
    }
  }, [refreshVersion])

  useEffect(() => {
    if (manifests.length === 0) {
      return
    }

    let cancelled = false
    const injectedScripts: HTMLScriptElement[] = []
    let loadingTimeout: number | undefined

    async function loadAssets() {
      for (const manifest of manifests) {
        if (cancelled) {
          return
        }

        if (manifest.css) {
          const cssUrl = await buildDashboardPluginAssetUrl(manifest.name, manifest.css)

          if (!document.querySelector(`link[data-hermes-plugin="${manifest.name}"][href="${cssUrl}"]`)) {
            const link = document.createElement('link')
            link.dataset.hermesPlugin = manifest.name
            link.href = cssUrl
            link.rel = 'stylesheet'
            document.head.appendChild(link)
          }
        }

        const scriptUrl = await buildDashboardPluginAssetUrl(manifest.name, manifest.entry)
        const scriptSrc = import.meta.env.DEV ? appendDevCacheBust(scriptUrl) : scriptUrl

        if (!import.meta.env.DEV && loadedScripts.current.has(scriptUrl)) {
          continue
        }

        if (!import.meta.env.DEV) {
          loadedScripts.current.add(scriptUrl)
        }

        const script = document.createElement('script')
        script.async = true
        script.dataset.hermesPlugin = manifest.name
        script.src = scriptSrc

        if (manifest.integrity) {
          script.integrity = manifest.integrity
          script.crossOrigin = 'anonymous'
        }

        script.onerror = () => {
          setPluginLoadError(manifest.name, 'LOAD_FAILED')
        }

        script.onload = () => {
          notifyPluginRegistry()
          queueMicrotask(() => {
            if (!getPluginComponent(manifest.name)) {
              setPluginLoadError(manifest.name, 'NO_REGISTER')
            }
          })
        }

        document.body.appendChild(script)
        injectedScripts.push(script)
      }

      loadingTimeout = window.setTimeout(() => setLoading(false), PLUGIN_LOAD_TIMEOUT_MS)
    }

    void loadAssets()

    return () => {
      cancelled = true

      if (import.meta.env.DEV) {
        for (const script of injectedScripts) {
          script.remove()
        }
      }

      if (loadingTimeout !== undefined) {
        window.clearTimeout(loadingTimeout)
      }
    }
  }, [manifests])

  useEffect(() => {
    function resolvePlugins() {
      const resolved: RegisteredPlugin[] = []

      for (const manifest of manifests) {
        const component = getPluginComponent(manifest.name)

        if (component) {
          resolved.push({ component, manifest })
        }
      }

      setPlugins(resolved)
      setErrors(pluginRegistrySnapshot().errors)

      if (resolved.length === manifests.length && manifests.length > 0) {
        setLoading(false)
      }
    }

    resolvePlugins()

    return onPluginRegistered(resolvePlugins)
  }, [manifests])

  return { discovering, discoveryError, errors, loading, manifests, plugins, refresh }
}

function appendDevCacheBust(url: string): string {
  const separator = url.includes('?') ? '&' : '?'

  return `${url}${separator}hermes_dv=${Date.now()}`
}
