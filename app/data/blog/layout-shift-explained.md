Layout shift is the page rearranging itself while you are reading it. You click "Read more" and the button has moved. You start typing an email and the field jumps. It feels careless, even when nothing is broken.

The score browsers report for it is CLS — cumulative layout shift. Under **0.1** is good; over **0.25** is bad.

Two sites we measured this month:

- A storefront at **0.0885** — technically passing, 0.0115 from failing, caused by one unsized hero image.
- A game at **0.0056** — effectively zero, because everything on the page is drawn in markup with known dimensions.

## The three causes, in order of frequency

**Images without dimensions.** The browser cannot reserve space for something it does not know the size of. Add `width` and `height`, or an aspect ratio box.

**Fonts swapping late.** A fallback font renders, then the real one arrives with different metrics and everything shifts. `font-display: optional` or a metric-matched fallback fixes it.

**Content injected above the fold.** A cookie banner, an ad slot, a late-loading announcement. Reserve the space whether or not the content arrives.

## Why it is worth fixing

Shift is the defect users feel most and name least. Nobody says "your cumulative layout shift is 0.3". They say the site feels cheap, and they leave.

The fix is almost always two attributes. It is the highest ratio of user-perceived quality to engineering effort on the entire performance list.
