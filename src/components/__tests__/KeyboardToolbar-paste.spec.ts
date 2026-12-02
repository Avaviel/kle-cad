import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import KeyboardToolbar from '../KeyboardToolbar.vue'
import { toast } from '@/composables/useToast'

// Stores are mocked so this spec does not depend on browser storage; it only
// asserts the paste button's clipboard handling.
const loadKLELayout = vi.fn()
const loadKeyboard = vi.fn()

vi.mock('@/stores/keyboard', () => ({
  KeyboardMetadata: class KeyboardMetadata {
    name = ''
  },
  useKeyboardStore: () => ({ loadKLELayout, loadKeyboard, metadata: {} }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ isSignedIn: false }),
}))

vi.mock('@/stores/short-links', () => ({
  useShortLinksStore: () => ({ busy: false }),
}))

vi.mock('@/composables/useToast', () => ({
  toast: {
    showError: vi.fn(),
    showSuccess: vi.fn(),
    showInfo: vi.fn(),
    removeToast: vi.fn(),
  },
}))

vi.mock('@/composables/useKeyboardExport', () => ({
  useKeyboardExport: () => ({
    canExportVia: false,
    canExportQmk: false,
    downloadJson: vi.fn(),
    downloadKleInternalJson: vi.fn(),
    downloadViaJson: vi.fn(),
    downloadQmkJson: vi.fn(),
    exportToErgogenWebGui: vi.fn(),
    exportToZmkWizard: vi.fn(),
    downloadPng: vi.fn(),
    downloadHtmlFile: vi.fn(),
    downloadSvgFile: vi.fn(),
  }),
}))

vi.mock('@/composables/useKeyboardImport', () => ({
  useKeyboardImport: () => ({
    triggerFileUpload: vi.fn(),
    handleFileUpload: vi.fn(),
  }),
}))

const MODAL_STUBS = {
  UrlImportModal: true,
  QmkImportModal: true,
  ViaImportModal: true,
  MyLayoutsModal: true,
  ShortLinkConfirmModal: true,
}

describe('KeyboardToolbar paste', () => {
  const mountToolbar = () => mount(KeyboardToolbar, { global: { stubs: MODAL_STUBS } })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('explains a browser-blocked clipboard read', async () => {
    const denied = new DOMException('Clipboard read was blocked', 'NotAllowedError')
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(), readText: vi.fn().mockRejectedValue(denied) },
      configurable: true,
    })

    await mountToolbar().find('[data-testid="button-paste-layout"]').trigger('click')
    await flushPromises()

    expect(toast.showError).toHaveBeenCalledWith(
      'Browser blocked clipboard access. Paste into the JSON panel instead.',
      'Paste failed',
    )
    expect(loadKLELayout).not.toHaveBeenCalled()
    expect(loadKeyboard).not.toHaveBeenCalled()
  })

  it('loads pasted KLE JSON through the store', async () => {
    const layout = [{ name: 'Pasted layout' }, ['New']]
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(), readText: vi.fn().mockResolvedValue(JSON.stringify(layout)) },
      configurable: true,
    })

    await mountToolbar().find('[data-testid="button-paste-layout"]').trigger('click')
    await flushPromises()

    expect(loadKLELayout).toHaveBeenCalledTimes(1)
    expect(toast.showSuccess).toHaveBeenCalledWith(
      'Layout JSON pasted',
      'Pasted',
      expect.objectContaining({ duration: 2000 }),
    )
  })

  it('handles internal KLE JSON with missing meta safely', async () => {
    const layout = { keys: [{ x: 0, y: 0, width: 1, height: 1, labels: ['A'] }] }
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(), readText: vi.fn().mockResolvedValue(JSON.stringify(layout)) },
      configurable: true,
    })

    await mountToolbar().find('[data-testid="button-paste-layout"]').trigger('click')
    await flushPromises()

    expect(loadKeyboard).toHaveBeenCalledTimes(1)
    const arg = loadKeyboard.mock.calls[0]![0]
    expect(arg.meta).toBeDefined()
    expect(arg.keys).toHaveLength(1)
    expect(toast.showSuccess).toHaveBeenCalledWith(
      'Layout JSON pasted',
      'Pasted',
      expect.objectContaining({ duration: 2000 }),
    )
  })

  it('handles QMK JSON pasted from clipboard', async () => {
    const qmkLayout = {
      keyboard_name: 'Test QMK',
      layouts: {
        LAYOUT: {
          layout: [{ matrix: [0, 0], x: 0, y: 0 }],
        },
      },
    }
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(), readText: vi.fn().mockResolvedValue(JSON.stringify(qmkLayout)) },
      configurable: true,
    })

    await mountToolbar().find('[data-testid="button-paste-layout"]').trigger('click')
    await flushPromises()

    expect(loadKeyboard).toHaveBeenCalledTimes(1)
    expect(toast.showSuccess).toHaveBeenCalledWith(
      'Layout JSON pasted',
      'Pasted',
      expect.objectContaining({ duration: 2000 }),
    )
  })

  it('surfaces string exceptions thrown by kle-serial2', async () => {
    loadKLELayout.mockImplementationOnce(() => {
      throw 'Error: layout must be an array'
    })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(), readText: vi.fn().mockResolvedValue('{"unexpected":true}') },
      configurable: true,
    })

    await mountToolbar().find('[data-testid="button-paste-layout"]').trigger('click')
    await flushPromises()

    expect(toast.showError).toHaveBeenCalledWith('Error: layout must be an array', 'Paste failed')
  })
})
