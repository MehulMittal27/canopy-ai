/* Where a place of the news lies on the map, and on which side of its pin the name goes.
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
export interface NamePlace { side: "right" | "left"; hidden: boolean }

type Box = [left: number, right: number, top: number, bottom: number];
const meet = (a: Box, b: Box) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];

/** The chosen pin gets its name first, the others only where there is room. Counted for the smallest map, 363 by 330 px. */
export function nameSides(pins: Pin[]): Record<string, NamePlace> {
  const wide = 363, high = 330, taken: Box[] = [], sides: Record<string, NamePlace> = {};
  const at = (p: Pin): [number, number] => [(p.x * wide) / 100, (p.y * high) / 100];
  const dot = (p: Pin): Box => { const [x, y] = at(p); return [x - 13, x + 13, y - 13, y + 13]; };
  for (const pin of [...pins].sort((a, b) => Number(b.chosen) - Number(a.chosen))) {
    const [x, y] = at(pin), name = pin.name.length * 7.1;
    const right: Box = pin.chosen ? [x - 16, x + 31 + name, y - 12, y + 12] : [x + 14, x + 18 + name, y - 12, y + 12];
    const left: Box = pin.chosen ? [x - 31 - name, x + 16, y - 12, y + 12] : [x - 18 - name, x - 14, y - 12, y + 12];
    const cost = (box: Box) => (box[0] < 16 || box[1] > wide - 16 ? 5 : 0) + 3 * taken.filter((other) => meet(box, other)).length + pins.filter((other) => other !== pin && meet(box, dot(other))).length;
    const side = cost(left) < cost(right) ? "left" : "right", box = side === "left" ? left : right;
    const hidden = !pin.chosen && cost(box) > 2;
    if (!hidden) taken.push(box);
    sides[pin.id] = { side, hidden };
  }
  return sides;
}

/** Loads the shapes. `name` is org.map, and null means that nobody has drawn these countries yet. */
export async function loadMap(name: string | null): Promise<MapShapes | null> {
  if (!name) return null;
  const answer = await fetch(`/maps/${name}.json`);
  if (!answer.ok) throw new Error(`There is no map with the name ${name}.`);
  return answer.json();
}
