import { describe, expect, it } from 'vitest'
import { spannerScore, spannerStars, spannerVersus } from './rules'

describe('"Umwege" against the greedy computer', () => {
  it('the shorter valid network wins, within 0.5 % a draw', () => {
    expect(spannerVersus(39.8, 41.2)).toBe('human')
    expect(spannerVersus(41.3, 41.2)).toBe('draw')
    expect(spannerVersus(41.0, 41.2)).toBe('draw')
    expect(spannerVersus(41.5, 41.2)).toBe('machine')
  })

  it('stars: valid one, no longer than the computer two, optimal three; hints cap them', () => {
    expect(spannerStars(12, 10, 9, 0)).toBe(1)
    expect(spannerStars(10.02, 10, 9, 0)).toBe(2)
    expect(spannerStars(9.5, 10, 9, 0)).toBe(2)
    expect(spannerStars(9.04, 10, 9, 0)).toBe(3)
    expect(spannerStars(9, 10, 9, 1)).toBe(2)
    expect(spannerStars(9, 10, 9, 2)).toBe(1)
    expect(spannerStars(12, 10, 9, 1)).toBe(1)
  })

  it('ranks by the length as shown', () => {
    expect(spannerScore(9.025)).toBe(9)
    expect(spannerScore(9.4054)).toBe(9.4)
  })
})
