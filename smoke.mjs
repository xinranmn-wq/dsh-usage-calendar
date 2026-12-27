import assert from 'node:assert/strict'
import { foldSession, zeroDay, localDayKey, isPeakTime, nextPeakChange, stepCostCny, pricePayload, roundCny } from './usage-core.js'
import { scanSessions } from './index.js'

const peak = new Date(2026, 11, 24, 10, 30, 0, 0).getTime()
const off = new Date(2026, 11, 24, 19, 0, 0, 0).getTime()
const weekend = new Date(2026, 11, 26, 10, 30, 0, 0).getTime()
assert.equal(isPeakTime(peak), true)
assert.equal(isPeakTime(off), false)
assert.equal(isPeakTime(weekend), false)
assert.equal(isPeakTime(new Date(2026, 11, 24, 12, 0, 0, 0).getTime()), false)
assert.equal(nextPeakChange(peak), new Date(2026, 11, 24, 12, 0, 0, 0).getTime())
assert.equal(nextPeakChange(off), new Date(2026, 11, 25, 9, 0, 0, 0).getTime())

const parts = { inputTokens: 1000000, cacheReadTokens: 1000000, cacheWriteTokens: 0, outputTokens: 1000000 }
assert.equal(stepCostCny(parts, off, 'deepseek-account', 'deepseek-flash'), 1 + 0.02 + 4)
assert.equal(stepCostCny(parts, peak, 'deepseek-account', 'deepseek-flash'), 2 + 0.04 + 8)
assert.equal(stepCostCny(parts, off, 'local-qwen', 'qwen4-35b-a3b'), 0)

const byDate = new Map()
const snapshot = {
  inheritedEventCount: 1,
  events: [
    { type: 'assistant/message', seq: 0, time: off, data: { usage: { inputTokens: 999999, outputTokens: 1 }, message: { source: { provider: 'deepseek-account', model: 'deepseek-flash' } } } },
    { type: 'assistant/message', seq: 1, time: peak, data: { usage: { inputTokens: 100, outputTokens: 20, cacheReadTokens: 50 }, message: { source: { provider: 'deepseek-account', model: 'deepseek-flash' } } } },
    { type: 'compaction/summary', seq: 2, time: off, data: { provider: 'deepseek-account', model: 'deepseek-flash', usage: { inputTokens: 10, outputTokens: 5 } } },
  ],
}
const calls = foldSession(snapshot, byDate)
assert.equal(calls, 2)
const day = byDate.get(localDayKey(peak))
assert.equal(day.input, 110)
assert.equal(day.output, 25)
assert.equal(day.cacheRead, 50)
assert.equal(day.total, 185)
assert.equal(day.calls, 2)
assert.ok(day.costCny > 0)
assert.equal(roundCny(1.2345678), 1.234568)

const fakeCtx = {
  sessionQuery: {
    async listSessions() { return [{ header: { id: 's1' } }] },
    async readSession(id) { assert.equal(id, 's1'); return snapshot },
  },
}
const scan = await scanSessions(fakeCtx)
assert.equal(scan.sessions, 1)
assert.equal(scan.calls, 2)
assert.equal(scan.days.length, 1)
const pricing = pricePayload()
assert.equal(pricing.offPeak.cacheMiss, 1)
assert.equal(pricing.peak.output, 8)
console.log('usage-calendar smoke ok', scan)
