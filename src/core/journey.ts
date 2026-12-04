// The whole journey (M7, the ending): pure, unit-tested. Totals over every level, read from the level data, for the
// "Mačka je doma!" summary: all the feather points there are, and all the golden fish hidden.

export interface TiledObject { type?: string; properties?: { name: string; value: unknown }[] }
export interface TiledMap { layers: { objects?: TiledObject[] }[] }
export interface Route { things: { type: string; value?: number }[] }

const objectsOf = (map: TiledMap) => map.layers.flatMap(l => l.objects ?? []);

/** Feather points of a Tiled map (each feather's `value`, 1 when it has none). */
export function mapFeatherPoints (map: TiledMap, valueProperty: string): number
{
    return objectsOf(map).filter(o => o.type === 'feather')
        .reduce((sum, o) => sum + Number(o.properties?.find(p => p.name === valueProperty)?.value ?? 1), 0);
}

/** Golden fish hidden in a Tiled map. */
export function mapTreasures (map: TiledMap): number
{
    return objectsOf(map).filter(o => o.type === 'treasure').length;
}

/** Feather points of a boat-ride route. */
export function routeFeatherPoints (route: Route): number
{
    return route.things.filter(t => t.type === 'feather').reduce((sum, t) => sum + (t.value ?? 1), 0);
}

/** Totals of the whole game: every map and route given. */
export function journeyTotals (maps: TiledMap[], routes: Route[], valueProperty: string): { points: number; treasures: number }
{
    return {
        points: maps.reduce((s, m) => s + mapFeatherPoints(m, valueProperty), 0) + routes.reduce((s, r) => s + routeFeatherPoints(r), 0),
        treasures: maps.reduce((s, m) => s + mapTreasures(m), 0)
    };
}
