// The mock API's saved flights (docs/specs/mock-api.md, rules 21–23), with the offers to save.

import type { Offer, SavedFlight } from '@travel-app/contract';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { answerSearches, torontoToVancouver } from '@/test/searches';
import { server, unavailable } from '@/test/server';

import { savedAt } from './saved-flights';

/** Answers a search and each offer of it opened on its own, held by nobody. */
function serveOffers(...offers: Offer[]) {
  answerSearches(() => HttpResponse.json({ ...torontoToVancouver, offers }));
  server.use(
    ...offers.map((offer) =>
      http.get(`${config.apiUrl}/api/offers/${offer.id}`, () => HttpResponse.json(offer)),
    ),
    http.get(`${config.apiUrl}/api/holds`, () => HttpResponse.json([])),
  );
}

/** What the API keeps: the saved flights, newest first, and those removed. */
function savedFlights(flights: SavedFlight[], offers: Offer[]) {
  let saved = flights;
  const removed = new Map<string, SavedFlight>();
  const add = (flight: SavedFlight) => {
    saved = [flight, ...saved].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  };
  return {
    list: () => saved,
    save(offerId: string) {
      const offer = offers.find((each) => each.id === offerId);
      if (offer) add(savedAt(offer, offer.price.amount, new Date().toISOString()));
    },
    remove(offerId: string) {
      const flight = saved.find((each) => each.offer.id === offerId);
      if (flight) removed.set(offerId, flight);
      saved = saved.filter((each) => each !== flight);
    },
    restore(offerId: string) {
      const flight = removed.get(offerId);
      if (flight) add(flight);
    },
  };
}

/** How the API answers: at once, or, as a test asks, with failures or only when let go. */
function createAnswers() {
  let down = false;
  let released = Promise.resolve();
  return {
    /** Answers with what `answer` returns, decided when the request arrives. */
    async give(answer: () => Response) {
      const given = down ? unavailable() : answer();
      await released;
      return given;
    },
    /** Makes a change once its request is through, unless the API was down when it was sent. */
    async make(change: () => void) {
      const refused = down;
      await released;
      if (refused) return unavailable();
      change();
      return new HttpResponse(null, { status: 204 });
    },
    /** Answers with failures, or works again. */
    setDown(isDown: boolean) {
      down = isDown;
    },
    /** Keeps answers back from now on. Returns the function that lets them all go. */
    holdBack() {
      const { promise, resolve } = Promise.withResolvers<void>();
      released = promise;
      return resolve;
    },
  };
}

type OfferPath = { offerId: string };

/** Serves `offers`, saves and removes them, starting with `flights` saved. */
export function fakeSavedApi({
  flights = [],
  offers,
}: {
  flights?: SavedFlight[];
  offers: Offer[];
}) {
  const saved = savedFlights(flights, offers);
  const { give, make, setDown, holdBack } = createAnswers();
  const changes: string[] = [];
  const change =
    (apply: (offerId: string) => void) =>
    ({ request, params }: { request: Request; params: OfferPath }) => {
      changes.push(`${request.method} ${new URL(request.url).pathname.replace('/api/saved/', '')}`);
      return make(() => {
        apply(params.offerId);
      });
    };
  const url = `${config.apiUrl}/api/saved`;
  serveOffers(...offers);
  server.use(
    http.get(url, () => give(() => HttpResponse.json(saved.list()))),
    http.put<OfferPath>(`${url}/:offerId`, change(saved.save)),
    http.delete<OfferPath>(`${url}/:offerId`, change(saved.remove)),
    http.post<OfferPath>(`${url}/:offerId/restore`, change(saved.restore)),
  );
  return {
    /** Each change asked for, such as "PUT YYZ-YVR.2027-01-15.AC115.1.economy", in order. */
    changes,
    setDown,
    holdBack,
  };
}
