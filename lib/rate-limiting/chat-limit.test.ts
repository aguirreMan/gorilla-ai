import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest'
import { rateLimitTracker } from './chat-limit'

describe('rateLimitTracker', () => {
    let limiter: ReturnType<typeof rateLimitTracker>

    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date('2026-01-01T12:00:00Z'))

        limiter = rateLimitTracker({
            limit: 3,
            resetInterval: 60 * 60 * 1000,
        })
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    const HOUR_MS = 60 * 60 * 1000


    test('resets the quota exactly at the expiration timestamp', async () => {
        const oneHour = 60 * 60 * 1000

        // Exhaust the quota
        await limiter.limit('user_123')
        await limiter.limit('user_123')
        await limiter.limit('user_123')

        // One millisecond before expiration
        vi.advanceTimersByTime(oneHour - 1)

        const beforeExpiration = await limiter.limit('user_123')

        expect(beforeExpiration.success).toBe(false)
        expect(beforeExpiration.remaining).toBe(0)

        // Reach the exact expiration timestamp
        vi.advanceTimersByTime(1)

        const atExpiration = await limiter.limit('user_123')

        expect(atExpiration.success).toBe(true)
        expect(atExpiration.remaining).toBe(2)
        expect(atExpiration.resetTime).toBe(Date.now() + oneHour)
    })

    test('allows the first request', async () => {
        const now = Date.now()

        const result = await limiter.limit('user_123')

        expect(result.success).toBe(true)
        expect(result.remaining).toBe(2)
        expect(result.limit).toBe(3)
        expect(result.resetTime).toBe(now + HOUR_MS)
    })

    test('decreases remaining quota after each request', async () => {
        const first = await limiter.limit('user_123')
        const second = await limiter.limit('user_123')
        const third = await limiter.limit('user_123')

        expect(first.remaining).toBe(2)
        expect(second.remaining).toBe(1)
        expect(third.remaining).toBe(0)
    })

    test('allows the final permitted request', async () => {
        await limiter.limit('user_123')
        await limiter.limit('user_123')

        const result = await limiter.limit('user_123')

        expect(result.success).toBe(true)
        expect(result.remaining).toBe(0)
    })

    test('rejects requests exceeding the quota', async () => {
        await limiter.limit('user_123')
        await limiter.limit('user_123')

        const lastAllowed = await limiter.limit('user_123')
        const rejected = await limiter.limit('user_123')

        expect(rejected.success).toBe(false)
        expect(rejected.remaining).toBe(0)
        expect(rejected.limit).toBe(3)
        expect(rejected.resetTime).toBe(lastAllowed.resetTime)
    })

    test('maintains independent quotas for different users', async () => {

    })
})