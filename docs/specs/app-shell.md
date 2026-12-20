# App shell

## Problem

Every feature of the app lives in one of three places: searching for flights, the flights the traveller saved, and settings. The app needs that frame before any feature: the native iOS 26 tab bar with its Liquid Glass look, and one stack per tab so each place keeps where the traveller left it.

## Behaviour

Terms are those of `GLOSSARY.md`.

1. The app runs on iPhone with iOS 26 or later.
2. The app follows the system's light or dark appearance. A choice of its own comes with the settings feature.
3. The tab bar is the system's: Search, Saved and Settings, in that order, each with an SF Symbol.
4. The app opens on Search.
5. Each tab keeps its own stack. Switching to another tab and back shows the screen the traveller left.
6. Each tab's first screen has a large title: "Search", "Saved", "Settings", at the very top, with no empty row above it. It stays there while the screen scrolls under it. Until its feature lands, it shows only that title. The tab's label reads the same, both in the app's language.
7. Deep links open the matching tab: `travelapp:///saved` opens Saved. A link to a path the app doesn't have shows "This page doesn't exist" and a Go to Search button.
8. If a screen breaks, it shows "Something went wrong" and a Try again button that opens it afresh. The tabs stay, so the traveller can go elsewhere.
9. Both messages are in the app's language.

## Examples

| Given                  | When                                  | Then                                                          |
| ---------------------- | ------------------------------------- | ------------------------------------------------------------- |
| —                      | the app starts                        | Search is selected, its screen titled "Search"                |
| —                      | the traveller taps Saved              | the screen titled "Saved"                                     |
| —                      | the app opens `travelapp:///settings` | Settings is selected, its screen titled "Settings"            |
| —                      | the app opens `travelapp:///nowhere`  | "This page doesn't exist", Go to Search                       |
| —                      | the tab bar is shown                  | Search `magnifyingglass`, Saved `heart`, Settings `gearshape` |
| system appearance dark | the app starts                        | dark tab bar and screens                                      |

## Out of scope

- Android and iPad: the app targets iPhone only.
- Choosing the language or the theme, and every other setting: the settings feature.
- Screens' content: each feature brings its own.

## Edge cases

- The app breaks before its translations are there: Expo Router's own error screen shows, in English.

## Open questions

- None.
