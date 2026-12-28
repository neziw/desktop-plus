import assert from 'node:assert'
import * as fsPromises from 'node:fs/promises'
import { before, describe, it, mock } from 'node:test'
import * as React from 'react'
import { render, screen, waitFor } from '../../helpers/ui/render'

/** Chromium shows a blank page for data uris bigger than this. */
const MaxDataUriLength = 2 * 1024 * 1024

describe('SandboxedMarkdown', () => {
  before(() => {
    // The style sheet is only next to the code in a build of the app
    mock.module('fs/promises', {
      namedExports: { ...fsPromises, readFile: async () => '' },
    })
  })

  it('shows markdown that is too big for a data uri', async () => {
    const { SandboxedMarkdown } = await import(
      '../../../src/ui/lib/sandboxed-markdown'
    )
    const markdown = `# Start\n\n${'Text '.repeat(500_000)}\n\n## End`
    assert.ok(markdown.length > MaxDataUriLength)

    render(
      <SandboxedMarkdown
        markdown={markdown}
        emoji={new Map()}
        underlineLinks={false}
        title="Preview"
      />
    )

    const frame = screen.getByTitle<HTMLIFrameElement>('Preview')
    await waitFor(() => assert.match(frame.src, /^data:/))
    assert.ok(frame.src.length < MaxDataUriLength)

    // jsdom doesn't load iframes, so this does what the browser would do
    const html = Buffer.from(frame.src.split(',')[1], 'base64').toString()
    const doc = new DOMParser().parseFromString(html, 'text/html')
    Object.defineProperty(frame, 'contentDocument', { value: doc })

    await waitFor(() =>
      assert.strictEqual(doc.querySelector('h2')?.textContent, 'End')
    )
    assert.strictEqual(doc.querySelector('h1')?.textContent, 'Start')
  })
})
