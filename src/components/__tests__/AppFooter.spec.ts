import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AppFooter from '../AppFooter.vue'

const aboutHtml = () => readFileSync(join(process.cwd(), 'public/about.html'), 'utf-8')

describe('AppFooter', () => {
  it('shows KLE-CAD branding and MIT attribution to kle-ng', () => {
    const wrapper = mount(AppFooter)
    expect(wrapper.text()).toContain('KLE-CAD')
    expect(wrapper.text()).not.toContain('Keyboard Layout Editor NG')
    const upstream = wrapper.find('a[href="https://github.com/adamws/kle-ng"]')
    expect(upstream.exists()).toBe(true)
    expect(wrapper.text()).toContain('(MIT)')
  })

  it('links to the project repository and standalone explainer page via BASE_URL', () => {
    const wrapper = mount(AppFooter)
    expect(wrapper.find('a[href="https://github.com/Avaviel/kle-cad"]').exists()).toBe(true)
    expect(wrapper.find('a[href*="/releases/tag/"]').exists()).toBe(false)

    const link = wrapper.find('[data-testid="footer-how-it-works"]')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toBe(`${import.meta.env.BASE_URL}about.html`)
    expect(link.text()).toContain('How it works')
  })

  it('sets rel="noopener noreferrer" on all target="_blank" links', () => {
    const wrapper = mount(AppFooter)
    const blankLinks = wrapper.findAll('a[target="_blank"]')
    expect(blankLinks.length).toBeGreaterThan(0)
    for (const link of blankLinks) {
      expect(link.attributes('rel')).toBe('noopener noreferrer')
    }
  })

  it('explainer page covers KLE-CAD, YACB, CAD/3D print workflow, and links safely', () => {
    const html = aboutHtml()
    expect(html).toContain('https://avaviel.com/kle-cad')
    expect(html).toContain('https://avaviel.com/yacb')
    expect(html).toContain('https://youtube.com/@avaviel')
    expect(html).toContain('https://avaviel.github.io/kle-cad')
    expect(html).toContain('https://avaviel.github.io/yacb')
    expect(html).toContain('KLE-CAD')
    expect(html).toContain('YACB')
    expect(html).not.toContain('bosses, back-cut, hotswap')
  })
})
