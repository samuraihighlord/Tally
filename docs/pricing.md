# Where the prices come from

The catalogue is priced to the US retail market, December 2026. Each of the 133
items has a figure taken from a real listing or from the going rate for a
comparable product, and `prices-us.json` records that source per item, so the
pricing can be checked rather than taken on trust.

The earlier catalogue was converted from naira at a flat divisor. It was
internally consistent but matched no real market, and is kept at
`catalog.ngn-derived.bak.json`.

The catalogue total falls from $11,925 to $4,949. Furniture and appliances moved
most: a queen bed frame from $155 to $69, a 4-piece pot set from $140 to $34, a
0.7 cu ft microwave from $210 to $64.

## Items that need something else bought with them

Some items in the catalogue cannot be used on their own: a pan sold without its
lid, a lamp without a bulb, a printer whose cartridges cost half as much as the
printer. These are ordinary retail shapes, and the catalogue keeps them because
surfacing them is what `trueCost` is for. Each says so plainly in its own `flag`
field, so the shop never hides it from the shopper.

Re-checked against the new prices, these still hold for the bed frame, lamp,
hob, knife block, pot set, pillow pack, designer lamp, detergent, plates,
t-shirts, paper, towels, razor, bicycle, iron, filter kettle, notebooks and
inverter.

The printer holds in both directions. Cheap printer plus a cartridge is $134,
against $197 for the tank printer and a bottle. Over 4,000 pages it is $989
against $197. That rests on Consumer Reports' published annual ink-cost estimate
for this class of printer.

## Known break

The 8-inch pan at $12 plus a separate $9 lid is $21, under the $24 10-inch
lidded pan — so the cheaper-looking route is in fact cheaper and the comparison
teaches nothing. A lidded 10-inch pan sells for about $19, which would be both
the more accurate price and a working comparison. Not yet applied.

## Still to do

The four demo budgets have not been retuned. A $1,000 bare flat was a hard
squeeze at the old prices and may now buy everything outright, which would
remove the trade-offs the planner exists to demonstrate.
