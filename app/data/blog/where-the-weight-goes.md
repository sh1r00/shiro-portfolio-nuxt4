Before optimising a page, measure where the weight actually is. Almost everyone guesses wrong.

A storefront we audited transferred **1,630 KB** across 38 requests. The breakdown:

- **1,338 KB images (82%)**
- 235 KB JavaScript
- 54 KB CSS

Four out of five bytes were photographs. Every conversation about "the JavaScript bundle" was, at best, an argument about the remaining 18%. [The full measurement](/work/shop-tulu).

## The single worst offender

The hero image was **6,000 pixels wide** — sized for a billboard — and it was the only image on the page without `width` and `height` attributes. Those two facts caused two different problems: weight, and layout shift.

The same inline measurement API that powers your browser devtools can give you this in a few lines:

    const res = performance.getEntriesByType('resource')
    const img = res.filter(r => r.initiatorType === 'img')
    const kb = img.reduce((a, r) => a + r.transferSize, 0) / 1024

## What actually moves the number

1. Serve the size you display. A 6000px original has no business on a 390px phone.
2. Use a modern format. WebP or AVIF, not the source JPEG.
3. Set `width` and `height` so the browser reserves space.
4. Lazy-load below the fold — but never the hero.

## What rarely matters

Reordering CSS imports, minifying already-minified libraries, and arguing about which bundler. Those are single-digit kilobytes on a page whose problem is a photograph measured in megabytes.

Measure the composition before you optimise. The answer is usually images, and the fix is usually boring.
