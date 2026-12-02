import { describe, it, expect, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { Serial } from '@adamws/kle-serial'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { useKeyboardStore } from '../keyboard'
import { useLayoutEditorSettingsStore } from '../layoutEditorSettings'
import { isCorner } from '@/utils/cad-corners'

/**
 * CAD desk JSON from the KLE CAD fork. kle-serial2 keeps unknown *metadata*
 * (e.g. _zones) and drops unknown *key* fields (_z, _zi). This spec is the
 * baseline for extras we must teach the parser over time — it must not throw.
 */
const cadDeskPath = resolve(__dirname, '../../../public/data/cad-desk.json')

function loadCadDesk(): unknown[] {
  return JSON.parse(readFileSync(cadDeskPath, 'utf-8')) as unknown[]
}

describe('CAD desk extras vs kle-serial2', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('deserializes without throwing', () => {
    const data = loadCadDesk()
    expect(() => Serial.deserialize(data)).not.toThrow()
  })

  it('loads through the keyboard store', () => {
    const store = useKeyboardStore()
    const data = loadCadDesk()
    expect(() => store.loadKLELayout(data)).not.toThrow()
    expect(store.keys.length).toBeGreaterThan(0)
    expect(store.metadata.name).toBe('CAD desk (split islands)')
  })

  it('keeps first-object CAD metadata (_zones)', () => {
    const keyboard = Serial.deserialize(loadCadDesk())
    const zones = (keyboard.meta as { _zones?: Record<string, unknown> })._zones
    expect(zones).toBeTruthy()
    expect(Object.keys(zones || {})).toEqual(['1', '2', '3', '4', '5', '6'])
  })

  it('kle-serial2 deserialize drops per-key _z/_zi', () => {
    const raw = JSON.stringify(loadCadDesk())
    expect(raw).toContain('"_z"')
    expect(raw).toContain('"_zi"')

    const keyboard = Serial.deserialize(loadCadDesk())
    const extrasOnKeys = keyboard.keys.filter((key) => {
      const rec = key as unknown as Record<string, unknown>
      return rec._z != null || rec._zi != null
    })
    expect(extrasOnKeys).toHaveLength(0)
  })

  it('store hydrates _z/_zi from Z#.# legends after load', () => {
    const store = useKeyboardStore()
    store.loadKLELayout(loadCadDesk())

    const extrasOnKeys = store.keys.filter((key) => {
      const rec = key as unknown as Record<string, unknown>
      return rec._z != null
    })
    expect(extrasOnKeys.length).toBeGreaterThan(0)
  })

  it('keeps corner decals and Z#.# legends so keys still render', () => {
    const store = useKeyboardStore()
    store.loadKLELayout(loadCadDesk())

    const decals = store.keys.filter((key) => key.decal)
    expect(decals.length).toBeGreaterThan(0)

    const cornerLegends = store.keys.filter((key) =>
      key.labels.some((label) => /^Z\d+\.\d+$/i.test(String(label || ''))),
    )
    expect(cornerLegends.length).toBeGreaterThan(0)
  })

  it('compact re-serialize injects _z/_zi next to Z#.# legends', () => {
    const store = useKeyboardStore()
    store.loadKLELayout(loadCadDesk())
    const compact = JSON.stringify(store.getSerializedData('kle'))
    expect(compact).toContain('"_z"')
    expect(compact).toContain('"_zi"')
    expect(compact).toContain('_zones')
  })

  it('excludes corner markers from selectAll, deleteKeys auto-select, and deselects them when hidden', async () => {
    const store = useKeyboardStore()
    const settings = useLayoutEditorSettingsStore()
    settings.showCornerMarkers = true
    store.clearLayout()
    store.addKey()
    store.addCorner(1)
    store.addKey()

    const [k1, corner, k2] = store.keys
    expect(isCorner(corner)).toBe(true)

    // Select corner, then hide markers -> corner is deselected
    store.selectKey(corner!)
    expect(store.selectedKeys).toEqual([corner])
    settings.showCornerMarkers = false
    await nextTick()
    expect(store.selectedKeys).toEqual([])

    // Ctrl+A while markers are hidden only selects regular keys
    store.selectAll()
    expect(store.selectedKeys).toEqual([k1, k2])

    // Deleting k1 auto-selects k2, skipping the hidden corner at index 0
    store.selectKey(k1!)
    store.deleteKeys()
    expect(store.selectedKeys).toEqual([k2])
    expect(store.keys.includes(corner!)).toBe(true)
  })

  it('prunes orphaned _zones metadata when a module loses its last corner', () => {
    const store = useKeyboardStore()
    store.clearLayout()
    store.addCorner(1)
    store.addCorner(2)
    store.updateZoneSetting(1, { name: 'Left' })
    store.updateZoneSetting(2, { name: 'Right' })

    const zone2Corner = store.keys.find((k) => (k as { _z?: number })._z === 2)!
    store.selectKey(zone2Corner)
    store.deleteKeys()

    const zones = (store.metadata as { _zones?: Record<string, unknown> })._zones
    expect(zones).toBeDefined()
    expect(Object.keys(zones || {})).toEqual(['1'])

    const zone1Corner = store.keys.find((k) => (k as { _z?: number })._z === 1)!
    store.selectKey(zone1Corner)
    store.deleteKeys()

    expect((store.metadata as { _zones?: Record<string, unknown> })._zones).toBeUndefined()
  })

  it('preserves _z and assigns fresh nextCornerIndex when pasting copied corners', () => {
    const store = useKeyboardStore()
    store.clearLayout()
    store.addCorner(3)
    store.addCorner(3)
    expect(store.keys).toHaveLength(2)

    const copiedPayload = JSON.stringify(store.getSerializedData('kle'))
    const ok = store.handleSystemClipboardData(copiedPayload)
    expect(ok).toBe(true)
    expect(store.keys).toHaveLength(4)

    const indices = store.keys
      .filter((k) => (k as { _z?: number })._z === 3)
      .map((k) => (k as { _zi?: number })._zi)
      .sort((a, b) => (a ?? 0) - (b ?? 0))
    expect(indices).toEqual([0, 1, 2, 3])
    expect(store.keys[2]!.labels[4]).toBe('Z3.2')
    expect(store.keys[3]!.labels[4]).toBe('Z3.3')
  })
})
