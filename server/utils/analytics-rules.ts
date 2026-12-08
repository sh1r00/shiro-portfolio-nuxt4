// Rules the collector applies, kept pure so they can be tested without a request.
//
// These are the parts where a mistake is a privacy or integrity bug rather than a cosmetic one:
// an unsanitised path can write arbitrary strings into the table, and a wrong user-agent parse
// silently mislabels every visitor.

/** Accepts same-site paths only: no protocol, no host, no protocol-relative `//evil.com`. */
export function sanitizePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  if (!raw.startsWith('/') || raw.startsWith('//')) return null
  // Control characters and whitespace have no business in a path we store.
  if (/[\u0000-\u001f\u007f\s]/.test(raw)) return null
  return raw.slice(0, 300)
}

export function referrerHost(raw: unknown): string {
  if (typeof raw !== 'string' || !raw) return ''
  try {
    return new URL(raw).hostname.slice(0, 120)
  } catch {
    return ''
  }
}

export function uaShape(ua: string) {
  const device = /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : /iPad|Tablet/i.test(ua) ? 'tablet' : 'desktop'
  const browser = /Edg\//.test(ua) ? 'Edge'
    : /OPR\//.test(ua) ? 'Opera'
      : /Firefox\//.test(ua) ? 'Firefox'
        : /Chrome\//.test(ua) ? 'Chrome'
          : /Safari\//.test(ua) ? 'Safari'
            : 'other'
  const os = /Windows/.test(ua) ? 'Windows'
    : /Android/.test(ua) ? 'Android'
      : /iPhone|iPad|iOS/.test(ua) ? 'iOS'
        : /Mac OS X/.test(ua) ? 'macOS'
          : /Linux/.test(ua) ? 'Linux'
            : 'other'
  return { device, browser, os }
}
