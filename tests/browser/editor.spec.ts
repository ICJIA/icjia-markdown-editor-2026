import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openEditorWith, seedDraft, storedDraft } from './helpers'
import { tourConfig } from '../../app/config/tour'

const WCAG_AAA = ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag21aaa', 'wcag22aa', 'best-practice']
const DRAFT = '# My irreplaceable report\n\nSix hours of work.\n'

test.describe('the render worker', () => {
  test('the outline and the heading check come from the same render as the preview', async ({ page }) => {
    await openEditorWith(page, '# Report\n\n### Skipped a level\n\n## Results\n')
    await expect(page.locator('.preview-content h1')).toHaveText('Report')
    await expect(page.locator('.outline-text')).toContainText('3 headings')
    await expect(page.locator('.issues-text')).toContainText('1')
  })

  test('typing updates the preview', async ({ page }) => {
    await openEditorWith(page, '# Before\n')
    await expect(page.locator('.preview-content h1')).toHaveText('Before')
    await page.locator('.cm-content').click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('# After')
    await expect(page.locator('.preview-content h1')).toHaveText('After')
  })

  test('a document that renders to more than the preview can show pauses it, and the page stays responsive', async ({ page }) => {
    // 30,000 inline formulas: 120 KB of markdown, more than 10 MB of KaTeX
    // markup. On the main thread this froze the tab for seconds, and auto-save
    // brought it back on every reload.
    await seedDraft(page, '$x$ '.repeat(30_000))
    await page.goto('/')

    // While the worker grinds, the main thread must keep answering promptly.
    await page.locator('.cm-content').waitFor()
    let slowest = 0
    const deadline = Date.now() + 4000
    while (Date.now() < deadline) {
      const started = Date.now()
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))))
      slowest = Math.max(slowest, Date.now() - started)
      if (await page.locator('.preview-paused').isVisible()) break
    }
    expect(slowest).toBeLessThan(1000)

    await expect(page.locator('.preview-paused')).toContainText('Preview paused', { timeout: 30_000 })
    await expect(page.locator('.preview-paused')).toContainText('Your text is safe')
    const { violations } = await new AxeBuilder({ page }).include('.preview-paused').withTags(WCAG_AAA).analyze()
    expect(violations.map(v => v.id)).toEqual([])

    // The editor still works, and the preview comes back when the document shrinks.
    await page.locator('.cm-content').click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('# Small again')
    await expect(page.locator('.preview-content h1')).toHaveText('Small again', { timeout: 30_000 })
    await expect(page.locator('.preview-paused')).toHaveCount(0)
  })
})

test.describe('the saved draft', () => {
  test('survives "Display Markdown Tutorial" and the reload the dialog recommends', async ({ page }) => {
    await openEditorWith(page, DRAFT)
    await expect(page.locator('.preview-content h1')).toHaveText('My irreplaceable report')

    page.on('dialog', dialog => dialog.accept())
    await page.locator('[data-tour="reset"]').click()
    await expect(page.locator('.preview-content h2').first()).toContainText('Welcome')

    // Longer than the two-second save that used to overwrite the draft.
    await page.waitForTimeout(3500)
    expect(await storedDraft(page)).toBe(DRAFT)

    // The reload fires beforeunload, which used to save the tutorial as well.
    await page.reload()
    await expect(page.locator('.preview-content h1')).toHaveText('My irreplaceable report')
  })

  test('is saved once the author edits', async ({ page }) => {
    await openEditorWith(page, DRAFT)
    await page.locator('.cm-content').click()
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.type('More.')
    await expect.poll(() => storedDraft(page), { timeout: 8000 }).toContain('More.')
  })
})

test.describe('the previous draft', () => {
  const OTHER = '# Some other file\n'

  async function openFile(page: Page, text: string): Promise<void> {
    await page.locator('.cm-content').click()
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.keyboard.press('ControlOrMeta+o'),
    ])
    await chooser.setFiles({ name: 'other.md', mimeType: 'text/markdown', buffer: Buffer.from(text) })
  }

  test('can be brought back after opening a file, even after a reload, and swaps rather than discards', async ({ page }) => {
    await openEditorWith(page, DRAFT)
    const restore = page.getByRole('button', { name: /^Previous draft/ })
    await expect(page.locator('.preview-content h1')).toHaveText('My irreplaceable report')
    await expect(restore).toHaveCount(0)

    await openFile(page, OTHER)
    await expect.poll(() => storedDraft(page), { timeout: 8000 }).toBe(OTHER)
    await page.reload()
    await expect(page.locator('.preview-content h1')).toHaveText('Some other file')

    await restore.click()
    await expect(page.locator('.preview-content h1')).toHaveText('My irreplaceable report')
    await expect.poll(() => storedDraft(page), { timeout: 8000 }).toBe(DRAFT)

    await restore.click()
    await expect(page.locator('.preview-content h1')).toHaveText('Some other file')
  })

  test('can be brought back after the tutorial and "Start Editing"', async ({ page }) => {
    await openEditorWith(page, DRAFT)
    await page.locator('.cm-content').click()
    await page.keyboard.press('ControlOrMeta+End')
    // Not yet saved when the tutorial replaces it.
    await page.keyboard.type('Last words.')
    page.on('dialog', dialog => dialog.accept())
    await page.locator('[data-tour="reset"]').click()
    // The welcome dialog reopens over the page.
    await page.locator('.welcome-header').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('.start-editing-button').click()
    await expect.poll(() => storedDraft(page), { timeout: 8000 }).toContain('Enter your markdown here.')

    await page.getByRole('button', { name: /^Previous draft/ }).click()
    await expect.poll(() => storedDraft(page), { timeout: 8000 }).toBe(`${DRAFT}Last words.`)
  })

  /** Makes writes to the matching storage keys fail, as a full quota does. */
  async function fillStorage(page: Page, keyPart: string): Promise<void> {
    await page.evaluate((keyPart) => {
      const original = Storage.prototype.setItem
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key.includes(keyPart)) throw new DOMException('full', 'QuotaExceededError')
        original.call(this, key, value)
      }
    }, keyPart)
  }

  for (const action of ['opening a file', 'showing the tutorial']) {
    test(`asks first when the browser has no room to keep it: ${action}`, async ({ page }) => {
      await openEditorWith(page, DRAFT)
      await fillStorage(page, 'icjia-markdown-editor')
      let asked = ''
      page.on('dialog', (dialog) => {
        if (dialog.message().startsWith('Reset')) return dialog.accept()
        asked = dialog.message()
        return dialog.dismiss()
      })
      if (action === 'opening a file') await openFile(page, OTHER)
      else await page.locator('[data-tour="reset"]').click()
      await expect.poll(() => asked).toContain('could not be kept')
      await expect(page.locator('.preview-content h1')).toHaveText('My irreplaceable report')
    })
  }

  test('is in storage as the saved draft the moment it is restored', async ({ page }) => {
    await openEditorWith(page, DRAFT)
    await openFile(page, OTHER)
    // Read in the same task as the click, before auto-save can have run.
    const saved = await page.evaluate(async () => {
      const button = () => document.querySelector<HTMLElement>('[aria-label^="Previous draft"]')
      while (!button()) await new Promise(resolve => setTimeout(resolve, 20))
      button()!.click()
      return JSON.parse(localStorage.getItem('icjia-markdown-editor-autosave')!).content
    })
    expect(saved).toBe(DRAFT)
  })

  test('shows up in another open tab', async ({ page, context }) => {
    await openEditorWith(page, DRAFT)
    const other = await context.newPage()
    await other.goto('/')
    await other.locator('.preview-content h1').waitFor()
    await openFile(page, OTHER)
    await expect(other.getByRole('button', { name: /^Previous draft/ })).toHaveCount(1)
    // The other tab follows the save, and can bring the draft back itself.
    await expect(other.locator('.preview-content h1')).toHaveText('Some other file', { timeout: 8000 })
    await other.getByRole('button', { name: /^Previous draft/ }).click()
    await expect(other.locator('.preview-content h1')).toHaveText('My irreplaceable report')
  })

  test('is deleted along with the draft in recovery mode', async ({ page }) => {
    await openEditorWith(page, DRAFT)
    await openFile(page, OTHER)
    await expect.poll(() => storedDraft(page), { timeout: 8000 }).toBe(OTHER)
    await page.goto('/?recover')
    page.on('dialog', dialog => dialog.accept())
    await page.getByRole('button', { name: 'Delete the draft' }).click()
    await expect(page.locator('.recovery')).toHaveCount(0)
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('irreplaceable')
  })

  for (const width of [375, 768, 1024, 1280, 1440]) {
    test(`button fits the status bar at ${width}px, with no axe-core violations at AAA`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await openEditorWith(page, DRAFT)
      await openFile(page, OTHER)
      await page.getByRole('button', { name: /^Previous draft/ }).waitFor()
      const overflow = await page.locator('.status-bar').evaluate(bar => bar.scrollWidth - bar.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      const { violations } = await new AxeBuilder({ page }).include('.status-bar').withTags(WCAG_AAA).analyze()
      expect(violations.map(v => v.id)).toEqual([])
    })
  }
})

test('bold is a toggle, from the toolbar and from the keyboard', async ({ page }) => {
  await openEditorWith(page, 'word')
  await page.locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+A')
  const bold = page.getByRole('button', { name: /^Bold/ })
  await bold.click()
  await expect(page.locator('.cm-content')).toHaveText('**word**')
  await bold.click()
  await expect(page.locator('.cm-content')).toHaveText('word')
  await page.keyboard.press('ControlOrMeta+b')
  await expect(page.locator('.cm-content')).toHaveText('**word**')
  await page.keyboard.press('ControlOrMeta+b')
  await expect(page.locator('.cm-content')).toHaveText('word')
})

test.describe('recovery mode', () => {
  test('opens the editor without opening, rendering or overwriting the draft', async ({ page }) => {
    await seedDraft(page, DRAFT)
    await page.goto('/?recover')

    await expect(page.locator('.recovery')).toContainText('Recovery mode')
    await expect(page.locator('.recovery')).toContainText('7 words, 46 bytes')
    // The tutorial is showing, not the draft.
    await expect(page.locator('.preview-content h2').first()).toContainText('Welcome')
    await expect(page.locator('.preview-content')).not.toContainText('irreplaceable')

    // Editing in recovery mode must not touch the stored draft.
    await page.locator('.start-editing-overlay button').click()
    await page.locator('.cm-content').click()
    await page.keyboard.type('scratch text')
    await page.waitForTimeout(3500)
    expect(await storedDraft(page)).toBe(DRAFT)
  })

  test('downloads the draft exactly as stored', async ({ page }) => {
    await seedDraft(page, DRAFT)
    await page.goto('/?recover')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download the draft' }).click(),
    ])
    expect(download.suggestedFilename()).toBe('recovered-draft.md')
    expect(readFileSync(await download.path(), 'utf8')).toBe(DRAFT)
  })

  test('hands the draft back to the editor on request', async ({ page }) => {
    await seedDraft(page, DRAFT)
    await page.goto('/?recover')
    await page.getByRole('button', { name: 'Open it in the editor' }).click()
    await expect(page.locator('.preview-content h1')).toHaveText('My irreplaceable report')
    await expect(page.locator('.recovery')).toHaveCount(0)
  })

  test('the banner has no axe-core violations at AAA', async ({ page }) => {
    await seedDraft(page, DRAFT)
    await page.goto('/?recover')
    await page.locator('.recovery').waitFor()
    const { violations } = await new AxeBuilder({ page }).include('.recovery').withTags(WCAG_AAA).analyze()
    expect(violations.map(v => v.id)).toEqual([])
  })

  test('says so when there is no draft', async ({ page }) => {
    await seedDraft(page, null)
    await page.goto('/?recover')
    await expect(page.locator('.recovery')).toContainText('There is no saved draft')
  })
})

test.describe('HTML export', () => {
  test('carries its own policy, runs no script, and is readable', async ({ page, context }, testInfo) => {
    await openEditorWith(page, [
      '# Quarterly report',
      '',
      'Arrests fell **12%**.',
      '',
      '<img src="/missing.png" onerror="document.title = \'pwned\'">',
      '',
    ].join('\n'))
    await expect(page.locator('.preview-content h1')).toHaveText('Quarterly report')

    await page.getByRole('button', { name: 'Download HTML' }).first().click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[role="dialog"] button').last().click(),
    ])
    // Saved under a real .html name: the browser decides how to open a local
    // file from its extension, and the temporary download path has none.
    const path = testInfo.outputPath('exported-report.html')
    await download.saveAs(path)
    const html = readFileSync(path, 'utf8')

    expect(html).toMatch(/<meta http-equiv="Content-Security-Policy" content="script-src 'none'/)
    expect(html).toContain('<title>Quarterly report</title>')
    expect(html).not.toContain('onerror')
    expect(html).not.toMatch(/<script/i)

    // Open the file the way a recipient would.
    const exported = await context.newPage()
    await exported.goto(`file://${path}`)
    await expect(exported.locator('h1')).toHaveText('Quarterly report')
    expect(await exported.title()).toBe('Quarterly report')

    const colours = await exported.evaluate(() => {
      const body = getComputedStyle(document.body)
      return { background: body.backgroundColor, text: body.color }
    })
    // 1.8.0 to 1.9.3 shipped light text on a transparent (white) page.
    expect(colours.background).toBe('rgb(13, 17, 23)')
    expect(colours.text).not.toBe(colours.background)
  })
})

test('the block quote shortcut works, and the tour and toolbar do not teach Cmd+Q', async ({ page }) => {
  await openEditorWith(page, 'Quoted\n')
  await page.locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+Home')
  await page.keyboard.press('ControlOrMeta+Shift+Digit9')
  await expect(page.locator('.preview-content blockquote')).toHaveText('Quoted')
  await expect(page.getByRole('button', { name: /^Block quote/ })).toHaveAccessibleName(/\+9\)$/)
  const quote = tourConfig.steps.flatMap(step => step.shortcuts ?? []).find(({ label }) => label === 'Quote')
  expect(quote).toMatchObject({ mac: ['⌘', '⇧', '9'], win: ['Ctrl', 'Shift', '9'] })
})

test.describe('a file that cannot be opened', () => {
  for (const scheme of ['dark', 'light']) {
    test(`over 10 MB says so on screen until it is closed (${scheme})`, async ({ page }) => {
      await page.addInitScript(mode => localStorage.setItem('nuxt-color-mode', mode), scheme)
      await openEditorWith(page, DRAFT)
      await page.locator('.cm-content').click()
      async function open(name: string, buffer: Buffer): Promise<void> {
        const [chooser] = await Promise.all([
          page.waitForEvent('filechooser'),
          page.keyboard.press('ControlOrMeta+o'),
        ])
        await chooser.setFiles({ name, mimeType: 'text/markdown', buffer })
      }
      await open('huge.md', Buffer.alloc(10 * 1024 * 1024 + 1, 'a'))

      const message = page.locator('.file-error')
      await expect(message).toContainText('This file is too large to open')
      await expect(message).toContainText('huge.md is 10.1 MB, and the limit is 10 MB.')
      await expect(page.locator('html')).toHaveClass(new RegExp(scheme))
      await expect(page.locator('.preview-content h1')).toHaveText('My irreplaceable report')

      // Being in the page is not enough: it has to be on screen, at phone width too.
      await page.setViewportSize({ width: 375, height: 700 })
      await expect(message).toBeInViewport({ ratio: 1 })
      await page.setViewportSize({ width: 1280, height: 720 })
      await expect(message).toBeInViewport({ ratio: 1 })
      await expect(message.getByRole('alert')).toBeVisible()
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AAA).analyze()
      expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.html).join(' ')}`)).toEqual([])

      // A second failure replaces the message.
      await open('second.md', Buffer.alloc(11 * 1024 * 1024, 'a'))
      await expect(message).toHaveCount(1)
      await expect(message).toContainText('second.md is 11.0 MB')

      await message.getByRole('button', { name: 'Close' }).click()
      await expect(message).toHaveCount(0)
      await expect(page.locator('.cm-content')).toBeFocused()

      // Opening a file that does fit clears the message too.
      await open('huge.md', Buffer.alloc(11 * 1024 * 1024, 'a'))
      await expect(message).toHaveCount(1)
      await open('fits.md', Buffer.from('# It fits'))
      await expect(page.locator('.preview-content h1')).toHaveText('It fits')
      await expect(message).toHaveCount(0)
    })
  }

  test('a file the browser cannot read says so on screen', async ({ page }) => {
    await page.addInitScript(() => {
      File.prototype.text = () => Promise.reject(new DOMException('gone', 'NotFoundError'))
    })
    await openEditorWith(page, DRAFT)
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: /^Upload|^Open/ }).first().click(),
    ])
    await chooser.setFiles({ name: 'moved.md', mimeType: 'text/markdown', buffer: Buffer.from('# Moved') })
    const message = page.locator('.file-error')
    await expect(message).toContainText('This file could not be read')
    await expect(page.locator('.preview-content h1')).toHaveText('My irreplaceable report')

    // Cancelling the next picker chooses nothing, so the message stays.
    await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('ControlOrMeta+o')])
    await page.locator('input[type="file"]').dispatchEvent('cancel')
    await expect(page.locator('input[type="file"]')).toHaveCount(0)
    await expect(message).toBeVisible()

    // In preview-only view the editor is hidden and cannot take the focus back.
    const viewMode = page.locator('[data-tour="view-mode"]')
    await viewMode.click()
    await viewMode.click()
    await expect(page.locator('.cm-content')).toBeHidden()
    await message.getByRole('button', { name: 'Close' }).click()
    await expect(viewMode).toBeFocused()
  })
})

test.describe('the guided tour opens only when it is asked for', () => {
  const welcome = '.welcome-dialog'
  // tourConfig.autoStartDelay is how long an automatic start would take.
  const pastAnyAutoStart = tourConfig.autoStartDelay + 1500

  test('a first visit opens on the editor, with nothing in front of it', async ({ page }) => {
    await page.goto('/')
    await page.locator('.preview-content').waitFor()
    await page.waitForTimeout(pastAnyAutoStart)
    await expect(page.locator(welcome)).toHaveCount(0)
    await expect(page.locator('main')).not.toHaveAttribute('inert')
    await expect(page.locator('[data-tour="tour-button"]')).toBeVisible()
  })

  test('the Tour button opens it, and closing it returns the keyboard to that button', async ({ page }) => {
    await page.goto('/')
    const button = page.locator('[data-tour="tour-button"]')
    await button.click()
    await expect(page.locator(welcome)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator(welcome)).toHaveCount(0)
    await expect(button).toBeFocused()
  })

  test('/?tour=start opens it, also for someone who has seen it', async ({ page }) => {
    await seedDraft(page, null)
    await page.goto('/?tour=start')
    await expect(page.locator(welcome)).toBeFocused()
    await page.getByRole('button', { name: /No thanks/ }).click()
    await expect(page.locator(welcome)).toHaveCount(0)
    await expect(page.locator('[data-tour="tour-button"]')).toBeFocused()
  })

  test('/?tour=false keeps it closed, and that is remembered', async ({ page }) => {
    await page.goto('/?tour=false')
    await page.locator('.preview-content').waitFor()
    await page.waitForTimeout(pastAnyAutoStart)
    await expect(page.locator(welcome)).toHaveCount(0)
    expect(await page.evaluate(key => localStorage.getItem(key), `${tourConfig.storageKeyPrefix}-v${tourConfig.version}`)).toBe('true')
  })

  test('the tour, once finished or closed, gives the keyboard back to its button', async ({ page }) => {
    await page.goto('/?tour=start')
    await page.locator(welcome).getByRole('button', { name: 'Start' }).click()
    // The second box opens a moment after the first has closed.
    await expect(page.locator('.intro-dialog')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator('main')).not.toHaveAttribute('inert')
    await expect(page.locator('[data-tour="tour-button"]')).toBeFocused()
  })

  test('a link that opened the tour does not open it again on the way back from another page', async ({ page }) => {
    await page.goto('/?tour=start')
    await expect(page.locator(welcome)).toBeFocused()
    await page.keyboard.press('Escape')
    await page.evaluate(() => (window as unknown as { useNuxtApp: () => { $router: { push: (to: string) => Promise<unknown> } } }).useNuxtApp().$router.push('/technical-details'))
    await expect(page).toHaveURL(/technical-details/)
    await page.goBack()
    await page.locator('.preview-content').waitFor()
    await page.waitForTimeout(pastAnyAutoStart)
    await expect(page.locator(welcome)).toHaveCount(0)
  })

  // axe-core cannot judge text on a gradient, so this one is worked out here:
  // white text against every colour the gradient runs between, at rest and
  // under the pointer.
  test('the Tour button is readable on every part of its gradient (AAA, 7:1)', async ({ page }) => {
    await openEditorWith(page, 'x')
    const button = page.locator('[data-tour="tour-button"]')
    const ratios = () => button.evaluate((el) => {
      const light = (rgb: number[]) => {
        const [r, g, b] = rgb.map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
      }
      const numbers = (colour: string) => colour.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number)
      const style = getComputedStyle(el)
      const text = light(numbers(style.color))
      return style.backgroundImage.match(/rgb\([^)]+\)/g)!.map(stop => (text + 0.05) / (light(numbers(stop)) + 0.05))
    })
    expect(Math.min(...await ratios())).toBeGreaterThanOrEqual(7)
    await button.hover()
    expect(Math.min(...await ratios())).toBeGreaterThanOrEqual(7)
  })

  for (const scheme of ['dark', 'light']) {
    test(`the welcome box passes WCAG 2.1 A and AA (${scheme})`, async ({ page }) => {
      await page.addInitScript(mode => localStorage.setItem('nuxt-color-mode', mode), scheme)
      await page.goto('/?tour=start')
      await expect(page.locator(welcome)).toBeFocused()
      await page.waitForTimeout(500) // its fade-in; a half-drawn box has false contrast
      const { violations } = await new AxeBuilder({ page }).include(welcome).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([])
    })
  }
})
