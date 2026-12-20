# Search

## Problem

The traveller wants one-way flights between two airports on one date and needs to see how their prices move before choosing one. Fares change while they look, so the offers stay live: prices and seats update in place, and each offer shows how far its price has moved since they loaded.

## Behaviour

Terms are those of `GLOSSARY.md`. Searches go to the mock API (`docs/specs/mock-api.md`), priced in the currency picked in the settings (`docs/specs/settings.md`).

### The search form

1. The Search tab shows the form: From, To, Date, Adults and Cabin, and a Search flights button.
2. The form starts with no airports, tomorrow's date on the device, 1 adult and Economy.
3. Tapping From or To opens the airport picker. Tapping the swap button exchanges From and To.
4. The date picker offers today to 330 days ahead on the device. Adults are 1 to 9. Cabins are Economy, Premium Economy and Business. A date that has passed while the app stayed open gives way to tomorrow's.
5. Search flights is disabled until From and To are both chosen and differ.
6. The form keeps its values while the traveller moves between tabs and screens.

### The airport picker

7. The picker opens with the popular airports, under "Popular airports", and a search field. 300 ms after the traveller stops typing, it lists the airports that match (`GET /api/airports?q=`), each with its city, name and code. If none does, it shows "No airports found". If the lookup fails, it shows "Couldn't look up airports" and a Try again button.
8. One letter is enough to look airports up. With the field empty again, the popular airports are back. While a list loads, the picker shows a spinner. The keyboard never hides the end of a list.
9. A list for older text never replaces the list for newer text.
10. Choosing an airport sets the field the picker was opened for and closes the picker. The airport already chosen for the other field is not offered.

### Offers

11. Search flights opens the offers screen for that search. Its title is "YYZ → YVR", with the date, the adults and the cabin under it.
12. While the search loads, the offers screen shows 4 skeleton cards.
13. Each offer shows the airline and flight number, departure and arrival in the local time of each airport (with "+1" when it lands the next day), the duration, nonstop or the stops and their airports, the seats left, the price and the **price change**.
14. Seats left show as "N seats left" up to 9 seats, highlighted at 5 or fewer, and "9+ seats" above. A sold-out offer shows "Sold out" in place of its price.
15. Prices show in the device's language, whole amounts without cents.
16. The offers are ordered Best, Cheapest or Fastest, Best first. Best: fewest stops, then lowest price, then earliest departure. Cheapest: lowest price, then earliest departure. Fastest: shortest duration, then earliest departure. A live change re-orders them.
17. While the search is open, each change the market sends updates its offer in place: price, seats left and status. A change older than the offer shown (a lower `version`) is ignored. A change made before the connection opened arrives when it does.
18. The offers screen shows "Live" while the connection is up and "Reconnecting…" while it is down. After the connection comes back, the search loads again, since changes sent while it was down are lost, also when the mock API restarted meanwhile. The price change still counts from the first load.
19. If the search fails, the offers screen shows "Couldn't load flights" and a Try again button. A search with no offers shows "No flights on this date".
20. The offers screen opens from a link too: `travelapp:///search/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=economy`. A link with a missing or malformed value shows "This search link isn't complete" and no request is sent.

### Language

21. The app speaks English or French: French when it is the device's first language, English otherwise. Choosing a language comes with the settings feature.

## Examples

YYZ → YVR on 2027-01-15, 1 adult, Economy, CAD, as the mock API serves it.

| Given                                 | When                                                  | Then                                                                                                       |
| ------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| —                                     | the traveller opens the picker                        | "Popular airports": YYZ, YVR, YUL, YYC, YEG, YOW, YWG, YHZ, YTZ, YLW                                       |
| From is YYZ                           | the traveller opens the picker for To                 | the same without YYZ                                                                                       |
| —                                     | the traveller types "tor"                             | YTZ Billy Bishop Toronto City, YYZ Toronto Pearson                                                         |
| —                                     | the traveller types "zzz"                             | "No airports found"                                                                                        |
| From is YYZ                           | the traveller opens the picker for To and types "tor" | YTZ only                                                                                                   |
| From YYZ, To YVR                      | the traveller taps swap                               | From YVR, To YYZ                                                                                           |
| From YYZ, To empty                    | —                                                     | Search flights is disabled                                                                                 |
| —                                     | the traveller searches                                | the offers order Best: WS 701 $342, AC 115 $389, PD 2391 $418, F8 641 $219                                 |
| —                                     | the traveller picks Cheapest                          | F8 641 $219, WS 701 $342, AC 115 $389, PD 2391 $418                                                        |
| —                                     | the traveller picks Fastest                           | PD 2391 5h 15m, AC 115 5h 25m, WS 701 5h 25m, F8 641 8h 10m                                                |
| —                                     | the offers load                                       | AC 115: 8:00 a.m. YYZ → 10:25 a.m. YVR, 5h 25m, Nonstop, "4 seats left" highlighted, $389, no price change |
| —                                     | the offers load                                       | F8 641: 6:00 a.m. → 11:10 a.m., 8h 10m, "1 stop · YYC", "6 seats left"                                     |
| —                                     | the offers load                                       | PD 2391 "9+ seats"                                                                                         |
| AC 115 loaded at 38900 CAD, version 0 | the market sends AC 115 at 37700 CAD, version 1       | $377, price change "↓ $12"                                                                                 |
| AC 115 shown at version 2, 40100 CAD  | a message with version 1 arrives                      | still $401, price change "↑ $12"                                                                           |
| AC 115 at 4 seats                     | the market sends seats left 0, sold-out               | "Sold out"                                                                                                 |
| the device's first language is French | the offers load                                       | AC 115: 8 h 00 → 10 h 25, 5 h 25, Direct, 4 places restantes, 389 $                                        |
| the mock API answers 503              | the traveller searches                                | "Couldn't load flights", Try again                                                                         |
| —                                     | a link without `date` opens                           | "This search link isn't complete", no request                                                              |

## Out of scope

- Choosing the currency or the language: the settings feature.
- Saving an offer and the offer's details and hold: their own features.
- Filters and recent searches.
- Round trips and more than one cabin or passenger type.

## Edge cases

- The device's date is ahead of the origin airport's: the mock API may refuse today as a past date. The offers screen shows "Couldn't load flights".
- A search the traveller leaves stops listening for its changes.
- Two searches in a row: the offers of the first never replace those of the second.

## Open questions

- None.
