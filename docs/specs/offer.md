# Offer and hold

## Problem

The traveller found an offer they like, but its price keeps moving. They need to see the whole flight, choose a fare and fix its price long enough to decide. A hold does that for 20 minutes, and the app must never show it as made before the airline has agreed, or make it twice.

## Behaviour

Terms are those of `GLOSSARY.md`. The data comes from the mock API (`docs/specs/mock-api.md`), priced in the currency picked in the settings (`docs/specs/settings.md`).

### The offer screen

1. Tapping an offer of a search opens its screen, a sold-out one too. The title is the flight number, with the airline under it.
2. The screen opens from a link: `travelapp:///search/offers/YYZ-YVR.2027-01-15.AC115.1.economy`. An offer the mock API doesn't know shows "This flight isn't available".
3. While the offer loads, the screen shows skeletons. If it can't load, it shows "Couldn't load this flight" and a Try again button.
4. The screen shows the date, the adults and the cabin, then each segment: the city and code of both airports, departure and arrival in each airport's local time (with "+1" when it lands the next day), its duration and aircraft. Between two segments it shows the time on the ground and the airport.
5. It shows the seats left as an offer's card does: "N seats left" up to 9, highlighted at 5 or fewer, and "9+ seats" above.
6. It lists the three fares with their conditions and prices for all adults. Basic: cabin bag, no changes. Standard: cabin bag, 23 kg bag and seat choice. Flex: Standard and free changes. Standard is chosen at first.
7. The bar at the bottom shows the chosen fare's price, the currency and the adults, and a "Hold for 20 min" button. It takes the place of the tab bar, which the review hides too.

### Live prices

8. While the screen is open, each change the market sends updates prices, seats and status in place. A lower `version` than the one shown is ignored. After the connection comes back, the offer loads again.
9. When the chosen fare's price differs from the one the screen first loaded, a banner names the fare and the difference: "Standard went up by $13" or "Standard went down by $12". It goes away when the price is back, and while the fare is held.
10. The hold button is disabled when fewer seats are left than the search has adults, with "Sold out" at 0 seats and "Not enough seats" above 0.

### Holding a fare

11. "Hold for 20 min" asks for a hold at the price shown. Until the answer comes, the button says "Holding…", and neither it nor the fares can be tapped. The app never shows a hold the mock API hasn't confirmed.
12. When the hold is made, the bar shows the held price, the time left counting down each second ("19:48"), "Until 2:32 p.m." on the device's clock, and a Continue button. The fares stay visible but can't be changed.
13. If the price moved first, no hold is made: the screen shows the new prices and "The price changed before we could hold it". Holding again takes another tap and uses the new price.
14. If the seats ran out first, the screen shows the current seats and rule 10 applies.
15. If the request fails or gets no answer, the bar shows "Couldn't hold the price" and Try again. Trying again sends the same idempotency key, so a hold that was made after all is not made twice. Choosing another fare, or a new price, starts a new request with a new key.
16. The time left counts from the mock API's clock, so a device with the wrong time shows the right countdown. It stays right after the app was in the background.
17. A held fare is still shown as held when the traveller comes back to the offer, also after the app was restarted. If the offer has several active holds, the newest one is shown.
18. When the time runs out or the mock API says the hold ended, the bar shows "Your hold ended" above the current price, and the fare can be held again.

### Reviewing the trip

19. Continue opens the review of the hold, also from a link: `travelapp:///search/holds/<holdId>`. Its title is "Review trip".
20. It shows the time left, the route, the date, the times at both airports, the flight number, the fare, the adults and the held total. A disabled "Continue to payment" button says that booking isn't part of this demo.
21. "Release hold" asks to confirm. After a yes, the hold ends, its seats go back and the traveller returns to the offer, which can be held again. While the release is on its way, it can't be sent twice. If it fails, the hold stays and the screen shows "Couldn't release the hold".
22. When the hold has ended, the review shows "Your hold ended at 2:32 p.m." and "See current price", which opens the offer; a hold that was released has no time to tell, so it shows "Your hold ended". An unknown hold shows "This hold isn't available"; one that can't load shows "Couldn't load your hold" and Try again.

### Accessibility and language

23. Every text is in English and French. VoiceOver reads each segment and each fare as one element, says which fare is chosen, and reads the time left in minutes when asked, without speaking every second.

### Changes to the mock API

24. An offer also carries its `adults` and `cabin`, and each segment the cities of its airports (`fromCity`, `toCity`), so an offer opened from a link can be shown without its search.
25. `GET /api/holds?offerId=` returns the offer's active holds, newest first; none is an empty list. A missing `offerId` is a 400.
26. Subscribing to `offer:<offerId>:<currency>` sends the offer at once if it has changed since the server started, as a search's channel does.

## Examples

AC 115 YYZ → YVR on 2027-01-15, 1 adult, Economy, CAD: Basic 38900, Standard 45500, Flex 58900, 4 seats left.

| Given                                                   | When                                   | Then                                                                                |
| ------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------- |
| —                                                       | the screen opens                       | Toronto YYZ 8:00 a.m. → Vancouver YVR 10:25 a.m., 5h 25m, Boeing 737 MAX 8          |
| —                                                       | the screen opens                       | Basic $389, Standard $455 chosen, Flex $589, "4 seats left" highlighted, bar $455   |
| F8 641, one stop                                        | the screen opens                       | YYZ 6:00 a.m. → YYC 8:35 a.m., "1h 25m in Calgary", YYC 10:00 a.m. → YVR 11:10 a.m. |
| Standard chosen                                         | the market sends Standard at 46800     | $468, "Standard went up by $13"                                                     |
| Standard chosen, $468 shown                             | the market sends Standard at 45500     | $455, no banner                                                                     |
| seats left 1, 2 adults                                  | —                                      | "Not enough seats", the button is disabled                                          |
| hold answered at 14:12:00Z, ends 14:32:00Z              | 12 seconds later                       | "19:48", $455 held                                                                  |
| the device's clock is 10 minutes ahead                  | the same hold, 12 seconds later        | "19:48"                                                                             |
| the traveller taps the hold button twice                | —                                      | one request                                                                         |
| Standard shown at 45500, now 46700                      | the traveller holds it                 | "The price changed before we could hold it", $467, no hold                          |
| the first request got no answer                         | the traveller taps Try again           | a second request with the same key, one hold                                        |
| the first request failed, then the traveller picks Flex | the traveller holds it                 | a request with a new key                                                            |
| AC 115 Standard is held                                 | the app restarts and opens AC 115      | $455 held, the time left                                                            |
| the hold is active                                      | 20 minutes pass                        | "Your hold ended", the current price, the fare can be held                          |
| the hold is active                                      | the traveller releases it and confirms | back on AC 115, "Hold for 20 min"                                                   |
| the device's first language is French                   | the screen opens                       | Standard 455 $, 8 h 00 → 10 h 25, 4 places restantes                                |

## Out of scope

- Saving the offer: the Saved feature brings its button.
- A reminder before the hold ends, and haptics: they come with the settings that switch them.
- Booking, passenger details and payment. The price isn't split into fare and taxes: the API doesn't know them.
- A list of all the traveller's holds.
- Terminals: the API doesn't know them.

## Edge cases

- The price changes while a fare is held: the held price stays, and the bar shows it.
- The countdown reaches 0 before the mock API's message, or while the connection is down: the hold is shown as ended.
- The mock API restarted and forgot the hold: the offer shows its current price and can be held again; the review shows "This hold isn't available".
- The traveller leaves the screen while a hold is being made: when they come back, the hold shows if it was made, and a failure shows with Try again. A failure or a refusal they already saw isn't shown again: the screen has loaded the offer's holds since.
- The traveller leaves the review while the hold is being released: they stay where they went.
- An offer's date passed while the app stayed open: the mock API no longer knows it, as in rule 2.

## Open questions

- None.
