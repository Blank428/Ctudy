# Ctudy

React PWA study timer with an isometric floating-island city reward system, using Kenney's Sketch Town sprite packs (CC0).

## Run locally

```
npm install
npm run dev
```

## First time setup

Database version bumped from v2 to v2 already, but if you have an older save from before the sprite rewrite, clear it: DevTools → Application → Storage → Clear site data, then reload.

## Project structure

```
src/
  city.js     PixiJS sprite loader, sparse-tile world renderer, camera
  App.jsx     everything else: Zustand store, IDB, all pages, styles
public/
  sprites/    584 Kenney Sketch Town PNGs (146 items x 4 rotations)
```

## Testing without grinding: dev cheat

Settings page has a "Dev / Testing" panel at the top with +10,000 pts and +100,000 pts buttons. Remove that panel in App.jsx before shipping to production, or leave it as a permanent easter egg if you want.

## City system

- Start: blank 3x3 grass island at origin.
- Terrain expansion is adjacency-locked: new tiles must share an edge with an existing tile.
- Buildings/structures go on top of buildable terrain (not water).
- Stacks can be tower base -> castle tower -> tower top -> roof on one cell.
- Tap any placed tile: a sheet shows every layer top-down with Pick Up / Sell (60% refund) buttons on the top layer.
- Continuous placement: placing an item stays active as long as you have more in inventory. Tap "Done" to exit.

## Catalog (146 items across 4 tabs)

- **Land** (46): grass variants including corners/slopes, paths in all shapes, rivers with bends/forks/bridges, dirt, furrows with crops, rocks, water, waterfalls, cliffs
- **Buildings** (52): cottages and plaster cottages in 10+ variants, castle walls/gates/slopes, standalone towers in 5 colors, trees, wells, arches, guard towers, fences, balconies, bridges
- **Towers** (8): 4 tower bases + 4 tower tops. Stack on same cell to build 3-piece towers.
- **Roofs** (40): gable, pointed, round, domed, slant, and chapel spires in brown/pale/green/purple, plus corner variants

## Points

- 10/min focus, +15% full pomodoro, +10%/day streak (cap +50%), +100 for daily goal

## Two-phase sprite loader

The initial `grass_block` sprite loads before the canvas shows up (fast, ~1s). The remaining 580 PNGs stream in the background while you interact with the starter island. This avoids a multi-second "loading tiles..." wall on first open.

## Known rough edges

- **Stacking geometry**: per-item vertical offsets (`SPRITE_RISES` in city.js) are estimated from sprite dimensions, not visually tuned. If a tree floats above a building you stacked it on, or a tower top clips into its base, find the item id in that table and bump the px value.
- **Empty sprite previews**: some tower base/roof PNGs have the visual content toward the top of their 256x352 frame, making the shop card preview look empty. The sprite renders fine in-world; only the preview crop is tight. Fix would be to add per-sprite y-offsets to MiniBuildingPreview.
- **Adjacency strictness**: 4-neighbor only. If placing feels too restrictive once you have a big island, switch the check in `validatePlacement` to an 8-neighbor (diagonals allowed) or a radius search.

## Assets

Kenney Sketch Town + Sketch Town Expansion, CC0. Attribution not required but nice to give.
