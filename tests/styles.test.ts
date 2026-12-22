import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../dist/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

test('published CSS only targets library classes without Vue scope IDs or Tailwind resets', () => {
  assert.doesNotMatch(css, /data-v-|@apply|@theme|:root|--tw-/)
  const rules = css.replace(/@keyframes mvf-flow\s*\{\s*to\s*\{[^{}]*\}\s*\}/g, '')
    .replace(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{/g, '')
  const selectors = [...rules.matchAll(/([^{}]+)\{/g)].flatMap(match => match[1].split(','))
  for (const selector of selectors) {
    for (const part of selector.trim().split(/\s+/)) assert.match(part, /^\.mvf(?:[-_][\w-]+)?(?::[\w:-]+)*$/)
  }
  for (const name of ['.mvf', '.mvf__node', '.mvf__handle', '.mvf__edge', '.mvf-controls', '.mvf-minimap', '.mvf-background', '.mvf-panel']) {
    assert.ok(selectors.some(selector => selector.trim() === name), name)
  }
})

test('published CSS resolves theme variables within the canvas', () => {
  const canvas = [...css.matchAll(/(?:^|\})\s*\.mvf\s*\{([^}]*)/g)].map(match => match[1]).join(';')
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) {
    assert.ok(canvas.includes(name + ':'), name)
  }
  assert.match(css, /var\(--mvf-color-primary\)/)
  assert.match(css, /var\(--mvf-handle-color\)/)
})

test('连线的焦点提示沿路径显示，节点保留键盘焦点框', () => {
  assert.match(css, /\.mvf__edge:focus\s*\{[^}]*outline:\s*(?:none|0)/)
  assert.doesNotMatch(css, /\.mvf__edge:focus-visible\s*\{[^}]*outline:/)
  assert.match(css, /\.mvf__edge:focus-visible \.mvf__edge-path\s*\{[^}]*stroke:/)
  assert.match(css, /\.mvf__node:focus-visible\s*\{[^}]*outline:/)
})
