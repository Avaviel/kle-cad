import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import KeyboardToolbar from '../KeyboardToolbar.vue'
import { toast } from '@/composables/useToast'

// Stores are mocked so this spec does not depend on browser storage; it only
// asserts the companion-link and copy-fallback behavior of the toolbar.
vi.mock('@/stores/keyboard', () => ({
  KeyboardMetadata: class KeyboardMetadata {},
  useKeyboardStore: () => ({ getSerializedData: () => [{ name: 'yacb-probe' }] }),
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

describe('KeyboardToolbar YACB link', () => {
  const mountToolbar = () => mount(KeyboardToolbar, { global: { stubs: MODAL_STUBS } })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('links to YACB in a new tab with clear tooltip', () => {
    const link = mountToolbar().find('[data-testid="link-yakb-cad"]')
    expect(link.exists()).toBe(true)
    expect(link.element.tagName).toBe('A')
    expect(link.attributes('href')).toBe('https://avaviel.com/yacb')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toContain('noopener')
    expect(link.attributes('title')).toBe('Copy layout JSON and open YACB')
    expect(link.text()).toContain('Send to YACB')
  })

  it('copies the layout and opens YACB synchronously on click', async () => {
    let resolveClipboard!: () => void
    const writeText = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveClipboard = resolve
        }),
    )
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    await mountToolbar().find('[data-testid="link-yakb-cad"]').trigger('click')

    // window.open must fire synchronously before the clipboard promise resolves
    expect(openSpy).toHaveBeenCalledWith(
      'https://avaviel.com/yacb',
      '_blank',
      'noopener,noreferrer',
    )
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText.mock.calls[0]![0]).toContain('yacb-probe')

    resolveClipboard()
    await flushPromises()

    expect(toast.showSuccess).toHaveBeenCalledWith(
      'Layout copied. Paste it in YACB.',
      'Copied',
      expect.any(Object),
    )
    openSpy.mockRestore()
  })

  it('still opens YACB and notifies user when clipboard write is blocked', async () => {
    const blocked = new DOMException('Clipboard write blocked', 'NotAllowedError')
    const writeText = vi.fn().mockRejectedValue(blocked)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const execCommand = vi.fn().mockReturnValue(false)
    Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    await mountToolbar().find('[data-testid="link-yakb-cad"]').trigger('click')
    await flushPromises()

    expect(openSpy).toHaveBeenCalledWith(
      'https://avaviel.com/yacb',
      '_blank',
      'noopener,noreferrer',
    )
    expect(toast.showInfo).toHaveBeenCalledWith(
      'Opened YACB. Copy the layout from the JSON panel if clipboard was blocked.',
      'Opened YACB',
      expect.any(Object),
    )
    expect(toast.showError).not.toHaveBeenCalled()
    openSpy.mockRestore()
  })

  it('does not dump raw JSON into a toast when Copy clipboard fails', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
    })

    await mountToolbar().find('[data-testid="button-copy-layout"]').trigger('click')
    await flushPromises()

    expect(toast.showInfo).not.toHaveBeenCalled()
    expect(toast.showError).toHaveBeenCalledWith(
      'Clipboard access was blocked. Copy the layout from the JSON panel instead.',
      'Copy failed',
    )
  })

  it('sits left of Copy in the layout clipboard group', () => {
    const group = mountToolbar().find('.layout-clipboard-group')
    const buttons = group.findAll('.btn')
    expect(buttons.length).toBeGreaterThanOrEqual(3)
    expect(buttons[0]!.attributes('data-testid')).toBe('link-yakb-cad')
    expect(buttons[1]!.attributes('data-testid')).toBe('button-copy-layout')
    expect(buttons[2]!.attributes('data-testid')).toBe('button-paste-layout')
  })
})
