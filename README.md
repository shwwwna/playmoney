# Play Money

Sukli without the change, for 5 year olds. You run a store. Customers come up and ask for an amount, like "Seven pesos, please!", and the child taps bills and coins to make it. The money never runs out, there is no timer, and any way that adds up is right.

Play it at https://playmoney.bysnstudio.com

It counts along out loud with every tap. When the total is off, the customer says how much more they need or how much is too much, and nothing is lost. After a second miss, or when it has been quiet for a while, it wiggles something to tap. After a right answer the customer says thank you and the next one steps up.

## How it grows

The whole drawer is always there, but money that comes later is faint until its step.

| Step | Numbers | New money |
| --- | --- | --- |
| 1 | 1 to 10 | ₱1, ₱5 |
| 2 | 6 to 20 | ₱10 |
| 3 | 11 to 50 | ₱20 |
| 4 | 21 to 100 | ₱50, ₱100 |
| 5 | 101 to 500 | ₱200 |
| 6 | 201 to 1,000 | ₱500, ₱1,000 |

Every right answer is a star. After five stars the next step opens, if at least three of the five were right on the first try. Two hard ones in a row (two or more misses each) bring back smaller numbers, but the child keeps the stars and the money. Progress is remembered on that phone, tablet or computer only.

## The voice

The game uses the voice built into the device. The button for Filipino is on the start screen, and it only shows on devices that have a Filipino voice, because without one the game would go silent.

## Run it on your computer

There is nothing to build. Serve the `public` folder and open the address it prints:

```
npx serve public
```

## Put changes live

Push to `main`. Cloudflare Workers Builds picks it up and deploys it with `wrangler.toml`.

## What is where

| Path | What it is |
| --- | --- |
| `public/game.js` | The whole game: numbers, words, voice, customers, drawer, sound |
| `public/style.css` | The look, light and dark, from [Sukli](https://github.com/shwwwna/sukli) |
| `public/*.webp` | Bills and coins, also from Sukli, which has the script that draws them |
| `art/share.js` | Draws the icons and the link preview |
| `test/` | Checks that play the game in a real browser |

To change how it grows, edit `STEPS`, `ROW` and `SURE` at the top of `public/game.js`. Everything it says is in `TEXT`, in both languages.

## Checks

```
node test/rules.js      every rule of the game
node test/layout.js     eight screen sizes, light and dark
```

They need Node and Playwright with Chromium (`npm install playwright && npx playwright install chromium`).

## The money is made up on purpose

The bills and coins are original drawings from a pretend store, and each one says "Laro lang". Philippine rules limit copies of peso bills and coins, so keep them clearly fictional: no portraits, seals, signatures or government names.

The font is Hanken Grotesk, under the SIL Open Font License (`public/hanken-license.txt`).
