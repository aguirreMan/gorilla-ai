interface RateLimitConfig {
    limit: number
    resetInterval: number
}

interface RateLimitEntry {
    count: number
    resetTime: number
}


interface RateLimitResponse {
    success: boolean
    limit: number
    remaining: number
    resetTime: number
}


function rateLimitTracker(config: RateLimitConfig) {
    const { limit: maxRequests, resetInterval } = config
    //validate max rquests and reset interval

    if (!Number.isSafeInteger(maxRequests) || maxRequests <= 0) {
        throw new RangeError('Rate limit must be a positive safe integer.')
    }

    if (!Number.isSafeInteger(resetInterval) || resetInterval <= 0) {
        throw new RangeError('Reset interval must be a positive safe integer in milliseconds.')
    }

    const storage = new Map<string, RateLimitEntry>()

    return {
        async limit(key: string): Promise<RateLimitResponse> {
            const now = Date.now()
            const entry = storage.get(key)

            // 1. Handle new or expired entries
            if (!entry || now >= entry.resetTime) {
                const resetTime = now + resetInterval
                storage.set(key, { count: 1, resetTime })

                return {
                    success: true,
                    limit: maxRequests,
                    remaining: Math.max(0, maxRequests - 1),
                    resetTime,
                }
            }

            // 2. Handle exhausted quotas
            if (entry.count >= maxRequests) {
                return {
                    success: false,
                    limit: maxRequests,
                    remaining: 0,
                    resetTime: entry.resetTime,
                }
            }
            // 3. Increment count and allow request
            storage.set(key, { count: entry.count + 1, resetTime: entry.resetTime })
            return {
                success: true,
                limit: maxRequests,
                remaining: Math.max(0, maxRequests - entry.count - 1),
                resetTime: entry.resetTime,
            }
        }
    }
}

export const chatGenerationRateLimiting = rateLimitTracker({
    limit: 40,
    resetInterval: 60 * 60 * 1000,
})