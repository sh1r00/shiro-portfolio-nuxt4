When someone says "the site is slow", they are usually describing one of two completely different problems, and the fixes do not overlap.

**Server time** is how long before the first byte arrives. **Browser time** is everything the page then does: downloading assets, parsing JavaScript, building the layout.

We measured two sites this month that fail in opposite directions.

The storefront answers in **0.147 seconds** — quick by any standard — then takes **1.63 MB** to finish, four fifths of it photographs. [The Shop Tulu case study](/work/shop-tulu) goes through it.

A game transfers only **414 KB** and still takes **2.85 seconds** to become interactive, because 86% of what it ships is JavaScript that has to run before anything responds. [Dice Arena](/work/dice-arena) is the opposite failure.

Tuning the server would not help the second site at all. Compressing images would not help the first one's interactivity problem.

## How to tell which one you have

Open the network panel and look at two numbers: time to first byte, and the moment the page responds to a click. If the first is over half a second, you have a server or caching problem. If the second is much larger than the first, you have a browser problem.

## Why the distinction matters commercially

Image work is cheap and mechanical. JavaScript work is structural — it means deciding what has to run before the page is useful, and what can wait. Budgeting for the wrong one is how people spend three weeks and still feel a slow site.

Measure both before you spend anything.
