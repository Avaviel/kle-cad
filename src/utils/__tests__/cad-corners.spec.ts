import { describe, it, expect } from 'vitest'
import { Key } from '@adamws/kle-serial'
import {
  applyCornerFields,
  buildZoneOutline,
  concaveHull,
  convexHull,
  cornerLabel,
  DEFAULT_ZONE_SETTINGS,
  getZoneSettings,
  hydrateCorners,
  injectCadCornerProps,
  isCorner,
  isSimplePolygon,
  nextCornerIndex,
  nextNewZone,
  offsetPolygon,
  orderRing,
  parseCornerLegend,
  roundedPolygonCommands,
  syncCornerFieldsFromLabels,
  usedZones,
  cornersInZone,
  zoneColor,
  type CadKey,
} from '../cad-corners'

describe('cad-corners', () => {
  it('parses Z#.# legends and rejects zone 0', () => {
    expect(parseCornerLegend('Z1.0')).toEqual({ zone: 1, index: 0 })
    expect(parseCornerLegend('z3.12')).toEqual({ zone: 3, index: 12 })
    expect(parseCornerLegend('Z0.1')).toBeNull()
    expect(parseCornerLegend('Enter')).toBeNull()
  })

  it('identifies corners from _z or decal Z#.# legends, not normal switch keys', () => {
    const fromField = new Key()
    applyCornerFields(fromField, 2, 4)
    expect(isCorner(fromField)).toBe(true)

    const fromDecalLegend = new Key()
    fromDecalLegend.decal = true
    fromDecalLegend.labels[4] = 'Z1.0'
    expect(isCorner(fromDecalLegend)).toBe(true)

    const normalSwitchKey = new Key()
    normalSwitchKey.decal = false
    normalSwitchKey.labels[4] = 'Z1.0'
    expect(isCorner(normalSwitchKey)).toBe(false)

    expect(isCorner(new Key())).toBe(false)
  })

  it('hydrates _z/_zi on decal corners without converting normal switch keys', () => {
    const corner = new Key()
    corner.decal = true
    corner.labels[4] = 'Z6.2'

    const normalKey = new Key()
    normalKey.decal = false
    normalKey.labels[4] = 'Z1.0'

    hydrateCorners([corner, normalKey])

    expect((corner as CadKey)._z).toBe(6)
    expect((corner as CadKey)._zi).toBe(2)
    expect(corner.decal).toBe(true)

    expect((normalKey as CadKey)._z).toBeUndefined()
    expect((normalKey as CadKey)._zi).toBeUndefined()
    expect(normalKey.decal).toBe(false)
  })

  it('syncCornerFieldsFromLabels updates _z/_zi on corner markers but ignores normal keys', () => {
    const corner = new Key()
    applyCornerFields(corner, 1, 0)
    corner.color = zoneColor(1)
    corner.labels[4] = 'Z2.5'

    expect(syncCornerFieldsFromLabels(corner)).toBe(true)
    expect((corner as CadKey)._z).toBe(2)
    expect((corner as CadKey)._zi).toBe(5)
    expect(corner.color).toBe(zoneColor(2))

    const normalKey = new Key()
    normalKey.decal = false
    normalKey.labels[4] = 'Z1.0'
    expect(syncCornerFieldsFromLabels(normalKey)).toBe(false)
    expect((normalKey as CadKey)._z).toBeUndefined()
    expect(normalKey.decal).toBe(false)
  })

  it('assigns next index and zone', () => {
    const a = new Key()
    applyCornerFields(a, 1, 0)
    const b = new Key()
    applyCornerFields(b, 1, 2)
    expect(nextCornerIndex([a, b], 1)).toBe(3)
    expect(nextNewZone([a, b])).toBe(2)
    expect(usedZones([a, b])).toEqual([1])
    expect(cornersInZone([a, b], 1)).toBe(2)
    expect(cornersInZone([a, b], 2)).toBe(0)
  })

  it('injects _z/_zi onto compact KLE only for decal Z#.# keys', () => {
    const injected = injectCadCornerProps([
      { name: 'desk' },
      [{ d: true, w: 0.5, h: 0.5 }, 'Z1.0', 'Z1.1', { c: '#cccccc' }, 'Z2.0'],
    ]) as unknown[]
    const row = injected[1] as unknown[]
    expect(row[0]).toMatchObject({ d: true, _z: 1, _zi: 0 })
    expect(row[1]).toBe('Z1.0')
    expect(row[2]).toBe('Z1.1')
    expect(row[3]).toEqual({ c: '#cccccc' })
    expect(row[4]).toBe('Z2.0')
  })

  it('round-trips an optional module name on zone settings', () => {
    const named = getZoneSettings(
      { _zones: { '1': { fillet: 6, offset: 16, shape: 'convex', name: 'Nav block' } } } as never,
      1,
    )
    expect(named.name).toBe('Nav block')
    expect(getZoneSettings({} as never, 1).name).toBeUndefined()
  })

  it('uses a stable palette', () => {
    expect(zoneColor(1)).toBe('#e91e63')
    expect(zoneColor(9)).toBe(zoneColor(1))
    expect(cornerLabel(1, 0)).toBe('Z1.0')
  })

  it('convex hull drops interior points', () => {
    const hull = convexHull([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 5, y: 5 },
    ])
    expect(hull).toHaveLength(4)
    expect(hull.some((p) => p.x === 5 && p.y === 5)).toBe(false)
  })

  it('offsetPolygon grows a square outward', () => {
    const grown = offsetPolygon(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      1,
    )
    const xs = grown.map((p) => p.x)
    const ys = grown.map((p) => p.y)
    expect(Math.min(...xs)).toBeLessThan(0)
    expect(Math.max(...xs)).toBeGreaterThan(10)
    expect(Math.min(...ys)).toBeLessThan(0)
    expect(Math.max(...ys)).toBeGreaterThan(10)
  })

  it('offsetPolygon deduplicates consecutive coincident vertices without a 2x spike', () => {
    const grown = offsetPolygon(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 0 }, // duplicate vertex
        { x: 10, y: 10 },
        { x: 0, y: 10 },
        { x: 0, y: 0 }, // wrap-around duplicate
      ],
      1,
    )
    expect(grown).toHaveLength(4)
    const coords = new Set(grown.map((pt) => `${Math.round(pt.x)},${Math.round(pt.y)}`))
    expect(coords).toEqual(new Set(['-1,-1', '11,-1', '11,11', '-1,11']))
  })

  it('offsetPolygon returns cleanly when deduplication leaves fewer than 3 vertices', () => {
    const grown = offsetPolygon(
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      5,
    )
    expect(grown).toHaveLength(2)
  })

  it('roundedPolygonCommands uses quadratic fillets', () => {
    const cmds = roundedPolygonCommands(
      [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
        { x: 20, y: 20 },
        { x: 0, y: 20 },
      ],
      4,
    )
    expect(cmds.some((c) => c.type === 'quad')).toBe(true)
    expect(cmds[0]?.type).toBe('move')
  })

  it('concaveHull keeps walked-in corners instead of ballooning over them', () => {
    // L-shaped module: (100,100) is the reflex corner of the notch.
    const hull = concaveHull(
      [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
        { x: 200, y: 100 },
        { x: 100, y: 100 },
        { x: 100, y: 200 },
        { x: 0, y: 200 },
      ],
      57.15,
    )
    expect(hull).toHaveLength(6)
    const order = hull.map((p) => `${p.x},${p.y}`)
    expect(order).toEqual(['0,0', '200,0', '200,100', '100,100', '100,200', '0,200'])
  })

  it('buildZoneOutline preserves walked L-shape cutouts', () => {
    const outline = buildZoneOutline(
      [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
        { x: 200, y: 100 },
        { x: 100, y: 100 },
        { x: 100, y: 200 },
        { x: 0, y: 200 },
      ],
      { ...DEFAULT_ZONE_SETTINGS, shape: 'convex', offset: 10, fillet: 0 },
      1,
    )
    // Reflex corner (100,100) offsets into the notch instead of being bridged over.
    expect(outline).toHaveLength(6)
    expect(outline.some((p) => Math.abs(p.x - 110) < 1e-6 && Math.abs(p.y - 110) < 1e-6)).toBe(
      true,
    )
  })

  it('buildZoneOutline path mode preserves walked C-shaped outlines and offsets cleanly outward', () => {
    const cShape = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 20 },
      { x: 20, y: 20 },
      { x: 20, y: 80 },
      { x: 100, y: 80 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ]
    const outline = buildZoneOutline(
      cShape,
      { ...DEFAULT_ZONE_SETTINGS, shape: 'path', offset: 0, fillet: 0 },
      1,
    )
    expect(outline).toEqual(cShape)
    const grown = buildZoneOutline(
      cShape,
      { ...DEFAULT_ZONE_SETTINGS, shape: 'path', offset: 2, fillet: 0 },
      1,
    )
    expect(Math.min(...grown.map((p) => p.x))).toBeCloseTo(-2, 5)
    expect(Math.max(...grown.map((p) => p.x))).toBeCloseTo(102, 5)
    expect(grown[3]!.x).toBeCloseTo(22, 5)
    expect(grown[3]!.y).toBeCloseTo(22, 5)
  })

  it('buildZoneOutline convex mode fixes out-of-order clicked indent corners via larger-area ring', () => {
    const clicked = [
      { x: 35, y: 7.75 },
      { x: 35, y: 3.25 },
      { x: 38.5, y: 3.25 },
      { x: 38.5, y: 7.75 },
      { x: 35.5, y: 5.5 },
    ]
    const outline = buildZoneOutline(
      clicked,
      { ...DEFAULT_ZONE_SETTINGS, shape: 'convex', offset: 0, fillet: 0 },
      1,
    )
    expect(outline).toHaveLength(5)
    const idx = outline.findIndex((p) => p.x === 35.5 && p.y === 5.5)
    const neighbors = new Set([
      `${outline[(idx + 4) % 5]!.x},${outline[(idx + 4) % 5]!.y}`,
      `${outline[(idx + 1) % 5]!.x},${outline[(idx + 1) % 5]!.y}`,
    ])
    expect(neighbors).toEqual(new Set(['35,7.75', '35,3.25']))
  })

  it('buildZoneOutline presses every walked corner of a narrow notch', () => {
    const walked = [
      [0, 0],
      [1, 0],
      [1, 1],
      [3, 1],
      [3, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ].map(([x, y]) => ({ x: (x || 0) * 19.05, y: (y || 0) * 19.05 }))
    const outline = buildZoneOutline(
      walked,
      { ...DEFAULT_ZONE_SETTINGS, shape: 'convex', offset: 0, fillet: 0 },
      1,
    )
    expect(outline.map((p) => `${p.x},${p.y}`)).toEqual(walked.map((p) => `${p.x},${p.y}`))
  })

  it('buildZoneOutline wraps self-crossing walked order', () => {
    const outline = buildZoneOutline(
      [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 10, y: 0 },
        { x: 0, y: 10 },
      ],
      { ...DEFAULT_ZONE_SETTINGS, shape: 'convex', offset: 0, fillet: 0 },
      1,
    )
    expect(outline).toHaveLength(4)
    expect(isSimplePolygon(outline)).toBe(true)
    const coords = new Set(outline.map((pt) => `${pt.x},${pt.y}`))
    expect(coords).toEqual(new Set(['0,0', '10,10', '10,0', '0,10']))
  })

  it('buildZoneOutline uses angular ring ordering when corners lack distinct indices', () => {
    const unordered = [
      { x: 35, y: 7.75 },
      { x: 35, y: 3.25 },
      { x: 38.5, y: 3.25 },
      { x: 38.5, y: 7.75 },
      { x: 35.5, y: 5.5 },
    ]
    const outline = buildZoneOutline(
      unordered,
      { ...DEFAULT_ZONE_SETTINGS, shape: 'convex', offset: 0, fillet: 0 },
      1,
      false,
    )
    expect(outline).toHaveLength(5)
    const mid = outline.findIndex((pt) => pt.x === 35.5 && pt.y === 5.5)
    expect(mid).toBeGreaterThanOrEqual(0)
    const neighbours = new Set([
      `${outline[(mid + outline.length - 1) % outline.length]!.x},${outline[(mid + outline.length - 1) % outline.length]!.y}`,
      `${outline[(mid + 1) % outline.length]!.x},${outline[(mid + 1) % outline.length]!.y}`,
    ])
    expect(neighbours).toEqual(new Set(['35,7.75', '35,3.25']))
  })

  it('buildZoneOutline applies default offset in px', () => {
    const outline = buildZoneOutline(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ],
      DEFAULT_ZONE_SETTINGS,
      1,
    )
    expect(outline.length).toBeGreaterThanOrEqual(4)
    expect(Math.min(...outline.map((p) => p.x))).toBeLessThan(0)
  })

  it('orderRing sorts arbitrary corner points into a perimeter ring', () => {
    const clicked: ({ x: number; y: number } & { zi: number })[] = [
      { x: 35, y: 7.75, zi: 0 },
      { x: 35, y: 3.25, zi: 1 },
      { x: 38.5, y: 3.25, zi: 2 },
      { x: 38.5, y: 7.75, zi: 3 },
      { x: 35.5, y: 5.5, zi: 4 },
    ]
    expect(orderRing(clicked).map((pt) => (pt as (typeof clicked)[number]).zi)).toEqual([
      1, 2, 3, 0, 4,
    ])
  })

  it('buildZoneOutline survives degenerate collinear corners via the hull', () => {
    const clicked = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 0 },
      { x: 7, y: 0 },
    ]
    const outline = buildZoneOutline(
      clicked,
      { ...DEFAULT_ZONE_SETTINGS, shape: 'convex', offset: 0, fillet: 0 },
      1,
    )
    expect(outline.length).toBeGreaterThanOrEqual(2)
    for (const pt of outline) {
      expect(clicked.some((c) => c.x === pt.x && c.y === pt.y)).toBe(true)
      expect(Number.isFinite(pt.x) && Number.isFinite(pt.y)).toBe(true)
    }
  })

  it('offsetPolygon caps needle miters at 2x the offset', () => {
    const grown = offsetPolygon(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0.5, y: 3 },
      ],
      1,
    )
    expect(grown).toHaveLength(3)
    const apex = grown.find((pt) => pt.y > 4)
    expect(apex).toBeDefined()
    expect(apex!.x).toBeCloseTo(0.5, 9)
    expect(apex!.y).toBeCloseTo(5, 9)
    for (const pt of grown) {
      expect(Number.isFinite(pt.x) && Number.isFinite(pt.y)).toBe(true)
    }
  })

  it('offsetPolygon keeps ordinary 90-degree miters sharp', () => {
    const grown = offsetPolygon(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      1,
    )
    expect(grown).toHaveLength(4)
    const coords = new Set(grown.map((pt) => `${pt.x},${pt.y}`))
    expect(coords).toEqual(new Set(['-1,-1', '11,-1', '11,11', '-1,11']))
  })

  it('offsetPolygon treats symmetric dip mouths identically', () => {
    const ring = [
      { x: 20.25, y: 1.0 },
      { x: 21.25, y: 1.5 },
      { x: 22.25, y: 1.0 },
      { x: 22.0, y: 3.25 },
      { x: 22.25, y: 5.25 },
      { x: 20.25, y: 5.25 },
    ]
    const grown = offsetPolygon(ring, 16 / 19.05)
    expect(grown).toHaveLength(6)
    const nearest = (x: number, y: number) =>
      grown.reduce((best, pt) => Math.min(best, Math.hypot(pt.x - x, pt.y - y)), Infinity)
    const left = nearest(20.25, 1.0)
    const right = nearest(22.25, 1.0)
    expect(right / left).toBeGreaterThan(0.9)
    expect(right / left).toBeLessThan(1.1)
  })
})
