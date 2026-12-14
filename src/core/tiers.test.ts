import { describe, expect, it } from 'vitest'
import {
  firstOpen,
  isTier,
  nextTier,
  THREE_TIERS,
  TIERS,
  tierPosition,
  tierStars,
  type ThreeTier,
} from './tiers'

const LEVELS: Record<ThreeTier, readonly string[]> = { easy: ['a', 'b'], medium: ['c'], hard: ['d', 'e'] }

describe('tiers', () => {
  it('knows its tiers and their order', () => {
    expect(isTier('medium')).toBe(true)
    expect(isTier('tricky')).toBe(true)
    expect(isTier('normal')).toBe(false)
    expect(nextTier('easy', THREE_TIERS)).toBe('medium')
    expect(nextTier('medium', THREE_TIERS)).toBe('hard')
    expect(nextTier('medium', TIERS)).toBe('tricky')
    expect(nextTier('hard', TIERS)).toBeUndefined()
  })

  it('finds a level in its tier and the level after it', () => {
    expect(tierPosition(LEVELS, 'a')).toEqual({
      tier: 'easy',
      index: 0,
      count: 2,
      next: { level: 'b', tier: 'easy' },
    })
    // The last level of a tier leads to the next tier.
    expect(tierPosition(LEVELS, 'b')?.next).toEqual({ level: 'c', tier: 'medium' })
    expect(tierPosition(LEVELS, 'c')?.next).toEqual({ level: 'd', tier: 'hard' })
    expect(tierPosition(LEVELS, 'e')?.next).toBeUndefined()
    expect(tierPosition(LEVELS, 'x')).toBeUndefined()
  })

  it('takes four tiers in their order, "Knifflig" between "Mittel" and "Schwer"', () => {
    // The keys' order does not matter.
    const four = { hard: ['d'], tricky: ['t'], easy: ['a'], medium: ['m'] }
    expect(tierPosition(four, 'm')).toEqual({
      tier: 'medium',
      index: 0,
      count: 1,
      next: { level: 't', tier: 'tricky' },
    })
    expect(tierPosition(four, 't')?.next).toEqual({ level: 'd', tier: 'hard' })
    expect(tierPosition(four, 'a')?.next).toEqual({ level: 'm', tier: 'medium' })
  })

  it('skips empty tiers', () => {
    expect(tierPosition({ easy: ['a'], medium: [], hard: ['d'] }, 'a')?.next).toEqual({
      level: 'd',
      tier: 'hard',
    })
  })

  it('starts a tier at its first level without a win', () => {
    expect(firstOpen(['a', 'b', 'c'], (l) => l === 'a')).toBe('b')
    expect(firstOpen(['a', 'b'], () => true)).toBe('a')
    expect(firstOpen([], () => false)).toBeUndefined()
  })

  it('counts at most three stars per level', () => {
    expect(tierStars(['a', 'b', 'c'], (l) => (l === 'a' ? 3 : l === 'b' ? 5 : 0))).toEqual({ got: 6, max: 9 })
  })
})
