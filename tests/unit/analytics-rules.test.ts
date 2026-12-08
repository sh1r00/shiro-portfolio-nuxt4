import { describe, it, expect } from 'vitest'
import { sanitizePath, referrerHost, uaShape } from '../../server/utils/analytics-rules'

describe('sanitizePath', () => {
  it('accepts same-site paths', () => {
    expect(sanitizePath('/')).toBe('/')
    expect(sanitizePath('/work/shop-tulu')).toBe('/work/shop-tulu')
    expect(sanitizePath('/agent-skills?x=1')).toBe('/agent-skills?x=1')
  })

  it('rejects anything that is not a path', () => {
    expect(sanitizePath('https://evil.example/x')).toBeNull()
    expect(sanitizePath('//evil.example/x')).toBeNull()
    expect(sanitizePath('work/shop-tulu')).toBeNull()
    expect(sanitizePath('')).toBeNull()
    expect(sanitizePath(null)).toBeNull()
    expect(sanitizePath(42)).toBeNull()
  })

  it('rejects control characters and whitespace, and caps the length', () => {
    expect(sanitizePath('/a\nb')).toBeNull()
    expect(sanitizePath('/a b')).toBeNull()
    expect(sanitizePath(`/${'x'.repeat(500)}`)?.length).toBe(300)
  })
})

describe('referrerHost', () => {
  it('reduces a URL to its host, dropping the query string', () => {
    expect(referrerHost('https://news.ycombinator.com/item?id=1&email=a@b.c')).toBe('news.ycombinator.com')
    expect(referrerHost('https://example.com')).toBe('example.com')
  })

  it('returns empty for garbage rather than throwing', () => {
    expect(referrerHost('not a url')).toBe('')
    expect(referrerHost('')).toBe('')
    expect(referrerHost(undefined)).toBe('')
  })
})

describe('uaShape', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
  const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  const macFirefox = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0'
  const edge = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0'

  it('classifies devices', () => {
    expect(uaShape(iphone).device).toBe('mobile')
    expect(uaShape(android).device).toBe('mobile')
    expect(uaShape(windows).device).toBe('desktop')
  })

  it('classifies browsers, Edge before Chrome', () => {
    expect(uaShape(edge).browser).toBe('Edge')
    expect(uaShape(windows).browser).toBe('Chrome')
    expect(uaShape(macFirefox).browser).toBe('Firefox')
    expect(uaShape(iphone).browser).toBe('Safari')
  })

  it('classifies operating systems', () => {
    expect(uaShape(iphone).os).toBe('iOS')
    expect(uaShape(android).os).toBe('Android')
    expect(uaShape(windows).os).toBe('Windows')
    expect(uaShape(macFirefox).os).toBe('macOS')
    expect(uaShape('curl/8.0').browser).toBe('other')
  })
})
