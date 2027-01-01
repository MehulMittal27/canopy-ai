/* Where a place of the news lies on the map, which pins step aside for others, and on which side of a pin its name goes.
   The shapes are in public/maps. org.map names the file. */

export interface MapShapes {
  w: number;
  h: number;
  /** Mercator: the left edge, the upper edge and the scale */
  proj: { lon0: number; latTop: number; k: number };
  /** The countries around, and the lines between them */
  land: string;
  borders: string;
  /** The countries of the NGO in one shape, and one by one for the white line around each */
  ours: string;
  countries: Record<string, string>;
  provinces: string;
  lakes: string;
}

const RAD = Math.PI / 180;
const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));

/** The place in percent of the width and the height of the map */
export function spotOn(map: MapShapes, place: { lat: number; lon: number }) {
  const { lon0, latTop, k } = map.proj;
  return { x: (((place.lon - lon0) * RAD * k) / map.w) * 100, y: (((mercator(latTop) - mercator(place.lat)) * k) / map.h) * 100 };
}

export interface Pin { id: string; name: string; x: number; y: number; chosen: boolean }
/** The spot of a pin in percent, and its name beside it */
export interface PinPlace { x: number; y: number; side: "right" | "left"; hidden: boolean }
export interface Size { wide: number; high: number }

type Box = [left: number, right: number, top: number, bottom: number];
const meet = (a: Box, b: Box, gap = 0) => a[0] < b[1] + gap && a[1] > b[0] - gap && a[2] < b[3] + gap && a[3] > b[2] - gap;
const dot = (x: number, y: number, half = 13): Box => [x - half, x + half, y - half, y + half];

/** The side with more room for the name. Counted for the smallest map of the news page, 363 by 330 px, so that a name keeps its side at every width. */
function bestSide(pin: Pin, pins: Pin[], taken: Box[]) {
  const wide = 363, high = 330, at = (p: Pin) => [(p.x * wide) / 100, (p.y * high) / 100] as const;
  const [x, y] = at(pin), name = pin.name.length * 7.1;
  const right: Box = pin.chosen ? [x - 16, x + 31 + name, y - 12, y + 12] : [x + 14, x + 18 + name, y - 12, y + 12];
  const left: Box = pin.chosen ? [x - 31 - name, x + 16, y - 12, y + 12] : [x - 18 - name, x - 14, y - 12, y + 12];
  const cost = (box: Box) => (box[0] < 16 || box[1] > wide - 16 ? 5 : 0) + 3 * taken.filter((other) => meet(box, other)).length + pins.filter((other) => other !== pin && meet(box, dot(...at(other)))).length;
  const side: PinPlace["side"] = cost(left) < cost(right) ? "left" : "right", box = side === "left" ? left : right;
  return { side, box, cost: cost(box) };
}

/* Steps around a spot in px, the nearest first */
const STEPS = Array.from({ length: 30 }, (_, ring) => Array.from({ length: 24 }, (_, turn) => [2 * (ring + 1) * Math.cos((turn * Math.PI) / 12), 2 * (ring + 1) * Math.sin((turn * Math.PI) / 12)])).flat();

/** Two places can lie closer together than two pins are wide. The chosen pin stays where it is, and a pin that it or another one covers takes the nearest free spot. */
function stepAside(pins: Pin[], side: PinPlace["side"] | undefined, { wide, high }: Size): Pin[] {
  const spots = pins.map((pin) => ({ pin, x: (pin.x * wide) / 100, y: (pin.y * high) / 100 }));
  const cover = ({ pin, x, y }: (typeof spots)[number], gap: number): Box => {
    const name = pin.chosen ? 31 + pin.name.length * 8.5 : 0; // 8.5 px: the widest letters on average, so that the end of a name is clear too
    return pin.chosen ? [x - (side === "left" ? name : 16) - gap, x + (side === "left" ? 16 : name) + gap, y - 16 - gap, y + 16 + gap] : dot(x, y, 13 + gap);
  };
  for (const spot of spots) {
    const others = spots.filter((other) => other !== spot);
    if (spot.pin.chosen || !others.some((other) => meet(dot(spot.x, spot.y), cover(other, 0)))) continue;
    const free = STEPS.map(([dx, dy]) => [spot.x + dx, spot.y + dy]).find(([x, y]) => x > 16 && x < wide - 16 && y > 16 && y < high - 16 && !others.some((other) => meet(dot(x, y), cover(other, 2))));
    if (free) [spot.x, spot.y] = free;
  }
  return spots.map(({ pin, x, y }) => ({ ...pin, x: (x / wide) * 100, y: (y / high) * 100 }));
}

/** Whether the name of a pin would lie on the number of another one. 8 px: half the height of its letters */
function coversNumber(pin: Pin, side: PinPlace["side"], pins: Pin[], { wide, high }: Size) {
  const x = (pin.x * wide) / 100, y = (pin.y * high) / 100, name = 18 + pin.name.length * 7.1;
  const box: Box = side === "left" ? [x - name, x - 14, y - 8, y + 8] : [x + 14, x + name, y - 8, y + 8];
  return pins.some((other) => other !== pin && meet(box, dot((other.x * wide) / 100, (other.y * high) / 100)));
}

/** The chosen pin gets its name first, the others only where there is room. `size` is the map on the screen in px: the pins do not shrink with it. */
export function placePins(pins: Pin[], size?: Size): Record<string, PinPlace> {
  const chosen = pins.find((pin) => pin.chosen), first = chosen && bestSide(chosen, pins, []);
  const spots = size ? stepAside(pins, first?.side, size) : pins, taken = first ? [first.box] : [], places: Record<string, PinPlace> = {};
  for (const pin of spots) {
    const { side, box, cost } = pin.chosen && first ? first : bestSide(pin, spots, taken);
    const hidden = !pin.chosen && (cost > 2 || (size !== undefined && coversNumber(pin, side, spots, size)));
    if (!pin.chosen && !hidden) taken.push(box);
    places[pin.id] = { x: pin.x, y: pin.y, side, hidden };
  }
  return places;
}

const WIDEST = 8.5; // px for one letter of a name, see stepAside()
const EDGE = 4; // px between a name and the edge of the map
const GAP = 2; // px between pins, including room for rounding positions from percentages

/** `seen` is the middle part of `map` that is on the screen. The chosen pin comes first, and each of the others takes
    the nearest spot where its number and its name are clear of the edges and of the pins before it. A name is hidden only when there is no such spot. */
export function placeEveryName(pins: Pin[], map: Size, seen: Size): Record<string, PinPlace> {
  const left = (map.wide - seen.wide) / 2 + EDGE, right = map.wide - left, top = (map.high - seen.high) / 2 + EDGE, bottom = map.high - top;
  // A wide, short crop can leave a town farther offscreen than the search radius. Start at the nearest visible edge.
  const home = (pin: Pin) => {
    const half = pin.chosen ? 16 : 13;
    const x = Math.max(left + half, Math.min(right - half, (pin.x * map.wide) / 100));
    const y = Math.max(top + half, Math.min(bottom - half, (pin.y * map.high) / 100));
    return [x, y] as const;
  };
  const cover = ({ chosen, name }: Pin, x: number, y: number, side: PinPlace["side"]): Box => {
    const half = chosen ? 16 : 13, end = (chosen ? 31 : 18) + name.length * WIDEST;
    return [x - (side === "left" ? end : half), x + (side === "left" ? half : end), y - half, y + half];
  };
  const taken: Box[] = [], places: Record<string, PinPlace> = {}, order = pins.toSorted((a, b) => Number(b.chosen) - Number(a.chosen));
  order.forEach((pin, at) => {
    const [homeX, homeY] = home(pin), waiting = order.slice(at + 1).map((other) => dot(...home(other)));
    const free = [[0, 0], ...STEPS].flatMap(([dx, dy]) => (["right", "left"] as const).map((side) => ({ x: homeX + dx, y: homeY + dy, side, box: cover(pin, homeX + dx, homeY + dy, side) })))
      .filter(({ box }) => box[0] >= left && box[1] <= right && box[2] >= top && box[3] <= bottom && !taken.some((other) => meet(box, other, GAP)));
    const best = free.find(({ box }) => !waiting.some((other) => meet(box, other, GAP))) ?? free[0];
    const { x, y, side } = best ?? { x: homeX, y: homeY, side: "right" };
    taken.push(best ? best.box : dot(x, y));
    places[pin.id] = { x: (x / map.wide) * 100, y: (y / map.high) * 100, side, hidden: !best };
  });
  return places;
}

/** Loads the shapes. `name` is org.map, and null means that nobody has drawn these countries yet. */
export async function loadMap(name: string | null): Promise<MapShapes | null> {
  if (!name) return null;
  const answer = await fetch(`/maps/${name}.json`);
  if (!answer.ok) throw new Error(`There is no map with the name ${name}.`);
  return answer.json();
}
