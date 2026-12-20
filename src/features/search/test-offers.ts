// The cards of a search's offers on the screen.

import { screen, within } from 'expo-router/testing-library';

/** The card of the offer with `flightNumber`, to look inside. */
export const card = (flightNumber: string) =>
  within(screen.getByLabelText(new RegExp(`^${flightNumber},`)));

/** The flight numbers of the cards, top to bottom. */
export const flightNumbersShown = () =>
  screen
    .getAllByText(/^(F8 641|PD 2391|AC 115|WS 701)$/)
    .map((text) => String(text.props.children));
