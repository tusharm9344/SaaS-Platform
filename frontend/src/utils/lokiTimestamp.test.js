import assert from 'node:assert/strict'
import { test } from 'node:test'
import process from 'node:process'

import {
  formatLokiTimestamp,
  lokiNanosecondsToMilliseconds,
} from './lokiTimestamp.js'

process.env.TZ = 'UTC'

const timestamp = 1705314645123000000

test('converts Loki nanoseconds to milliseconds', () => {
  assert.equal(lokiNanosecondsToMilliseconds(timestamp), 1705314645123)
  assert.equal(
    lokiNanosecondsToMilliseconds(String(timestamp)),
    1705314645123,
  )
})

test('formats a Loki timestamp as the displayed date and time', () => {
  assert.equal(formatLokiTimestamp(timestamp), '15 Jan 2024, 10:30 am')
})

test('returns unavailable for missing or invalid Loki timestamps', () => {
  for (const value of [undefined, null, '', 'not-a-timestamp', NaN]) {
    assert.equal(formatLokiTimestamp(value), 'Unavailable')
  }
})
