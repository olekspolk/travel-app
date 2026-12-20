# 5. Native UI on iPhone with iOS 26

Status: accepted, 2026-12-20

## Context

The app is a demo of a modern iOS app. iOS 26 brings Liquid Glass: the system tab bar, navigation bars and controls draw it themselves. Supporting older iOS versions or Android would mean a second look for every screen, and nothing asks for them.

## Decision

- The app runs on iPhone with iOS 26 or later: `ios.deploymentTarget` is `"26"` in `app.json`, and `supportsTablet` is off. Android is not a target.
- The tab bar is the system's, through `NativeTabs` from `expo-router/native-tabs`. Each tab holds its own `Stack`, so the navigation bar is the system's too.
- A tab's first screen has its large title in the bar's own row (`TabTitle` in `src/shared/`). The system puts a large title under that row, which stays empty without buttons, and `react-native-screens` doesn't offer the system's way to raise it.
- Glass surfaces of our own use `GlassView` from `expo-glass-effect`. System controls (pickers, toggles, date pickers) come from `@expo/ui/swift-ui`. Each comes with the first feature that needs it.
- No fallbacks for older iOS versions: they would never run.

## Considered options

- JavaScript tabs (`expo-router/tabs`) with a blur: they work on any version, but only imitate the system bar and lag behind its behaviour.
- Supporting iOS 18 as well: more devices, but every glass surface needs a second design.

## Consequences

- The app needs a development build (`npx expo run:ios`); Expo Go doesn't decide the deployment target.
- Lists under the glass navigation bar set `contentInsetAdjustmentBehavior="automatic"` so content scrolls beneath it.
- Jest renders `NativeTabs` through `expo-router/testing-library`, so route tests cover tabs like any other route.
