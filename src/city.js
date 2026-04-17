// city.js
// PixiJS-based isometric sprite renderer for Ctudy.
// Uses Kenney's "Sketch Town" tileset (CC0).
//
// Core concepts:
//  * Terrain tiles (grass, dirt, water, etc.) form the base of the world.
//    Players own a sparse map of (gridX, gridY) -> terrain type. There is no
//    global floor; only owned tiles exist visually.
//  * Structures (buildings, trees, well, castle pieces, etc.) sit on top of
//    an owned terrain tile. Optionally a roof cap stacks on top of a structure.
//  * Each sprite is 256x352 with the isometric tile diamond occupying the
//    bottom 256x128. The anchor for all sprites is bottom-center of the PNG,
//    so stacking is purely a y-sort plus optional vertical offset.

import * as PIXI from 'pixi.js';

// ---------------------------------------------------------------------------
// Isometric geometry
// ---------------------------------------------------------------------------
// Kenney sprites are 256x352 PNGs with transparent padding. The *actual* iso
// diamond footprint inside each PNG is ~232x116 (2:1 ratio), centered with
// ~12px padding on each side for shadows. For tiles to share edges flush
// (matching the look of Kenney's reference sample), the grid step must use
// the inner diamond dimensions, not the PNG dimensions.
//
// TILE_W / TILE_H here are the grid step (full diamond width / height).
export const TILE_W = 232;
export const TILE_H = 116;

// The PNG itself is this big. Sprites are drawn at PNG dimensions; only the
// grid spacing uses the inner diamond size.
const SPRITE_W = 256;
const SPRITE_H = 352;

// The diamond's vertical center inside a Kenney sprite PNG is at y=286, but
// anchor (0.5, 1) aligns to y=352 (the PNG's bottom edge, which is also the
// diamond's bottom tip). That leaves a 66 px gap between where the sprite
// visually centers and where anchor=1 puts it. TILE_H/2 = 58 accounts for
// most of this (diamond bottom tip to diamond center = 58), so the remaining
// mismatch between visual diamond center and gridToScreen's output is 8 px.
//
// To keep click-to-grid math clean, gridToScreen returns the diamond's true
// visual center on screen. Sprite placement compensates for the anchor.
const DIAMOND_CENTER_TO_PNG_BOTTOM = TILE_H / 2; // 58

export function gridToScreen(gx, gy) {
  return {
    x: (gx - gy) * (TILE_W / 2),
    y: (gx + gy) * (TILE_H / 2),
  };
}

// Invert gridToScreen. Returns integer grid coords for a screen point.
// Picks the tile whose diamond center's Manhattan distance (in grid units) is
// smallest, which is the standard iso hit-test.
export function screenToGrid(sx, sy) {
  // Convert from screen to diamond-center space (gridToScreen is identity here).
  // Solve: sx = (gx-gy) * TILE_W/2, sy = (gx+gy) * TILE_H/2
  //        => gx = sy/TILE_H + sx/TILE_W, gy = sy/TILE_H - sx/TILE_W
  // Then round both to nearest integer (not floor — that biases toward -inf
  // and is the source of the half-tile click offset you may have seen).
  const gxf = sy / TILE_H + sx / TILE_W;
  const gyf = sy / TILE_H - sx / TILE_W;
  return { gx: Math.round(gxf), gy: Math.round(gyf) };
}

// ---------------------------------------------------------------------------
// Sprite catalog — every purchasable item in the shop
// ---------------------------------------------------------------------------
// Organized by `kind`:
//   'terrain'    - ground tiles. Sit at the base of a cell.
//   'structure'  - buildings/trees/towers. One per terrain tile.
//   'roof'       - decorative caps stacked on a structure.
//   'decor'      - small structures like fences, rocks, arches that ALSO occupy
//                  the structure slot but are visually short/small. Practically
//                  the same as 'structure' for placement rules; the separate
//                  kind is only for shop organization.
//
// All 146 unique sprite types from Kenney Sketch Town + Expansion are included.

export const CATALOG = [
  // ============ TERRAIN ============
  // Grass variants
  { id: 'grass_block',   name: 'Grass Block',   kind: 'terrain', sprite: 'grass_block',   tier: 1, cost: 40, desc: 'A fresh block of grassy land.' },
  { id: 'grass_center',  name: 'Grass Plain',   kind: 'terrain', sprite: 'grass_center',  tier: 1, cost: 50, desc: 'Flat grass pasture.' },
  { id: 'grass_corner',  name: 'Grass Corner',  kind: 'terrain', sprite: 'grass_corner',  tier: 1, cost: 50, desc: 'Curved grass edge.' },
  { id: 'grass_slope',         name: 'Grass Slope',          kind: 'terrain', sprite: 'grass_slope',         tier: 1, cost: 70, desc: 'A grassy hillside.' },
  { id: 'grass_slopeConcave',  name: 'Inner Slope',          kind: 'terrain', sprite: 'grass_slopeConcave',  tier: 1, cost: 70, desc: 'An inner-curving slope.' },
  { id: 'grass_slopeConvex',   name: 'Outer Slope',          kind: 'terrain', sprite: 'grass_slopeConvex',   tier: 1, cost: 70, desc: 'An outer-curving slope.' },

  // Grass with paths (walkways baked in)
  { id: 'grass_path',          name: 'Path',            kind: 'terrain', sprite: 'grass_path',          tier: 1, cost: 80, desc: 'A straight footpath.' },
  { id: 'grass_pathBend',      name: 'Path Bend',       kind: 'terrain', sprite: 'grass_pathBend',      tier: 1, cost: 80, desc: 'A bending footpath.' },
  { id: 'grass_pathCorner',    name: 'Path Corner',     kind: 'terrain', sprite: 'grass_pathCorner',    tier: 1, cost: 80, desc: 'A path corner.' },
  { id: 'grass_pathCrossing',  name: 'Path Crossroads', kind: 'terrain', sprite: 'grass_pathCrossing',  tier: 1, cost: 100, desc: 'Four paths meet.' },
  { id: 'grass_pathEnd',       name: 'Path End',        kind: 'terrain', sprite: 'grass_pathEnd',       tier: 1, cost: 70, desc: 'The end of a path.' },
  { id: 'grass_pathEndSquare', name: 'Square Path End', kind: 'terrain', sprite: 'grass_pathEndSquare', tier: 1, cost: 70, desc: 'Blunt end to a footpath.' },
  { id: 'grass_pathSlope',     name: 'Path Slope',      kind: 'terrain', sprite: 'grass_pathSlope',     tier: 1, cost: 100, desc: 'A sloped walkway.' },
  { id: 'grass_pathSplit',     name: 'Path T-Split',    kind: 'terrain', sprite: 'grass_pathSplit',     tier: 1, cost: 100, desc: 'A T-shaped junction.' },

  // Grass with rivers/water
  { id: 'grass_river',          name: 'River',             kind: 'terrain', sprite: 'grass_river',          tier: 2, cost: 200, desc: 'A straight run of river.' },
  { id: 'grass_riverBend',      name: 'River Bend',        kind: 'terrain', sprite: 'grass_riverBend',      tier: 2, cost: 200, desc: 'A bend in the river.' },
  { id: 'grass_riverBridge',    name: 'River Bridge',      kind: 'terrain', sprite: 'grass_riverBridge',    tier: 2, cost: 300, desc: 'Cross the river on foot.' },
  { id: 'grass_riverCorner',    name: 'River Corner',      kind: 'terrain', sprite: 'grass_riverCorner',    tier: 2, cost: 200, desc: 'A river turning sharp.' },
  { id: 'grass_riverCrossing',  name: 'River Crossroads',  kind: 'terrain', sprite: 'grass_riverCrossing',  tier: 2, cost: 250, desc: 'Four rivers meet.' },
  { id: 'grass_riverEnd',       name: 'River End',         kind: 'terrain', sprite: 'grass_riverEnd',       tier: 2, cost: 180, desc: 'The end of a river.' },
  { id: 'grass_riverEndSquare', name: 'River Mouth',       kind: 'terrain', sprite: 'grass_riverEndSquare', tier: 2, cost: 180, desc: 'Where the river meets land.' },
  { id: 'grass_riverSlope',     name: 'River Slope',       kind: 'terrain', sprite: 'grass_riverSlope',     tier: 2, cost: 220, desc: 'Water cascading.' },
  { id: 'grass_riverSplit',     name: 'River Fork',        kind: 'terrain', sprite: 'grass_riverSplit',     tier: 2, cost: 250, desc: 'A river splitting in two.' },
  { id: 'grass_water',          name: 'Grass Water',       kind: 'terrain', sprite: 'grass_water',          tier: 2, cost: 200, desc: 'Grass bordering open water.' },
  { id: 'grass_waterConcave',   name: 'Inner Shore',       kind: 'terrain', sprite: 'grass_waterConcave',   tier: 2, cost: 200, desc: 'An inner-curving shore.' },
  { id: 'grass_waterConvex',   name: 'Outer Shore',       kind: 'terrain', sprite: 'grass_waterConvex',    tier: 2, cost: 200, desc: 'An outer-curving shore.' },
  { id: 'grass_waterRiver',    name: 'River to Water',    kind: 'terrain', sprite: 'grass_waterRiver',     tier: 2, cost: 220, desc: 'Where a river enters a lake.' },

  // Dirt / farmland
  { id: 'dirt_center', name: 'Dirt Patch',   kind: 'terrain', sprite: 'dirt_center', tier: 1, cost: 40,  desc: 'Bare, workable earth.' },
  { id: 'dirt_corner', name: 'Dirt Corner',  kind: 'terrain', sprite: 'dirt_corner', tier: 1, cost: 50,  desc: 'A rounded dirt edge.' },
  { id: 'dirt_low',    name: 'Sunken Dirt',  kind: 'terrain', sprite: 'dirt_low',    tier: 1, cost: 50,  desc: 'A low dirt plot.' },
  { id: 'furrow',           name: 'Plowed Field',  kind: 'terrain', sprite: 'furrow',           tier: 2, cost: 200, desc: 'Tilled rows ready for crops.' },
  { id: 'furrow_crop',      name: 'Growing Crop',  kind: 'terrain', sprite: 'furrow_crop',      tier: 2, cost: 300, desc: 'Fresh sprouts in the furrows.' },
  { id: 'furrow_cropWheat', name: 'Wheat Field',   kind: 'terrain', sprite: 'furrow_cropWheat', tier: 2, cost: 400, desc: 'Tall wheat swaying in rows.' },
  { id: 'furrow_end',       name: 'Furrow End',    kind: 'terrain', sprite: 'furrow_end',       tier: 2, cost: 180, desc: 'The end of a planted row.' },

  // Rocks / water
  { id: 'rocks_grass',  name: 'Mossy Rocks',  kind: 'terrain', sprite: 'rocks_grass',  tier: 2, cost: 150, desc: 'Rocky outcrop with grass.' },
  { id: 'rocks_dirt',   name: 'Stony Ground', kind: 'terrain', sprite: 'rocks_dirt',   tier: 2, cost: 130, desc: 'A stony dirt patch.' },
  { id: 'water_center', name: 'Pond',         kind: 'terrain', sprite: 'water_center', tier: 2, cost: 250, desc: 'A clear pool. Nothing builds on water.' },
  { id: 'water_fall',   name: 'Waterfall',    kind: 'terrain', sprite: 'water_fall',   tier: 3, cost: 600, desc: 'A dramatic cascade.' },

  // Cliffs (terrain - elevated stone)
  { id: 'cliff',               name: 'Cliff',              kind: 'terrain', sprite: 'cliff',               tier: 2, cost: 200, desc: 'A sheer rock face.' },
  { id: 'cliff_corner',        name: 'Cliff Corner',       kind: 'terrain', sprite: 'cliff_corner',        tier: 2, cost: 200, desc: 'An outer cliff corner.' },
  { id: 'cliff_cornerInner',   name: 'Inner Cliff',        kind: 'terrain', sprite: 'cliff_cornerInner',   tier: 2, cost: 200, desc: 'An inner cliff corner.' },
  { id: 'cliff_entrance',      name: 'Cliff Entrance',     kind: 'terrain', sprite: 'cliff_entrance',      tier: 2, cost: 350, desc: 'A cave mouth in the rock.' },
  { id: 'cliff_top',           name: 'Clifftop',           kind: 'terrain', sprite: 'cliff_top',           tier: 2, cost: 200, desc: 'The top edge of a cliff.' },
  { id: 'cliff_topCorner',     name: 'Clifftop Corner',    kind: 'terrain', sprite: 'cliff_topCorner',     tier: 2, cost: 200, desc: 'Clifftop outer corner.' },
  { id: 'cliff_topCornerInner',name: 'Clifftop Inner',     kind: 'terrain', sprite: 'cliff_topCornerInner',tier: 2, cost: 200, desc: 'Clifftop inner corner.' },
  { id: 'cliff_topEntrance',   name: 'Clifftop Entrance',  kind: 'terrain', sprite: 'cliff_topEntrance',   tier: 2, cost: 400, desc: 'Entry through clifftop.' },

  // ============ DECOR (small structures) ============
  // Fences
  { id: 'fence_wood',              name: 'Wood Fence',           kind: 'decor', sprite: 'fence_wood',              tier: 1, cost: 50, desc: 'A simple wooden fence.' },
  { id: 'fence_woodCorner',        name: 'Fence Corner',         kind: 'decor', sprite: 'fence_woodCorner',        tier: 1, cost: 50, desc: 'A fence corner piece.' },
  { id: 'fence_woodCurve',         name: 'Fence Curve',          kind: 'decor', sprite: 'fence_woodCurve',         tier: 1, cost: 60, desc: 'A curving fence.' },
  { id: 'fence_woodEnd',           name: 'Fence End',            kind: 'decor', sprite: 'fence_woodEnd',           tier: 1, cost: 40, desc: 'The end of a fence.' },
  { id: 'fence_woodDouble',        name: 'Double Fence',         kind: 'decor', sprite: 'fence_woodDouble',        tier: 1, cost: 80, desc: 'A thicker fence.' },
  { id: 'fence_woodDoubleCorner',  name: 'Double Fence Corner',  kind: 'decor', sprite: 'fence_woodDoubleCorner',  tier: 1, cost: 80, desc: 'Reinforced corner.' },
  { id: 'fence_woodDoubleCurve',   name: 'Double Fence Curve',   kind: 'decor', sprite: 'fence_woodDoubleCurve',   tier: 1, cost: 90, desc: 'Thick curving fence.' },
  { id: 'fence_woodDoubleEnd',     name: 'Double Fence End',     kind: 'decor', sprite: 'fence_woodDoubleEnd',     tier: 1, cost: 70, desc: 'Thick fence terminator.' },

  // Bridge
  { id: 'bridge',  name: 'Bridge',  kind: 'decor', sprite: 'bridge',  tier: 2, cost: 300, desc: 'Crosses gaps between tiles.' },

  // Small standing structures
  { id: 'structure_low',  name: 'Low Wall',  kind: 'decor', sprite: 'structure_low',  tier: 1, cost: 150, desc: 'A short stone wall.' },
  { id: 'structure_arch', name: 'Stone Arch', kind: 'decor', sprite: 'structure_arch', tier: 2, cost: 700, desc: 'An archway of dressed stone.' },
  { id: 'structure_high', name: 'Guard Tower', kind: 'decor', sprite: 'structure_high', tier: 2, cost: 1100, desc: 'A tall stone lookout.' },

  // Balconies (attach to buildings aesthetically but placed like structures)
  { id: 'balcony_wood',  name: 'Wood Balcony',  kind: 'decor', sprite: 'balcony_wood',  tier: 2, cost: 200, desc: 'An overhanging wooden balcony.' },
  { id: 'balcony_stone', name: 'Stone Balcony', kind: 'decor', sprite: 'balcony_stone', tier: 2, cost: 280, desc: 'A stone balcony ledge.' },

  // ============ STRUCTURES (main buildings) ============
  // Trees & natural features
  { id: 'tree_single',    name: 'Oak',            kind: 'structure', sprite: 'tree_single',    tier: 1, cost: 120,  desc: 'A lone tree.' },
  { id: 'tree_pine',      name: 'Pine',           kind: 'structure', sprite: 'tree_pine',      tier: 1, cost: 130,  desc: 'A slender pine.' },
  { id: 'tree_multiple',  name: 'Grove',          kind: 'structure', sprite: 'tree_multiple',  tier: 1, cost: 250,  desc: 'A small cluster of trees.' },
  { id: 'tree_pineLarge', name: 'Ancient Pine',   kind: 'structure', sprite: 'tree_pineLarge', tier: 1, cost: 320,  desc: 'A towering old pine.' },
  { id: 'well',           name: 'Village Well',   kind: 'structure', sprite: 'well',           tier: 1, cost: 200,  desc: 'Drawing water for the town.' },

  // Houses — regular (orange roof) and beige variants
  { id: 'building_center',       name: 'Cottage',          kind: 'structure', sprite: 'building_center',       tier: 2, cost: 500, desc: 'A simple stone home.' },
  { id: 'building_centerBeige',  name: 'Plaster Cottage',  kind: 'structure', sprite: 'building_centerBeige',  tier: 2, cost: 550, desc: 'Painted plaster walls.' },
  { id: 'building_corner',       name: 'Corner House',     kind: 'structure', sprite: 'building_corner',       tier: 2, cost: 800, desc: 'A house on the corner.' },
  { id: 'building_cornerBeige',  name: 'Corner House (Pale)', kind: 'structure', sprite: 'building_cornerBeige', tier: 2, cost: 850, desc: 'Pale corner home.' },
  { id: 'building_door',         name: 'Doorway House',    kind: 'structure', sprite: 'building_door',         tier: 2, cost: 600, desc: 'A home with a grand door.' },
  { id: 'building_doorBeige',    name: 'Doorway (Pale)',   kind: 'structure', sprite: 'building_doorBeige',    tier: 2, cost: 650, desc: 'Pale home with door.' },
  { id: 'building_window',       name: 'Small Window House', kind: 'structure', sprite: 'building_window',     tier: 2, cost: 550, desc: 'A little window.' },
  { id: 'building_windowBeige',  name: 'Small Window (Pale)', kind: 'structure', sprite: 'building_windowBeige',tier: 2, cost: 600, desc: 'Pale house, small window.' },
  { id: 'building_windows',      name: 'Windowed House',   kind: 'structure', sprite: 'building_windows',      tier: 2, cost: 650, desc: 'Lit from within.' },
  { id: 'building_windowsBeige', name: 'Windowed (Pale)',  kind: 'structure', sprite: 'building_windowsBeige', tier: 2, cost: 700, desc: 'Pale home, many windows.' },
  { id: 'building_doorWindows',      name: 'Town House',       kind: 'structure', sprite: 'building_doorWindows',      tier: 2, cost: 800, desc: 'A proper townhouse.' },
  { id: 'building_doorWindowsBeige', name: 'Town House (Pale)',kind: 'structure', sprite: 'building_doorWindowsBeige', tier: 2, cost: 850, desc: 'A pale townhouse.' },
  { id: 'building_stack',        name: 'Two-Story Home',   kind: 'structure', sprite: 'building_stack',        tier: 2, cost: 1100, desc: 'Stacked living floors.' },
  { id: 'building_stackBeige',   name: 'Two-Story (Pale)', kind: 'structure', sprite: 'building_stackBeige',   tier: 2, cost: 1200, desc: 'Pale stacked house.' },
  { id: 'building_stackCorner',  name: 'Two-Story Corner', kind: 'structure', sprite: 'building_stackCorner',  tier: 2, cost: 1300, desc: 'A tall corner home.' },
  { id: 'building_stackCornerBeige', name: 'Corner (Pale)', kind: 'structure', sprite: 'building_stackCornerBeige', tier: 2, cost: 1400, desc: 'A pale corner home.' },

  // Castle components — walls, gates, windows
  { id: 'castle_wall',      name: 'Castle Wall',       kind: 'structure', sprite: 'castle_wall',      tier: 3, cost: 800, desc: 'A stretch of fortress wall.' },
  { id: 'castle_window',    name: 'Arrow Slit Wall',   kind: 'structure', sprite: 'castle_window',    tier: 3, cost: 900, desc: 'Wall with arrow slits.' },
  { id: 'castle_center',    name: 'Castle Keep',       kind: 'structure', sprite: 'castle_center',    tier: 3, cost: 1500, desc: 'The center of a fortress.' },
  { id: 'castle_corner',    name: 'Castle Corner',     kind: 'structure', sprite: 'castle_corner',    tier: 3, cost: 1200, desc: 'A reinforced wall corner.' },
  { id: 'castle_bend',      name: 'Wall Bend',         kind: 'structure', sprite: 'castle_bend',      tier: 3, cost: 1000, desc: 'A castle wall bending.' },
  { id: 'castle_end',       name: 'Wall End',          kind: 'structure', sprite: 'castle_end',       tier: 3, cost: 900, desc: 'End of a castle wall.' },
  { id: 'castle_endRound',  name: 'Rounded Wall End',  kind: 'structure', sprite: 'castle_endRound',  tier: 3, cost: 900, desc: 'A rounded wall terminus.' },
  { id: 'castle_endRuined', name: 'Ruined Wall',       kind: 'structure', sprite: 'castle_endRuined', tier: 3, cost: 700, desc: 'Crumbling castle wall.' },
  { id: 'castle_gate',      name: 'Castle Gate',       kind: 'structure', sprite: 'castle_gate',      tier: 3, cost: 1800, desc: 'Sealed gates of the fortress.' },
  { id: 'castle_gateOpen',  name: 'Open Gate',         kind: 'structure', sprite: 'castle_gateOpen',  tier: 3, cost: 2000, desc: 'An inviting open gateway.' },
  { id: 'castle_slope',     name: 'Castle Slope',      kind: 'structure', sprite: 'castle_slope',     tier: 3, cost: 900, desc: 'A sloped castle bank.' },

  // Castle towers (single-piece, full height)
  { id: 'castle_tower',       name: 'Castle Tower',     kind: 'structure', sprite: 'castle_tower',       tier: 3, cost: 2500,  desc: 'A stout castle tower.' },
  { id: 'castle_towerCenter', name: 'Keep Tower',       kind: 'structure', sprite: 'castle_towerCenter', tier: 3, cost: 2800,  desc: 'Central keep tower.' },
  { id: 'castle_towerBeige',  name: 'Pale Tower',       kind: 'structure', sprite: 'castle_towerBeige',  tier: 3, cost: 3200, desc: 'A pale keep tower.' },
  { id: 'castle_towerBrown',  name: 'Siege Tower',      kind: 'structure', sprite: 'castle_towerBrown',  tier: 3, cost: 3800, desc: 'A rugged war tower.' },
  { id: 'castle_towerGreen',  name: 'Mossy Keep',       kind: 'structure', sprite: 'castle_towerGreen',  tier: 3, cost: 4500, desc: 'An ancient overgrown keep.' },
  { id: 'castle_towerPurple', name: "Wizard's Spire",   kind: 'structure', sprite: 'castle_towerPurple', tier: 3, cost: 8000, desc: 'Where arcane studies flourish.' },

  // Tower base pieces — BUY the base, then stack a center, then a top
  // These are `kind: 'towerBase'` so they place like a structure but with stacking rules.
  { id: 'castle_towerBeigeBase',  name: 'Pale Tower Base',    kind: 'towerBase', sprite: 'castle_towerBeigeBase',  tier: 3, cost: 1200, desc: 'Foundation of a pale tower. Stack pieces on top.' },
  { id: 'castle_towerBrownBase',  name: 'Brown Tower Base',   kind: 'towerBase', sprite: 'castle_towerBrownBase',  tier: 3, cost: 1400, desc: 'Foundation of a brown tower.' },
  { id: 'castle_towerGreenBase',  name: 'Green Tower Base',   kind: 'towerBase', sprite: 'castle_towerGreenBase',  tier: 3, cost: 1700, desc: 'Foundation of a green tower.' },
  { id: 'castle_towerPurpleBase', name: 'Purple Tower Base',  kind: 'towerBase', sprite: 'castle_towerPurpleBase', tier: 3, cost: 2200, desc: 'Foundation of a wizard tower.' },

  // Tower tops — stack on a tower base
  { id: 'castle_towerBeigeTop',  name: 'Pale Tower Top',     kind: 'towerTop', sprite: 'castle_towerBeigeTop',  tier: 3, cost: 1800, desc: 'Battlemented crown for a pale tower.' },
  { id: 'castle_towerBrownTop',  name: 'Brown Tower Top',    kind: 'towerTop', sprite: 'castle_towerBrownTop',  tier: 3, cost: 2200, desc: 'Crown of a brown tower.' },
  { id: 'castle_towerGreenTop',  name: 'Green Tower Top',    kind: 'towerTop', sprite: 'castle_towerGreenTop',  tier: 3, cost: 2700, desc: 'Mossy tower crown.' },
  { id: 'castle_towerPurpleTop', name: 'Wizard Tower Top',   kind: 'towerTop', sprite: 'castle_towerPurpleTop', tier: 3, cost: 3500, desc: 'Mystic spired crown.' },

  // ============ ROOFS (cap buildings) ============
  // Gable roofs (classic peaked)
  { id: 'roof_gableBrown',  name: 'Gable Roof (Brown)',  kind: 'roof', sprite: 'roof_gableBrown',  tier: 1, cost: 120, desc: 'A classic peaked roof.' },
  { id: 'roof_gableBeige',  name: 'Gable Roof (Pale)',   kind: 'roof', sprite: 'roof_gableBeige',  tier: 1, cost: 120, desc: 'Pale peaked roof.' },
  { id: 'roof_gableGreen',  name: 'Gable Roof (Green)',  kind: 'roof', sprite: 'roof_gableGreen',  tier: 1, cost: 140, desc: 'Mossy peaked roof.' },
  { id: 'roof_gablePurple', name: 'Gable Roof (Purple)', kind: 'roof', sprite: 'roof_gablePurple', tier: 1, cost: 160, desc: 'Royal peaked roof.' },
  { id: 'roof_gableCornerBrown',  name: 'Gable Corner (Brown)',  kind: 'roof', sprite: 'roof_gableCornerBrown',  tier: 1, cost: 140, desc: 'Gabled L-shape corner.' },
  { id: 'roof_gableCornerBeige',  name: 'Gable Corner (Pale)',   kind: 'roof', sprite: 'roof_gableCornerBeige',  tier: 1, cost: 140, desc: 'Pale L-shape corner.' },
  { id: 'roof_gableCornerGreen',  name: 'Gable Corner (Green)',  kind: 'roof', sprite: 'roof_gableCornerGreen',  tier: 1, cost: 160, desc: 'Mossy L-shape corner.' },
  { id: 'roof_gableCornerPurple', name: 'Gable Corner (Purple)', kind: 'roof', sprite: 'roof_gableCornerPurple', tier: 1, cost: 180, desc: 'Royal L-shape corner.' },

  // Pointed (four-sided steep) roofs
  { id: 'roof_pointBrown',  name: 'Pointed (Brown)',  kind: 'roof', sprite: 'roof_pointBrown',  tier: 1, cost: 140, desc: 'Steep four-sided roof.' },
  { id: 'roof_pointBeige',  name: 'Pointed (Pale)',   kind: 'roof', sprite: 'roof_pointBeige',  tier: 1, cost: 140, desc: 'Pale four-sided roof.' },
  { id: 'roof_pointGreen',  name: 'Pointed (Green)',  kind: 'roof', sprite: 'roof_pointGreen',  tier: 1, cost: 160, desc: 'Mossy four-sided roof.' },
  { id: 'roof_pointPurple', name: 'Pointed (Purple)', kind: 'roof', sprite: 'roof_pointPurple', tier: 1, cost: 180, desc: 'Royal four-sided roof.' },

  // Round (barrel) roofs
  { id: 'roof_roundBrown',  name: 'Round (Brown)',  kind: 'roof', sprite: 'roof_roundBrown',  tier: 2, cost: 220, desc: 'A curved barrel roof.' },
  { id: 'roof_roundBeige',  name: 'Round (Pale)',   kind: 'roof', sprite: 'roof_roundBeige',  tier: 2, cost: 220, desc: 'Pale barrel roof.' },
  { id: 'roof_roundGreen',  name: 'Round (Green)',  kind: 'roof', sprite: 'roof_roundGreen',  tier: 2, cost: 240, desc: 'Mossy barrel roof.' },
  { id: 'roof_roundPurple', name: 'Round (Purple)', kind: 'roof', sprite: 'roof_roundPurple', tier: 2, cost: 260, desc: 'Royal barrel roof.' },
  { id: 'roof_roundCornerBrown',  name: 'Round Corner (Brown)',  kind: 'roof', sprite: 'roof_roundCornerBrown',  tier: 2, cost: 240, desc: 'Curved corner cap.' },
  { id: 'roof_roundCornerBeige',  name: 'Round Corner (Pale)',   kind: 'roof', sprite: 'roof_roundCornerBeige',  tier: 2, cost: 240, desc: 'Pale curved corner.' },
  { id: 'roof_roundCornerGreen',  name: 'Round Corner (Green)',  kind: 'roof', sprite: 'roof_roundCornerGreen',  tier: 2, cost: 260, desc: 'Mossy curved corner.' },
  { id: 'roof_roundCornerPurple', name: 'Round Corner (Purple)', kind: 'roof', sprite: 'roof_roundCornerPurple', tier: 2, cost: 280, desc: 'Royal curved corner.' },

  // Rounded (domed) roofs
  { id: 'roof_roundedBrown',  name: 'Domed (Brown)',  kind: 'roof', sprite: 'roof_roundedBrown',  tier: 2, cost: 300, desc: 'A handsome dome.' },
  { id: 'roof_roundedBeige',  name: 'Domed (Pale)',   kind: 'roof', sprite: 'roof_roundedBeige',  tier: 2, cost: 300, desc: 'A pale dome.' },
  { id: 'roof_roundedGreen',  name: 'Domed (Green)',  kind: 'roof', sprite: 'roof_roundedGreen',  tier: 2, cost: 340, desc: 'A mossy dome.' },
  { id: 'roof_roundedPurple', name: 'Domed (Purple)', kind: 'roof', sprite: 'roof_roundedPurple', tier: 2, cost: 380, desc: 'A royal dome.' },

  // Slant (single-pitch lean-to) roofs
  { id: 'roof_slantBrown',  name: 'Slant (Brown)',  kind: 'roof', sprite: 'roof_slantBrown',  tier: 1, cost: 100, desc: 'A single-pitch lean-to.' },
  { id: 'roof_slantBeige',  name: 'Slant (Pale)',   kind: 'roof', sprite: 'roof_slantBeige',  tier: 1, cost: 100, desc: 'Pale lean-to roof.' },
  { id: 'roof_slantGreen',  name: 'Slant (Green)',  kind: 'roof', sprite: 'roof_slantGreen',  tier: 1, cost: 120, desc: 'Mossy lean-to.' },
  { id: 'roof_slantPurple', name: 'Slant (Purple)', kind: 'roof', sprite: 'roof_slantPurple', tier: 1, cost: 140, desc: 'Royal lean-to.' },
  { id: 'roof_slantCornerBrown',  name: 'Slant Corner (Brown)',  kind: 'roof', sprite: 'roof_slantCornerBrown',  tier: 1, cost: 120, desc: 'Lean-to corner.' },
  { id: 'roof_slantCornerBeige',  name: 'Slant Corner (Pale)',   kind: 'roof', sprite: 'roof_slantCornerBeige',  tier: 1, cost: 120, desc: 'Pale lean-to corner.' },
  { id: 'roof_slantCornerGreen',  name: 'Slant Corner (Green)',  kind: 'roof', sprite: 'roof_slantCornerGreen',  tier: 1, cost: 140, desc: 'Mossy lean-to corner.' },
  { id: 'roof_slantCornerPurple', name: 'Slant Corner (Purple)', kind: 'roof', sprite: 'roof_slantCornerPurple', tier: 1, cost: 160, desc: 'Royal lean-to corner.' },
  { id: 'roof_slantCornerInnerBrown',  name: 'Inner Slant (Brown)',  kind: 'roof', sprite: 'roof_slantCornerInnerBrown',  tier: 1, cost: 120, desc: 'Inner slant corner.' },
  { id: 'roof_slantCornerInnerBeige',  name: 'Inner Slant (Pale)',   kind: 'roof', sprite: 'roof_slantCornerInnerBeige',  tier: 1, cost: 120, desc: 'Pale inner slant.' },
  { id: 'roof_slantCornerInnerGreen',  name: 'Inner Slant (Green)',  kind: 'roof', sprite: 'roof_slantCornerInnerGreen',  tier: 1, cost: 140, desc: 'Mossy inner slant.' },
  { id: 'roof_slantCornerInnerPurple', name: 'Inner Slant (Purple)', kind: 'roof', sprite: 'roof_slantCornerInnerPurple', tier: 1, cost: 160, desc: 'Royal inner slant.' },

  // Church (tall ornate spires)
  { id: 'roof_churchBrown',  name: 'Chapel Spire (Brown)',  kind: 'roof', sprite: 'roof_churchBrown',  tier: 3, cost: 700, desc: 'A towering chapel spire.' },
  { id: 'roof_churchBeige',  name: 'Chapel Spire (Pale)',   kind: 'roof', sprite: 'roof_churchBeige',  tier: 3, cost: 700, desc: 'A pale chapel spire.' },
  { id: 'roof_churchGreen',  name: 'Chapel Spire (Green)',  kind: 'roof', sprite: 'roof_churchGreen',  tier: 3, cost: 800, desc: 'A mossy chapel spire.' },
  { id: 'roof_churchPurple', name: 'Chapel Spire (Purple)', kind: 'roof', sprite: 'roof_churchPurple', tier: 3, cost: 1000, desc: 'An arcane spire.' },
];

export function getCatalogItem(id) {
  return CATALOG.find((c) => c.id === id) || null;
}

// Terrain values in the store can be either:
//   - a plain string id (legacy shape, defaults to rotation 'N')
//   - an object { id, rotation } (new shape, supports rotation)
// These helpers abstract the difference so callers never have to branch.
export function getTerrainId(value) {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}
export function getTerrainRotation(value) {
  if (!value || typeof value === 'string') return 'N';
  return value.rotation || 'N';
}

// Terrain tiles that cannot have a structure placed on top.
export const UNBUILDABLE_TERRAIN = new Set(['water_center']);

// ---------------------------------------------------------------------------
// Sprite preloading
// ---------------------------------------------------------------------------
const DIRECTIONS = ['N', 'E', 'S', 'W'];
const _textureCache = new Map();
let _preloadPromise = null;

function spriteBases() {
  const set = new Set();
  for (const c of CATALOG) set.add(c.sprite);
  return Array.from(set);
}

function spritePath(base, dir, baseUrl) {
  // Relative path so Vite's `base` option is respected when deployed under
  // a subpath. `import.meta.env.BASE_URL` is not accessible here directly, so
  // we accept a prefix from the caller.
  return `${baseUrl || ''}sprites/${base}_${dir}.png`;
}

// Two-phase preloading.
//
// Phase 1 ("essentials") loads just the sprite bases needed to render whatever
// the player currently has placed, plus a few defaults for the starter island.
// This lets the canvas show up fast on first load.
//
// Phase 2 ("rest") loads everything else in the background so that by the time
// the player opens the shop or places a new item, the textures are ready.
const ESSENTIAL_ALWAYS = ['grass_block'];

export function preloadSprites(baseUrl = '', neededBases = [], onSecondaryComplete = null) {
  if (_preloadPromise) return _preloadPromise;

  const allBases = spriteBases();
  const essentialSet = new Set([...ESSENTIAL_ALWAYS, ...neededBases]);
  const essentials = allBases.filter((b) => essentialSet.has(b));
  const rest = allBases.filter((b) => !essentialSet.has(b));

  const entriesFor = (list) => {
    const out = [];
    for (const b of list) {
      for (const d of DIRECTIONS) {
        out.push({ alias: `${b}_${d}`, src: spritePath(b, d, baseUrl) });
      }
    }
    return out;
  };

  _preloadPromise = (async () => {
    try {
      await PIXI.Assets.init({});
    } catch (e) { /* already initialized */ }

    // Phase 1: essentials — block on these only.
    const essMap = await PIXI.Assets.load(entriesFor(essentials));
    for (const [alias, tex] of Object.entries(essMap)) {
      _textureCache.set(alias, tex);
    }

    // Phase 2: everything else, kicked off but not awaited here. A separate
    // promise exposed via `secondaryLoadPromise` lets callers wait if needed.
    _secondaryPromise = (async () => {
      const restMap = await PIXI.Assets.load(entriesFor(rest));
      for (const [alias, tex] of Object.entries(restMap)) {
        _textureCache.set(alias, tex);
      }
      if (onSecondaryComplete) {
        try { onSecondaryComplete(); } catch (e) { /* ignore */ }
      }
    })();
  })();
  return _preloadPromise;
}

let _secondaryPromise = null;
export function secondaryLoadPromise() {
  return _secondaryPromise;
}

export function getTexture(spriteBase, dir = 'N') {
  return _textureCache.get(`${spriteBase}_${dir}`) || null;
}

// ---------------------------------------------------------------------------
// World rendering
// ---------------------------------------------------------------------------
// Data shapes:
//   terrain:    { "gx,gy": terrainId }
//   structures: { "gx,gy": { stack: [{ id, rotation }, ...], roofId?: string } }
//
// `stack` is a list of layers placed bottom-to-top on the same cell. For a
// simple cottage, stack = [{id:'building_center', rotation:'N'}]. For a
// towerBase + center + top, stack has 3 entries. The cell's optional roofId
// caps the very top.
//
// Sprite height metadata: each catalog item has a known "rise" — the vertical
// distance (in px) from one layer's diamond bottom to the next layer's diamond
// bottom when stacked. Measured from the actual opaque pixel bounds of each
// sprite: rise = 352 - (top_opaque_y + 128). The +128 accounts for the 128px
// tall top-surface diamond that becomes the visual "platform" for the next
// layer. These values are empirical, measured from the PNGs.
const SPRITE_RISES = {
  __TERRAIN: 96,
  __DEFAULT_STRUCTURE: 96,
  balcony_stone: 37,
  balcony_wood: 37,
  bridge: 110,
  building_center: 96,
  building_centerBeige: 96,
  building_corner: 54,
  building_cornerBeige: 54,
  building_door: 96,
  building_doorBeige: 96,
  building_doorWindows: 96,
  building_doorWindowsBeige: 96,
  building_stack: 96,
  building_stackBeige: 96,
  building_stackCorner: 53,
  building_stackCornerBeige: 53,
  building_window: 96,
  building_windowBeige: 96,
  building_windows: 96,
  building_windowsBeige: 96,
  castle_bend: 84,
  castle_center: 82,
  castle_corner: 110,
  castle_end: 110,
  castle_endRound: 110,
  castle_endRuined: 110,
  castle_gate: 110,
  castle_gateOpen: 110,
  castle_slope: 218,
  castle_tower: 110,
  castle_towerBeige: 129,
  castle_towerBeigeBase: 87,
  castle_towerBeigeTop: 45,
  castle_towerBrown: 136,
  castle_towerBrownBase: 87,
  castle_towerBrownTop: 55,
  castle_towerCenter: 87,
  castle_towerGreen: 136,
  castle_towerGreenBase: 87,
  castle_towerGreenTop: 55,
  castle_towerPurple: 136,
  castle_towerPurpleBase: 87,
  castle_towerPurpleTop: 55,
  castle_wall: 110,
  castle_window: 110,
  cliff: 96,
  cliff_corner: 96,
  cliff_cornerInner: 96,
  cliff_entrance: 96,
  cliff_top: 96,
  cliff_topCorner: 96,
  cliff_topCornerInner: 96,
  cliff_topEntrance: 96,
  dirt_center: 96,
  dirt_corner: 70,
  dirt_low: 69,
  fence_wood: 17,
  fence_woodCorner: -3,
  fence_woodCurve: -26,
  fence_woodDouble: 35,
  fence_woodDoubleCorner: 12,
  fence_woodDoubleCurve: -5,
  fence_woodDoubleEnd: 35,
  fence_woodEnd: 17,
  furrow: -15,
  furrow_crop: -15,
  furrow_cropWheat: 50,
  furrow_end: -34,
  grass_block: 96,
  grass_center: 96,
  grass_corner: 70,
  grass_path: 96,
  grass_pathBend: 96,
  grass_pathCorner: 96,
  grass_pathCrossing: 96,
  grass_pathEnd: 96,
  grass_pathEndSquare: 96,
  grass_pathSlope: 95,
  grass_pathSplit: 96,
  grass_river: 96,
  grass_riverBend: 96,
  grass_riverBridge: 96,
  grass_riverCorner: 96,
  grass_riverCrossing: 96,
  grass_riverEnd: 96,
  grass_riverEndSquare: 96,
  grass_riverSlope: 95,
  grass_riverSplit: 96,
  grass_slope: 95,
  grass_slopeConcave: 96,
  grass_slopeConvex: 93,
  grass_water: 96,
  grass_waterConcave: 96,
  grass_waterConvex: 96,
  grass_waterRiver: 96,
  rocks_dirt: 24,
  rocks_grass: 6,
  roof_churchBeige: 56,
  roof_churchBrown: 56,
  roof_churchGreen: 56,
  roof_churchPurple: 56,
  roof_gableBeige: 28,
  roof_gableBrown: 28,
  roof_gableCornerBeige: 6,
  roof_gableCornerBrown: 6,
  roof_gableCornerGreen: 6,
  roof_gableCornerPurple: 6,
  roof_gableGreen: 28,
  roof_gablePurple: 28,
  roof_pointBeige: 56,
  roof_pointBrown: 56,
  roof_pointGreen: 56,
  roof_pointPurple: 56,
  roof_roundBeige: 36,
  roof_roundBrown: 36,
  roof_roundCornerBeige: 19,
  roof_roundCornerBrown: 19,
  roof_roundCornerGreen: 19,
  roof_roundCornerPurple: 19,
  roof_roundGreen: 36,
  roof_roundPurple: 36,
  roof_roundedBeige: 57,
  roof_roundedBrown: 57,
  roof_roundedGreen: 57,
  roof_roundedPurple: 57,
  roof_slantBeige: 53,
  roof_slantBrown: 53,
  roof_slantCornerBeige: 51,
  roof_slantCornerBrown: 51,
  roof_slantCornerGreen: 51,
  roof_slantCornerInnerBeige: 53,
  roof_slantCornerInnerBrown: 53,
  roof_slantCornerInnerGreen: 53,
  roof_slantCornerInnerPurple: 53,
  roof_slantCornerPurple: 51,
  roof_slantGreen: 53,
  roof_slantPurple: 53,
  structure_arch: 96,
  structure_high: 96,
  structure_low: 96,
  tree_multiple: 69,
  tree_pine: 149,
  tree_pineLarge: 163,
  tree_single: 98,
  water_center: 96,
  water_fall: 96,
  well: 45,
};

function getRise(itemId) {
  const item = getCatalogItem(itemId);
  if (!item) return 0;
  if (item.kind === 'terrain') return SPRITE_RISES.__TERRAIN;
  return SPRITE_RISES[itemId] ?? SPRITE_RISES.__DEFAULT_STRUCTURE;
}

const TERRAIN_BLOCK_RISE = SPRITE_RISES.__TERRAIN;

// Anchor all sprites at bottom-center of their PNG.
// Screen Y for a sprite whose visual footprint (diamond bottom) should sit at
// (screenX, screenY): set sprite.y = screenY. Because we anchor (0.5, 1),
// the sprite's bottom-edge pixel lines up with screenY.

function placeSprite(container, spriteBase, rotation, screenX, screenY, zIndex) {
  const tex = getTexture(spriteBase, rotation || 'N');
  if (!tex) return null;
  const s = new PIXI.Sprite(tex);
  s.anchor.set(0.5, 1);
  s.x = screenX;
  s.y = screenY;
  s.zIndex = zIndex;
  container.addChild(s);
  return s;
}

function placeTerrainSprite(container, terrainValue, gx, gy) {
  const id = getTerrainId(terrainValue);
  const rotation = getTerrainRotation(terrainValue);
  const item = getCatalogItem(id);
  if (!item) return null;
  const { x, y } = gridToScreen(gx, gy);
  // Diamond bottom is at y + TILE_H/2 (where gridToScreen(gx,gy).y is the
  // diamond center's screen Y).
  return placeSprite(container, item.sprite, rotation, x, y + TILE_H / 2, (gx + gy) * 1000);
}

// Place a structure layer sitting `stackOffset` px above the terrain's cube top.
function placeLayerSprite(container, itemId, rotation, gx, gy, stackOffset, zExtra) {
  const item = getCatalogItem(itemId);
  if (!item) return null;
  const { x, y } = gridToScreen(gx, gy);
  // Terrain cube top is diamondBottom - TERRAIN_BLOCK_RISE.
  const y0 = y + TILE_H / 2 - TERRAIN_BLOCK_RISE - stackOffset;
  return placeSprite(container, item.sprite, rotation, x, y0, (gx + gy) * 1000 + zExtra);
}

export function renderGhost(container, itemId, rotation, gx, gy, valid = true, state = null) {
  const item = getCatalogItem(itemId);
  if (!item) return null;

  // Compute stack offset for ghost: where would this sprite sit if added?
  let stackOffset = 0;
  if (state && (item.kind === 'structure' || item.kind === 'decor' || item.kind === 'towerTop')) {
    const key = `${gx},${gy}`;
    const existing = state.structures[key];
    if (existing && existing.stack) {
      // Sum up the rises of all existing layers in the stack.
      for (const layer of existing.stack) {
        stackOffset += getRise(layer.id);
      }
    }
  }
  if (state && item.kind === 'roof') {
    // Roof stacks on top of all existing structure layers.
    const key = `${gx},${gy}`;
    const existing = state.structures[key];
    if (existing && existing.stack) {
      for (const layer of existing.stack) {
        stackOffset += getRise(layer.id);
      }
    }
  }

  let sprite = null;
  if (item.kind === 'terrain') {
    // Synthesize a terrain value with rotation so placeTerrainSprite respects it.
    sprite = placeTerrainSprite(container, { id: itemId, rotation: rotation || 'N' }, gx, gy);
  } else if (item.kind === 'structure' || item.kind === 'decor' || item.kind === 'towerBase' || item.kind === 'towerTop') {
    sprite = placeLayerSprite(container, itemId, rotation || 'N', gx, gy, stackOffset, 1);
  } else if (item.kind === 'roof') {
    sprite = placeLayerSprite(container, itemId, rotation || 'N', gx, gy, stackOffset, 2);
  }
  if (sprite) {
    sprite.alpha = 0.55;
    sprite.tint = valid ? 0xbbf0bb : 0xff9999;
    sprite.zIndex = 999999;
  }
  return sprite;
}

export function renderWorld(container, { terrain, structures }) {
  container.removeChildren();
  container.sortableChildren = true;

  // Terrain pass first.
  for (const [key, terrainId] of Object.entries(terrain)) {
    const [gx, gy] = key.split(',').map(Number);
    placeTerrainSprite(container, terrainId, gx, gy);
  }

  // Structure pass: for each cell, iterate its stack bottom-to-top.
  for (const [key, sd] of Object.entries(structures)) {
    const [gx, gy] = key.split(',').map(Number);
    let stackOffset = 0;
    let zi = 1;
    if (sd.stack) {
      for (const layer of sd.stack) {
        placeLayerSprite(container, layer.id, layer.rotation || 'N', gx, gy, stackOffset, zi);
        stackOffset += getRise(layer.id);
        zi += 1;
      }
    }
    if (sd.roofId) {
      placeLayerSprite(container, sd.roofId, sd.rotation || 'N', gx, gy, stackOffset, zi + 1);
    }
  }
}

// ---------------------------------------------------------------------------
// Camera controller
// ---------------------------------------------------------------------------
export class CameraController {
  constructor(app, stage) {
    this.app = app;
    this.stage = stage;
    this.zoom = 0.55;
    this.minZoom = 0.25;
    this.maxZoom = 1.4;
    this.target = { x: 0, y: 0 };
    this._dragging = false;
    this._lastPointer = null;
    this._pinching = false;
    this._pinchStartDist = 0;
    this._pinchStartZoom = 1;
    this._dragMoved = 0;
    this._bindEvents();
    this.apply();
  }

  _bindEvents() {
    const view = this.app.view;
    this._onPD = this._onPointerDown.bind(this);
    this._onPM = this._onPointerMove.bind(this);
    this._onPU = this._onPointerUp.bind(this);
    this._onW = this._onWheel.bind(this);
    this._onTS = this._onTouchStart.bind(this);
    this._onTM = this._onTouchMove.bind(this);
    this._onTE = this._onTouchEnd.bind(this);
    view.addEventListener('pointerdown', this._onPD);
    window.addEventListener('pointermove', this._onPM);
    window.addEventListener('pointerup', this._onPU);
    view.addEventListener('wheel', this._onW, { passive: false });
    view.addEventListener('touchstart', this._onTS, { passive: false });
    view.addEventListener('touchmove', this._onTM, { passive: false });
    view.addEventListener('touchend', this._onTE);
  }

  destroy() {
    const view = this.app.view;
    view.removeEventListener('pointerdown', this._onPD);
    window.removeEventListener('pointermove', this._onPM);
    window.removeEventListener('pointerup', this._onPU);
    view.removeEventListener('wheel', this._onW);
    view.removeEventListener('touchstart', this._onTS);
    view.removeEventListener('touchmove', this._onTM);
    view.removeEventListener('touchend', this._onTE);
  }

  _onPointerDown(e) {
    if (this._pinching) return;
    this._dragging = true;
    this._dragMoved = 0;
    this._lastPointer = { x: e.clientX, y: e.clientY };
  }
  _onPointerMove(e) {
    if (!this._dragging || !this._lastPointer) return;
    const dx = e.clientX - this._lastPointer.x;
    const dy = e.clientY - this._lastPointer.y;
    this._dragMoved += Math.abs(dx) + Math.abs(dy);
    this.target.x -= dx / this.zoom;
    this.target.y -= dy / this.zoom;
    this._lastPointer = { x: e.clientX, y: e.clientY };
    this.apply();
  }
  _onPointerUp() {
    this._dragging = false;
    this._lastPointer = null;
  }
  _onWheel(e) {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.001);
    this.setZoom(this.zoom * factor);
  }
  _onTouchStart(e) {
    if (e.touches.length === 2) {
      this._pinching = true;
      this._dragging = false;
      const [a, b] = e.touches;
      this._pinchStartDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      this._pinchStartZoom = this.zoom;
    }
  }
  _onTouchMove(e) {
    if (this._pinching && e.touches.length === 2) {
      e.preventDefault();
      const [a, b] = e.touches;
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      this.setZoom(this._pinchStartZoom * (d / this._pinchStartDist));
    }
  }
  _onTouchEnd(e) {
    if (e.touches.length < 2) this._pinching = false;
  }

  setZoom(z) {
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, z));
    this.apply();
  }

  apply() {
    const w = this.app.renderer.width / this.app.renderer.resolution;
    const h = this.app.renderer.height / this.app.renderer.resolution;
    this.stage.scale.set(this.zoom);
    this.stage.x = w / 2 - this.target.x * this.zoom;
    this.stage.y = h / 2 - this.target.y * this.zoom;
  }

  centerOnGrid(gx, gy) {
    const { x, y } = gridToScreen(gx, gy);
    this.target.x = x;
    this.target.y = y;
    this.apply();
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.stage.x) / this.zoom,
      y: (sy - this.stage.y) / this.zoom,
    };
  }

  wasDragged() {
    return this._dragMoved > 4;
  }
}
