# Settings

## Problem

The traveller may want the app in the other language, dark at noon or with prices in US dollars, and a phone that tells them when it matters: a hold about to end, or a saved flight that got cheaper. Until now the device decided the first two, every price was in CAD, and nothing reached a traveller who wasn't looking.

## Behaviour

Terms are those of `GLOSSARY.md`. The data comes from the mock API (`docs/specs/mock-api.md`), which needs no changes.

### The screen

1. The Settings tab lists, in the system's own form: Appearance (System, Light, Dark), Language (English, Français), Currency (CAD ($), USD (US$)), a Haptic feedback switch, and under Notifications two switches, "Price drops on saved flights" and "Hold ends in 5 min".
2. At first the appearance is System, the currency CAD and every switch is on. The language is the device's first language if that is French, and English otherwise, until the traveller picks one.
3. A choice applies at once, on every screen of every tab, and stays after the app is restarted. Nothing is sent to the API.
4. The app starts with the choices already applied: no screen first shows another language or currency.

### Appearance and language

5. Light and Dark override the system's appearance for the whole app, the system's bars and controls too. System follows it again, also when it changes while the app is open.
6. The language changes every text, price, date and time of the app, the tab labels and the date picker too.

### Currency

7. Searches, offers and saved flights are priced in the chosen currency. After a change, the screens already open load their prices again, with their skeletons, and stay live in the new currency.
8. A price change is always told between two prices in one currency. On a search or an offer it starts anew from the first price loaded in the new currency; on a saved flight it is told from the saved price in that currency.
9. A hold keeps the price and the currency it was made with, on the offer, in the review and in its reminder. A fare is held at the price shown, in the currency shown.

### Haptic feedback

10. With the switch on, the phone gives a light tap when the traveller swaps the airports or picks another fare, a success tap when a hold is made, and an error tap when it isn't. With the switch off it gives none of these. The system's own controls keep theirs.

### Notifications

11. The phone itself sends the notifications; there is no push server. iOS asks for permission once: after the traveller's first hold, or after the first flight they save, whichever comes first, and only if the switch it is for is on. The app never asks at its start.
12. When a hold is made, a reminder is set for 5 minutes before it ends, also if the traveller has left the screen meanwhile: "Hold ends in 5 min", "$455 for AC 115 Toronto → Vancouver is held until 2:32 p.m." It comes with the app closed too. Releasing the hold takes it back.
13. While the app is open, a saved flight whose price falls below its saved price brings "Price dropped", "Toronto → Vancouver on Fri, Jan 15 is now $389, $12 less than when you saved it." It comes once per fall: again only after the price was back at its saved price or above. A newer one about the same flight replaces the older.
14. No price notification comes while the Saved tab is shown, for a sold-out flight, or for a flight that was already cheaper when the list was first loaded.
15. Tapping the reminder opens the review of the hold; tapping "Price dropped" opens the flight in the Saved tab. Both also when the app was closed.
16. Switching "Hold ends in 5 min" off takes back the reminders already set; switching it on counts for holds made from then on. The app follows saved prices outside the Saved tab only while its switch is on and iOS allows notifications.
17. When iOS doesn't allow notifications, the section says "Notifications are off for this app in iOS Settings" with a button that opens them there. Coming back with them allowed, the message is gone.

### Accessibility and language

18. Every text is in English and French, notifications too: in the app's language when they are set. VoiceOver reads each setting with its value.

## Examples

AC 115 YYZ → YVR on 2027-01-15, 1 adult, Economy: Basic 38900 CAD or 28397 USD, Standard 45500 CAD or 33215 USD.

| Given                                             | When                               | Then                                                             |
| ------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| a device in English, nothing chosen               | Settings opens                     | System, English, CAD ($), three switches on                      |
| a device in French, nothing chosen                | the app starts                     | "Recherche", Settings titled "Réglages", Français                |
| a device in English                               | the traveller picks Français       | the title "Réglages", the tabs Recherche, Enregistrés, Réglages  |
| Français picked                                   | the app restarts                   | French from the first screen on                                  |
| the system is light                               | the traveller picks Dark           | the whole app is dark; System makes it light again               |
| AC 115 found at $389                              | the traveller picks USD            | the search asks for USD, AC 115 shows US$283.97, no price change |
| the same, in French                               | —                                  | 283,97 $ US                                                      |
| AC 115 saved at 40100 CAD, now 38900 CAD          | the traveller picks USD            | US$283.97, "↓ US$8.76 since saved" (saved at 29273 USD)          |
| AC 115 Standard held at 45500 CAD                 | the traveller picks USD            | the bar still shows $455 held                                    |
| haptics on                                        | the traveller picks Flex           | one light tap                                                    |
| haptics on, the price moved                       | the traveller holds Standard       | an error tap                                                     |
| a hold made at 2:12 p.m., ending at 2:32 p.m.     | —                                  | a reminder at 2:27 p.m.                                          |
| the same hold                                     | the traveller releases it          | no reminder                                                      |
| AC 115 saved at 40100, now 41200, Search is shown | the market sends 38900, then 38500 | one notification: now $389, $12 less                             |
| the same                                          | the market sends 40100, then 39000 | a second one, in place of the first: now $390, $11 less          |
| the stored currency is `EUR`                      | the app starts                     | CAD; every other choice stays                                    |

## Out of scope

- Price notifications while the app is in the background: iOS suspends it, and only a push server could tell the phone in time.
- Saving the choices to an account, or sharing them between devices.
- Notifications about anything else, their sound and their schedule.
- More languages, currencies or themes.

## Edge cases

- A stored value the app doesn't know counts as not chosen, that one alone.
- The language of a device changes while nothing is chosen: iOS restarts the app, which starts in the new one.
- The currency changes while a hold is being made: the hold is made in the currency it was asked for in.
- A request to hold failed, then the currency changed: holding again is a new request with a new key.
- The currency changes while a flight is being saved or removed: the change goes on, and the list in the new currency loads again once the API has answered.
- The mock API restarted and forgot the hold: its reminder still comes, and opens "This hold isn't available".
- A saved list loaded again after a reconnect counts as a change: a price that fell below the saved one meanwhile brings one notification.
- Permission is refused: everything else works, and the app doesn't ask again.

## Open questions

- None.
