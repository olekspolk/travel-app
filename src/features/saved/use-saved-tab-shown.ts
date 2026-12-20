import { useSegments } from 'expo-router';

/** Whether the Saved tab is the one shown, also under a flight opened from it. */
export const useSavedTabShown = () => useSegments()[0] === 'saved';
