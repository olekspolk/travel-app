# Travel app

The app finds one-way flights for a date, keeps their prices live and lets the traveller hold a fare before booking.

## Language

### Searching

**Traveller**:
The person using the app, who searches for, saves and holds flights.
_Avoid_: User, customer, passenger (for the person using the app)

**Airport**:
A place a flight departs from or arrives at, named by its three-letter IATA code and set in its own time zone.
_Avoid_: Station, city

**Search**:
A request for one-way flights between two **Airports** on one date, for a number of adults in one cabin, priced in one currency.
_Avoid_: Query, lookup

**Offer**:
One flight itinerary found by a **Search**, with its **Fares**, seats left and price. Its price is the price of its Basic **Fare**.
_Avoid_: Result, flight, ticket

**Segment**:
One takeoff-to-landing part of an **Offer**. An **Offer** with one stop has two.
_Avoid_: Leg

**Fare**:
One way to buy an **Offer**: Basic, Standard or Flex, each with its own price and conditions.
_Avoid_: Tariff, ticket type, fare class

**Price**:
An amount of money in minor units of a currency: CAD 389.00 is 38900 CAD.
_Avoid_: Cost, amount (alone)

**Price change**:
How far a **Price** has moved since the **Traveller**'s search or offer screen first loaded it, or since they saved the **Offer**: "↓ $12" or "↑ $9".
_Avoid_: Delta, price diff

**Order**:
How a **Search**'s **Offers** are listed: Best (fewest stops, then lowest **Price**, then earliest departure), Cheapest or Fastest.
_Avoid_: Sort, ranking

### Keeping a fare

**Hold**:
A **Fare**'s **Price** fixed for the **Traveller** for 20 minutes, with its seats set aside. It is active, expired or released.
_Avoid_: Reservation, booking, lock

**Saved flight**:
An **Offer** the **Traveller** follows, with the **Price** it had when saved.
_Avoid_: Favourite, bookmark, watchlist item

### The mock API

**Market**:
The mock API's simulation of airlines changing **Prices** and selling seats on the **Offers** someone has searched for or saved.
_Avoid_: Simulator, pricing engine
