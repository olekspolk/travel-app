// The offers of a search in the currency the traveller picks (docs/specs/settings.md, rules 7–8).

import { channelOf } from '@travel-app/contract';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';

import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115At, ac115InUsd } from '@/test/offers';
import { answerSearches, torontoToVancouver, torontoToVancouverLink } from '@/test/searches';
import { pickUsDollars } from '@/test/settings';

import { card } from './test/offer-cards';

const usdSearchId = 'YYZ-YVR.2027-01-15.1.economy.USD';
const inUsd = { searchId: usdSearchId, offers: [ac115InUsd] };

test('asks for the prices again in the new currency, and shows no change between the two', async () => {
  const socketServer = fakeSocketServer();
  answerSearches();
  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });
  await screen.findByText('AC 115');
  await waitFor(() => expect(socketServer.openConnections()).toBe(1));
  await act(() =>
    socketServer.send(channelOf.search(torontoToVancouver.searchId), ac115At(40100, 1)),
  );
  await screen.findByText('$401');
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  const searchesSent = answerSearches(async () => {
    await answered;
    return HttpResponse.json(inUsd);
  });

  await pickUsDollars();
  await act(() => router.back());

  expect(screen.getByLabelText('Loading flights')).toBeOnTheScreen();
  answer();
  expect(await screen.findByText('US$283.97')).toBeOnTheScreen();
  expect(card('AC 115').queryByText(/[↑↓]/)).not.toBeOnTheScreen();
  expect(searchesSent).toMatchObject([{ from: 'YYZ', currency: 'USD' }]);
  await waitFor(() =>
    expect(socketServer.received).toContainEqual({
      type: 'subscribe',
      channel: channelOf.search(usdSearchId),
    }),
  );
});
