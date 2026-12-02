import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ModulesPanel from '../ModulesPanel.vue'
import { useKeyboardStore } from '@/stores/keyboard'
import { DEFAULT_ZONE_SETTINGS, getZoneSettings } from '@/utils/cad-corners'

describe('ModulesPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows empty copy when there are no corners', () => {
    const wrapper = mount(ModulesPanel, { global: { plugins: [createPinia()] } })
    expect(wrapper.text()).toContain('No modules yet')
  })

  it('lists Module N after Add Corner and wires label ids to inputs', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useKeyboardStore()
    store.clearLayout()
    store.addCorner(1)

    const wrapper = mount(ModulesPanel, { global: { plugins: [pinia] } })
    expect(wrapper.text()).toContain('Module 1')
    expect(wrapper.text()).toContain('1 corner')
    expect(wrapper.find('label[for="module-offset-1"]').exists()).toBe(true)
    expect(wrapper.find('input#module-offset-1').exists()).toBe(true)
    expect(wrapper.find('label[for="module-fillet-1"]').exists()).toBe(true)
    expect(wrapper.find('input#module-fillet-1').exists()).toBe(true)
  })

  it('does not mutate metadata or mark a clean layout dirty on mount', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useKeyboardStore()
    // Load a layout with a corner marker but no _zones metadata entry
    store.loadKLELayout([[{ d: true, w: 0.5, h: 0.5 }, 'Z1.0']])
    expect(store.dirty).toBe(false)
    expect((store.metadata as { _zones?: unknown })._zones).toBeUndefined()

    mount(ModulesPanel, { global: { plugins: [pinia] } })

    expect(store.dirty).toBe(false)
    expect((store.metadata as { _zones?: unknown })._zones).toBeUndefined()
  })

  it('writes the module name into _zones JSON', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useKeyboardStore()
    store.clearLayout()
    store.addCorner(2)
    store.updateZoneSetting(2, { name: 'Left alphas' })

    const compact = JSON.stringify(store.getSerializedData('kle'))
    expect(compact).toContain('_zones')
    expect(compact).toContain('Left alphas')
  })

  it('restores safe defaults when Offset or Rounding inputs are cleared', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useKeyboardStore()
    store.clearLayout()
    store.addCorner(1)
    store.updateZoneSetting(1, { offset: 22, fillet: 8 })

    const wrapper = mount(ModulesPanel, { global: { plugins: [pinia] } })
    const offsetInput = wrapper.find('input#module-offset-1')
    await offsetInput.setValue('')
    await offsetInput.trigger('change')
    expect(getZoneSettings(store.metadata, 1).offset).toBe(DEFAULT_ZONE_SETTINGS.offset)

    const filletInput = wrapper.find('input#module-fillet-1')
    await filletInput.setValue('')
    await filletInput.trigger('change')
    expect(getZoneSettings(store.metadata, 1).fillet).toBe(0)
  })

  it('previews offset changes without creating undo entries until commit', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useKeyboardStore()
    await flushPromises()
    store.clearLayout()
    store.addCorner(1)
    const historyBefore = store.history.length

    const wrapper = mount(ModulesPanel, { global: { plugins: [pinia] } })
    const offsetInput = wrapper.find('input#module-offset-1')

    // Live typing updates preview without adding an undo entry
    ;(offsetInput.element as HTMLInputElement).value = '20'
    await offsetInput.trigger('input')
    expect(getZoneSettings(store.metadata, 1).offset).toBe(20)
    expect(store.history.length).toBe(historyBefore)

    // Committing (blur/change) records a single undo snapshot
    await offsetInput.trigger('change')
    expect(store.history.length).toBe(historyBefore + 1)
  })
})
