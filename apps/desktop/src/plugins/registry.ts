import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'

import { DESKTOP_PLUGIN_CAPABILITIES } from './capabilities'
import { api, authedFetch, buildDashboardPluginAssetUrl, buildWsAuthParam, buildWsUrl, fetchJSON } from './sdk-backend'
import { components } from './sdk-components'
import { isoTimeAgo, timeAgo } from './sdk-utils'
import { registerSlot } from './slots'

type RegistryListener = () => void

const registered = new Map<string, React.ComponentType>()
const loadErrors = new Map<string, string>()
const listeners = new Set<RegistryListener>()

export const SDK_CONTRACT_VERSION = '1.1.0'

export function notifyPluginRegistry() {
  for (const listener of listeners) {
    listener()
  }
}

function registerPlugin(name: string, component: React.ComponentType) {
  loadErrors.delete(name)
  registered.set(name, component)
  notifyPluginRegistry()
}

export function getPluginComponent(name: string): React.ComponentType | undefined {
  return registered.get(name)
}

export function getPluginLoadError(name: string): string | undefined {
  return loadErrors.get(name)
}

export function setPluginLoadError(name: string, message: string) {
  loadErrors.set(name, message)
  notifyPluginRegistry()
}

export function onPluginRegistered(listener: RegistryListener): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

export function exposePluginSDK() {
  window.__HERMES_PLUGINS__ = {
    register: registerPlugin,
    registerSlot
  }

  window.__HERMES_PLUGIN_SDK__ = {
    React,
    api,
    authedFetch,
    buildDashboardPluginAssetUrl,
    buildWsAuthParam,
    buildWsUrl,
    capabilities: DESKTOP_PLUGIN_CAPABILITIES,
    components,
    fetchJSON,
    hooks: {
      createContext,
      useCallback,
      useContext,
      useEffect,
      useMemo,
      useRef,
      useState
    },
    sdkVersion: SDK_CONTRACT_VERSION,
    useI18n,
    utils: { cn, isoTimeAgo, timeAgo }
  }
}

export function pluginRegistrySnapshot() {
  return {
    errors: new Map(loadErrors),
    registered: new Map(registered)
  }
}
