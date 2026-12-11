import { describe, expect, it } from 'vitest'
import { beijingTime, dateOrdinal, daysToDate, DEFAULT_HOME_CARD } from '../src/features/homeCard/date'

describe('optional date card', () => {
  it('starts off with no preselected date', () => {
    expect(DEFAULT_HOME_CARD).toEqual({ mode: 'off', date: '' })
  })
  it('counts civil dates rather than seconds, including around DST and year-end', () => {
    expect(daysToDate('2027-01-01', new Date(2026, 11, 31, 23, 59))).toBe(1)
    expect(daysToDate('2026-03-09', new Date(2026, 2, 8, 23, 59))).toBe(1)
    expect(daysToDate('2026-03-08', new Date(2026, 2, 8, 15))).toBe(0)
    expect(daysToDate('2026-03-08', new Date(2026, 2, 9))).toBe(-1)
  })
  it('validates leap days and local date input', () => {
    expect(dateOrdinal('2028-02-29')).not.toBeNull()
    expect(dateOrdinal('2027-02-29')).toBeNull()
    expect(dateOrdinal('2026-11-31')).toBeNull()
    expect(daysToDate('', new Date())).toBeNull()
  })
  it('prints Asia/Shanghai time independently of the device', () => {
    expect(beijingTime(new Date('2026-11-27T16:05:00Z'))).toBe('00:05')
    expect(beijingTime(new Date('2026-11-28T15:59:00Z'))).toBe('23:59')
  })
})
