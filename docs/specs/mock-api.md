# Mock API

## Problem

The app needs a fare API that behaves like a real one: prices change while the traveller looks, seats run out, holds expire. No real API is available for the demo, so `server/` serves REST and live updates on one port, from generated data, the same way every time it starts.

## Behaviour

Terms are those of `GLOSSARY.md`. Prices are integers in minor units with a currency code. Server timestamps are UTC (`Z`); flight times carry the offset of their airport. Failures answer with a body of `ApiErrorSchema` in `contract/`: a malformed request other than a search is a 400 `{ "error": "invalid-request", "field": "<name>" }`, an unknown id a 404 `{ "error": "not-found" }`.

### Airports

1. `GET /api/airports?q=` returns up to 10 **airports** that match every word of `q`: their code, or a word of their city or name, starts with it, ignoring case, accents and apostrophes. Airports whose code matches come first, then the rest by city, then by code.
2. An empty `q` returns the 10 popular airports, the busiest in Canada first. A missing `q` is a 400.

### Search

3. `GET /api/offers?from&to&date&adults&cabin&currency` returns the **search**: its `searchId` and its **offers** ordered by departure time.
4. Invalid input is a 400 `{ "error": "invalid-search", "field": "<name>" }`: an unknown airport, `from` equal to `to`, a `date` that isn't `YYYY-MM-DD` or is before today at the origin airport, `adults` outside 1–9, a `cabin` other than `economy`, `premium-economy` or `business`, a `currency` other than `CAD` or `USD`.
5. A date more than 330 days after today at the origin airport returns no offers: airlines haven't published those schedules.
6. Toronto to Vancouver has the four flights of the examples. Any other route has 3 to 6 nonstop flights a day, made from the route. Each takes 40 minutes plus a minute per 13 km of the great circle between the airports, and up to 10 minutes more, to the nearest 5. Its starting Basic price is CAD 90 plus 9 cents per km, up to 30 % more or less, to the whole dollar. The same search returns the same `searchId`, flights and times every time. Only prices, seats left and status change, through the **market**.
7. An offer has an `id`, the `adults` and `cabin` of its search, the airline, one or more flight segments, its stops, its duration in minutes, three **fares**, its seats left, a `status` (`available` or `sold-out`) and a `version`. Each segment names the city of both airports (`fromCity`, `toCity`); its departure and arrival are an ISO 8601 time with the airport's offset plus the airport's IANA time zone.
8. The fares are Basic, Standard and Flex. Standard costs CAD 66 more per adult than Basic and Flex CAD 200 more. The offer's price is its Basic price. A fare price covers all adults: per-adult price × `adults`.
9. Prices in USD are the CAD price × 0.73, rounded half up to the cent, each fare converted on its own.
10. The cabin changes the price: Premium Economy is the Economy price × 1.6 and Business × 3, rounded to the whole dollar.

### Offer

11. `GET /api/offers/:offerId?currency=` returns the offer as it stands now, also without an earlier search (deep links, saved flights). An unknown or malformed id is a 404.

### Market

12. Every 5 to 15 seconds the market changes 1 to 3 **watched offers**: offers in a search made since the server started, or saved. A change either moves the Basic per-adult price by 3–8 % up or down, rounded to the whole dollar and kept within 50–200 % of its starting price, or lowers seats left by 1 or 2. Standard and Flex keep their difference to Basic.
13. An offer whose seats left reach 0 is `sold-out`.
14. Each change adds 1 to the offer's `version` and sends the whole offer on `search:<searchId>` for every search that contains it, on `offer:<offerId>:CAD` and `offer:<offerId>:USD`, and for a saved offer on `saved:CAD` and `saved:USD`, each in its channel's currency. Versions start higher every time the server starts, so an offer from before a restart is always the older copy. Subscribing to one of these channels sends its offers that have changed since the server started at once, so a change between the answer and the subscription isn't lost.

### Holds

15. `POST /api/holds` with an `Idempotency-Key` header and the body `{ offerId, fareId, expectedPrice }` creates a **hold**: the fare's price is fixed for 20 minutes and the offer's seats left drop by `adults`. It answers 201 with `{ id, offerId, fareId, price, status: "active", expiresAt, serverTime }`, the price in `expectedPrice`'s currency.
16. The same key with the same body answers 200 with the same hold; nothing is reserved twice. The same key with another body is a 422 `{ "error": "idempotency-key-reused" }`. A missing key is a 400.
17. An `expectedPrice` that differs from the fare's current price is a 409 `{ "error": "price-changed", "price": <current> }`. Too few seats left is a 409 `{ "error": "sold-out" }`.
18. The market keeps moving the offer's price; the hold keeps its own.
19. At `expiresAt` the hold becomes `expired` and its seats return to the offer. `DELETE /api/holds/:id` makes an active hold `released` and returns its seats; it answers 204, also for a hold that is no longer active. An unknown hold is a 404.
20. `GET /api/holds/:id` returns the hold. `GET /api/holds?offerId=` returns the offer's active holds, newest first; a missing `offerId` is a 400. Each change of status sends the hold on `hold:<id>`. Subscribing to `hold:<id>` of a hold that is no longer active sends it at once.

### Saved flights

21. `PUT /api/saved/:offerId` saves the offer with its current Basic price and answers 204. Saving it again keeps the first saved price. An unknown offer is a 404.
22. `GET /api/saved?currency=` returns the **saved flights**, newest first, each `{ offer, savedPrice, savedAt }` in the requested currency.
23. `DELETE /api/saved/:offerId` answers 204, also when the offer isn't saved. `POST /api/saved/:offerId/restore` puts a removed flight back in its place, with its first saved price and time, and answers 204, also when it is still saved. An offer that was never saved is a 404.

### Live updates

24. The socket at `/socket` speaks the protocol of `docs/adr/0002-realtime-over-websocket.md`.

### Failure on demand

25. `MOCK_LATENCY_MS` delays every REST response. `MOCK_ERROR_RATE` (0 to 1) answers that share of REST requests with a 503 `{ "error": "unavailable" }` before doing anything. `npm run server` starts with 600 ms and 0; tests use 0 and 0.

## Examples

Today is 2026-12-20 at every airport below. Toronto → Vancouver has a fixed schedule so the app's examples can use it.

| Given                                                 | When                                                | Then                                                                                                                                             |
| ----------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| —                                                     | `GET /api/airports?q=tor`                           | `YTZ` Billy Bishop Toronto City, `YYZ` Toronto Pearson                                                                                           |
| —                                                     | `GET /api/airports?q=new york`                      | `JFK` John F. Kennedy International, `LGA` LaGuardia                                                                                             |
| —                                                     | `GET /api/airports?q=montre`                        | `YUL` Montréal–Trudeau                                                                                                                           |
| —                                                     | `GET /api/airports?q=`                              | `YYZ`, `YVR`, `YUL`, `YYC`, `YEG`, `YOW`, `YWG`, `YHZ`, `YTZ`, `YLW`                                                                             |
| —                                                     | `GET /api/airports?q=q`                             | `YQB` Québec City Jean Lesage                                                                                                                    |
| —                                                     | search YYZ → YVR, 2027-01-15, 1 adult, economy, CAD | 4 offers: F8 641 06:00 (1 stop, YYC), PD 2391 07:15, AC 115 08:00, WS 701 10:30                                                                  |
| —                                                     | search YYZ → YUL (505 km), 1 adult, economy, CAD    | each flight takes 80 to 90 minutes and starts at CAD 95 to 176                                                                                   |
| —                                                     | search YYZ → HNL (7,470 km), 1 adult, economy, CAD  | each flight takes 10 h 10 to 10 h 30 and starts at CAD 533 to 992                                                                                |
| —                                                     | search YYZ → YVR, 2027-01-15, 1 adult, economy, CAD | AC 115 departs `2027-01-15T08:00:00-05:00` `America/Toronto`, arrives `2027-01-15T10:25:00-08:00` `America/Vancouver`, 325 minutes, seats left 4 |
| —                                                     | the same search                                     | AC 115 Basic 38900 CAD, Standard 45500 CAD, Flex 58900 CAD                                                                                       |
| —                                                     | the same search in USD                              | AC 115 Basic 28397 USD, Standard 33215 USD, Flex 42997 USD                                                                                       |
| —                                                     | the same search, 2 adults                           | AC 115 Basic 77800 CAD, Standard 91000 CAD                                                                                                       |
| —                                                     | the same search, business                           | AC 115 Basic 116700 CAD, Standard 123300 CAD                                                                                                     |
| —                                                     | F8 641 segments                                     | YYZ 06:00 `-05:00` → YYC 08:35 `-07:00`; YYC 10:00 `-07:00` → YVR 11:10 `-08:00`; 490 minutes                                                    |
| —                                                     | search YYZ → YYZ                                    | 400, `field: "to"`                                                                                                                               |
| —                                                     | search with date 2026-12-19                         | 400, `field: "date"`                                                                                                                             |
| —                                                     | search with date 2027-11-15                         | 4 offers                                                                                                                                         |
| —                                                     | search with date 2027-11-16                         | 200, no offers                                                                                                                                   |
| AC 115 Basic is 38900 CAD                             | the market moves it up 5 %                          | Basic 40800, Standard 47400, version + 1                                                                                                         |
| AC 115 Basic is 38900 CAD                             | the market moves it down 8 %                        | Basic 35800                                                                                                                                      |
| AC 115 Standard is 45500 CAD, seats left 4, 14:12:00Z | hold AC 115 Standard, expected 45500 CAD, key `k1`  | 201, price 45500 CAD, `expiresAt` 14:32:00Z, seats left 3                                                                                        |
| hold `k1` exists                                      | the same request again                              | 200, the same hold id, seats left 3                                                                                                              |
| hold `k1` exists                                      | key `k1`, fare Flex                                 | 422 `idempotency-key-reused`                                                                                                                     |
| AC 115 Basic moved to 40100 CAD                       | hold Standard, expected 45500 CAD, key `k2`         | 409 `price-changed`, price 46700 CAD                                                                                                             |
| hold `k1` active, seats left 3                        | 14:32:00Z                                           | hold `expired`, seats left 4, sent on `hold:<id>`                                                                                                |
| AC 115 saved at Basic 40100 CAD                       | Basic moves to 38900; `GET /api/saved?currency=CAD` | `savedPrice` 40100 CAD, offer price 38900 CAD                                                                                                    |
| —                                                     | `MOCK_ERROR_RATE=1`, any REST request               | 503 `unavailable`                                                                                                                                |

## Out of scope

- Accounts and sign-in: one demo traveller, shared by every client.
- Booking, passenger details, payment.
- Round trips and multi-city.
- Keeping data across restarts.

## Edge cases

- A hold for a sold-out offer is a 409 `sold-out`.
- A second hold on the same offer with a new key is allowed and reserves more seats.
- A search for 9 adults on an offer with 4 seats left still lists it; holding it is a 409 `sold-out`.
- Saved flights stay watched after their offer sells out; the market no longer changes them.
- Two clients subscribed to the same channel receive the same message.

## Open questions

- None.
