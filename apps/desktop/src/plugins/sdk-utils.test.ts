import { afterEach, describe, expect, it, vi } from 'vitest'

import { isoTimeAgo, timeAgo } from './sdk-utils'

describe('desktop plugin SDK time helpers', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('matches the dashboard relative-time contract', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-19T12:00:00Z'))

    expect(timeAgo(Date.parse('2026-06-19T11:59:30Z') / 1000)).toBe('just now')
    expect(timeAgo(Date.parse('2026-06-19T11:55:00Z') / 1000)).toBe('5m ago')
    expect(timeAgo(Date.parse('2026-06-19T10:00:00Z') / 1000)).toBe('2h ago')
    expect(isoTimeAgo('2026-06-18T12:00:00Z')).toBe('1d ago')
    expect(isoTimeAgo('not-a-date')).toBe('unknown')
  })
})
