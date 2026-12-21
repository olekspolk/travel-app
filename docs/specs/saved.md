# Saved flights

## Problem

The traveller found an offer but isn't ready to hold it. They want to keep it, see how its price moves from then on, and come back to it without searching again.

## Behaviour

Terms are those of `GLOSSARY.md`. The data comes from the mock API (`docs/specs/mock-api.md`), priced in the currency picked in the settings (`docs/specs/settings.md`).

### Saving

1. Each offer's card in a search has a heart, and the offer's screen has one in its navigation bar. It is filled when the offer is saved. A sold-out offer can be saved too.
2. Tapping an empty heart saves the offer, tapping a filled one removes it. The heart changes at once, before the mock API answers, on every screen that shows the offer and in the Saved tab.
3. If the request fails, the heart and the Saved tab go back to what they were, and an alert says "Couldn't save the flight" or "Couldn't remove the flight".
4. While a request for an offer is on its way, its heart ignores taps, so two requests can't overtake each other.
5. Until the saved flights have loaded, hearts are empty and ignore taps. If they can't load, a tap loads them again instead of guessing.

### The Saved tab

6. The tab lists the saved flights, the one saved last first. Each shows the route by city, the date, the adults and the cabin, the flight number and departure time at the airport, and the offer's price now.
7. Under the price it says how far it moved since it was saved: "↓ $12 since saved" in green, "↑ $18 since saved" in red, or "Same as saved". A sold-out offer shows "Sold out" in place of both.
8. While the list loads, the tab shows skeletons. If it can't load, it shows "Couldn't load your saved flights" and a Try again button. With nothing saved it shows "No saved flights yet" and "Tap the heart on a flight to follow its price".
9. While the tab or a heart is shown, each change the market sends updates the saved flight in place. A lower `version` than the one shown is ignored. After the connection comes back, the list loads again.

### Removing

10. Swiping a saved flight to the left reveals Remove; a full swipe removes it. It leaves the list at once. Rule 3 applies if the request fails.
11. A bar then says "Removed Toronto → Vancouver" with Undo, until 5 seconds after the mock API answers. Undo waits for that answer, as a heart does (rule 4), then puts the flight back in its place at once, with the price and the time it was first saved with. Removing another flight shows the bar for that one.
12. If Undo fails, an alert says "Couldn't put the flight back" and it stays removed.

### Opening a saved flight

13. Tapping a saved flight opens its offer screen in the Saved tab, and Continue opens the review there too. Back leads to the list. A release or "See current price" returns to the offer in the same tab.
14. These screens also open from links: `travelapp:///saved/offers/<offerId>` and `travelapp:///saved/holds/<holdId>`. The links into Search keep working.

### Accessibility and language

15. Every text is in English and French, the tab bar's labels too: "Recherche", "Enregistrés", "Réglages".
16. VoiceOver reads a saved flight as one element with its change ("down $12 since saved") and offers Remove as its action. A heart is a button of its own: "Save AC 115" or "Remove AC 115 from saved".

### Changes to the mock API

17. The channel `saved:<currency>` sends the whole offer, in that currency, each time a saved one changes. Subscribing sends the saved offers that have changed since the server started at once, as a search's channel does.
18. `POST /api/saved/:offerId/restore` saves again a flight that was removed, with its first saved price and time, and answers 204, also when it is already saved. A flight that was never saved is a 404.

## Examples

AC 115 YYZ → YVR on 2027-01-15, 1 adult, Economy, CAD: Basic 38900.

| Given                                                 | When                                 | Then                                                                                                    |
| ----------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| AC 115 saved at 40100, now 38900                      | the Saved tab opens                  | Toronto → Vancouver, "Fri, Jan 15 · 1 adult · Economy", "AC 115 · 8:00 a.m.", $389, "↓ $12 since saved" |
| AC 115 saved at 38900                                 | the market sends 40700               | $407, "↑ $18 since saved"                                                                               |
| AC 115 saved at 38900                                 | the market sends 38900 again         | "Same as saved"                                                                                         |
| AC 115 isn't saved                                    | the traveller taps its heart         | the heart is filled before the answer; one `PUT /api/saved/YYZ-YVR.2027-01-15.AC115.1.economy`          |
| the mock API answers 503                              | the traveller taps the heart         | the heart is filled, then empty again, "Couldn't save the flight"                                       |
| the traveller taps the heart twice before the answer  | —                                    | one request, the heart is filled                                                                        |
| WS 701 saved, then AC 115                             | the Saved tab opens                  | AC 115, WS 701                                                                                          |
| the same list                                         | the traveller removes AC 115, undoes | "Removed Toronto → Vancouver", then AC 115, WS 701 with the first saved price                           |
| AC 115 is saved and sold out                          | the Saved tab opens                  | "Sold out", no price                                                                                    |
| the device's first language is French, 40100 to 38900 | the Saved tab opens                  | title and tab "Enregistrés", 389 $, "↓ 12 $ depuis l’enregistrement"                                    |

## Out of scope

- Notifications when a saved flight's price drops, and haptics: see `docs/specs/settings.md`.
- Saving a fare: a saved flight follows the offer's price, which is its Basic fare's.
- Sorting, filtering or grouping saved flights.
- Accounts: the mock API has one demo traveller.

## Edge cases

- The iPhone's text is large: a saved flight's price stands under its trip, so both can be read whole.
- The price moved between the card and the save: the saved price is the mock API's, so the list loads again after a save.
- An answer to a request sent before a heart was tapped never undoes the tap.
- The same flight saved for other adults or another cabin is another saved flight.
- A saved flight's date passes: the mock API no longer lists it.
- The mock API restarted and forgot the saved flights: after the connection comes back, the list and the hearts are empty.
- A second removal fails while the first one's Undo is shown: the bar goes, and the first flight stays removed.
- The traveller leaves the Saved tab while the Undo bar is shown: the flight stays removed.

## Open questions

- None.
