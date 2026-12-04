export function lokiNanosecondsToMilliseconds(timestamp) {
  if (typeof timestamp === 'number') {
    return Number.isFinite(timestamp) && Number.isInteger(timestamp)
      ? Math.trunc(timestamp / 1_000_000)
      : null
  }

  if (typeof timestamp !== 'string' || !/^-?\d+$/.test(timestamp.trim())) {
    return null
  }

  try {
    return Number(BigInt(timestamp.trim()) / 1_000_000n)
  } catch {
    return null
  }
}

export function formatLokiTimestamp(timestamp) {
  const milliseconds = lokiNanosecondsToMilliseconds(timestamp)

  if (milliseconds === null) return 'Unavailable'

  const date = new Date(milliseconds)

  if (Number.isNaN(date.getTime())) return 'Unavailable'

  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
