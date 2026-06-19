import type { HermesConnection } from '@/global'

import type { PluginManifest } from './types'

type BridgeRequest = Parameters<Window['hermesDesktop']['api']>[0]

export const api = {
  getPlugins: () => fetchJSON<PluginManifest[]>('/api/dashboard/plugins'),
  rescanPlugins: () => fetchJSON<{ count: number; ok: boolean }>('/api/dashboard/plugins/rescan')
}

export async function fetchJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const bridge = window.hermesDesktop?.api

  if (!bridge) {
    throw new Error('Hermes desktop API bridge is unavailable')
  }

  const request: BridgeRequest = {
    path: normalizeApiPath(path)
  }

  if (init?.method) {
    request.method = init.method
  }

  if (init?.body !== undefined) {
    request.body = init.body
  }

  return bridge<T>(request)
}

export async function buildDashboardPluginAssetUrl(pluginName: string, assetPath: string): Promise<string> {
  const connection = await window.hermesDesktop?.getConnection?.()

  if (!connection?.baseUrl) {
    throw new Error('Hermes desktop backend connection is unavailable')
  }

  const baseUrl = connection.baseUrl.replace(/\/+$/, '')
  const normalizedPluginName = encodeURIComponent(pluginName)
  const normalizedAssetPath = assetPath.replace(/^\/+/, '')

  return `${baseUrl}/dashboard-plugins/${normalizedPluginName}/${normalizedAssetPath}`
}

export async function authedFetch(path: string, init?: RequestInit): Promise<Response> {
  const connection = await getDesktopConnection()
  const headers = new Headers(init?.headers)

  if (connection.token) {
    headers.set('X-Hermes-Session-Token', connection.token)
  }

  return fetch(buildBackendUrl(connection.baseUrl, path), {
    ...init,
    credentials: init?.credentials ?? 'include',
    headers
  })
}

export async function buildWsAuthParam(): Promise<[string, string]> {
  const connection = await getDesktopConnection()

  if (connection.authMode === 'oauth') {
    const ticket = await fetchJSON<{ ticket: string }>('/api/auth/ws-ticket', { method: 'POST' })

    return ['ticket', ticket.ticket]
  }

  return ['token', connection.token]
}

export async function buildWsUrl(path: string, params?: Record<string, string>): Promise<string> {
  const connection = await getDesktopConnection()
  const [authName, authValue] = await buildWsAuthParam()
  const base = connection.wsUrl || connection.baseUrl.replace(/^http/, 'ws')
  const url = new URL(path, ensureTrailingSlash(base))

  for (const [key, value] of Object.entries(params ?? {})) {
    url.searchParams.set(key, value)
  }

  url.searchParams.set(authName, authValue)

  return url.toString()
}

async function getDesktopConnection(): Promise<HermesConnection> {
  const connection = await window.hermesDesktop?.getConnection?.()

  if (!connection?.baseUrl) {
    throw new Error('Hermes desktop backend connection is unavailable')
  }

  return connection
}

function buildBackendUrl(baseUrl: string, path: string): string {
  return new URL(path, ensureTrailingSlash(baseUrl)).toString()
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith('/') ? value : `${value}/`
}

function normalizeApiPath(path: string): string {
  const trimmed = path.trim()

  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}
