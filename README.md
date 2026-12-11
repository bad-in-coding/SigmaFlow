# SigmaFlow

SigmaFlow is a charting tool. One membership draws a flagship study on our chart and covers bar-close alerts. The browser receives plot values and markers only.

This repository is the v1 app shell: the site, accounts, billing, the chart page, and the database. It is shaped for Next.js on Vercel. The study itself is not here.

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Public pages load with empty keys. The chart, account, and admin routes need Clerk. Billing and the customer list need Postgres.

1. Create a Postgres database (Neon is the intended host) and set `DATABASE_URL`.
2. Apply the schema: `npm run db:migrate`.
3. Create a Clerk application and set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`.
4. In Stripe, create two recurring prices for one membership: monthly and annual. Set `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_ANNUAL`. Enable Stripe Tax and the customer portal in the Dashboard.
5. Point a webhook at `/api/stripe/webhook` and set `STRIPE_WEBHOOK_SECRET`. Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
6. Subscribe the webhook to `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`, and `charge.dispute.created`.
7. Put your Clerk user id in `ADMIN_CLERK_USER_IDS` to open `/admin`.
8. Leave `CHECKOUT_ENABLED=false` until the first-sale checklist below is true.

`npm test` runs the entitlement, billing, and payload checks. `npm run build` is the Vercel build.

Set the same environment variables in the Vercel project. `APP_URL` should be the public origin, with no trailing slash, so Stripe can return to the site.

## What the membership does

| Subscription state | Chart and alerts |
| --- | --- |
| Incomplete or unpaid | Off |
| Active | On |
| Past due | On for 3 days, then off |
| Canceled | On until the period ends, then off |
| Refunded or disputed | Off now |

Webhooks are the only writer of subscription rows. The event id is stored and a duplicate delivery is ignored. A failed delivery is marked so Stripe can retry it. The chart route and the alert gate both use this table. A checkout return URL does not grant access. Unpaid requests get no series.

Checkout is implemented and switched off. `CHECKOUT_ENABLED` must be the string `true` before a session can be created. The price is not shown on the site.

## Chart contract

`GET /api/series` requires a signed-in member with an active entitlement. The response is candles, and may include series titled SigmaFlow, Stop, and Target, and markers whose text is Long or Short. The study is not ported, so series and markers are empty. The browser does not receive a formula. Unpaid requests get no candles.

An entitled request stores closed bars in Postgres and serves those rows back. The three symbols are:

| Symbol | What it is | Source | Delay |
| --- | --- | --- | --- |
| BTCUSD | Bitcoin in USD | Binance public klines for BTCUSDT, from `data-api.binance.vision` (the same kline payload as `api.binance.com`; that host returned HTTP 451 from this network) | The forming candle is dropped. On a 1-hour chart the newest bar is the last completed hour, so the delay is up to one hour. |
| XAUUSD | Gold in USD | Yahoo Finance chart for `GC=F`, the COMEX gold futures contract. This is the public gold series that responded. It is not a broker spot feed. | The forming hour is dropped. After that, the newest closed hour was about 14 minutes old when checked at 13:14 UTC on 11 December 2026. |
| USTEC100 | Nasdaq-100 | Yahoo Finance chart for `^NDX`, the cash Nasdaq-100 index | The forming bar is dropped. The index only prints during the US cash session. Before the open on 11 December 2026 the newest bar was the prior session's close. |

Preset labels are Conservative, Standard, and Sensitive. The server accepts the label and does not return a parameter map. The chart can switch among XAUUSD, USTEC100, and BTCUSD.

The chart is [Lightweight Charts](https://www.tradingview.com/), Apache License 2.0. The attribution required by that license is on the disclaimer and in `THIRD_PARTY_NOTICES.md`. The in-chart logo is off because the page already carries the notice and the link. Do not add a TradingView widget, Advanced Charts, or invite-only script delivery.

## Intentionally not built

- A licensed market-data contract. The three symbols above are delayed public candles so the chart can be used before that contract. They are not a feed you can sell. Checkout stays off.
- A broker connection or order entry.
- The flagship port and a Pine parity check. There is no study in this repository, and none should be added to the client, the database, or an API response.
- The always-on worker that will ingest bars, run the study, and send bar-close alerts. A Vercel function is the wrong place for that loop. Alert entitlement is already on the membership; delivery is not.
- Email and chat delivery, feed-lag paging, and Stripe failure paging.
- A published price. Set it after the data quote, high enough to clear the license fee.
- Checkout. The code is here and the switch is off.

## Before the first sale

1. Name the one asset class.
2. Sign one vendor contract that allows showing that data to paying subscribers, and know the fee.
3. Replace the public delayed candles with history and live bars from that vendor.
4. Port the flagship on the worker. Keep it out of this web app.
5. Record a parity check against the same candles, and have it signed.
6. Review the chart response and the client bundle: plot values and markers only.
7. Turn Stripe live. Confirm an unpaid or past-due account cannot load the series or receive alerts.
8. Send a bar-close alert from the worker to email.
9. Keep the terms and disclaimer live: charting tool, not advice, no broker, hypothetical results.

Then set `CHECKOUT_ENABLED=true`. Until then the site can explain the membership. It must not take a payment.
