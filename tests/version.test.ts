import { describe, expect, it } from 'vitest'
import { versionLabel } from '../src/shared/version'

describe('versionLabel', () => {
  it.each([
    ['0.3.0', 'v0.3'],
    ['1.2.0', 'v1.2'],
    ['2.0.0', 'v2'],
    ['1.0.0', 'v1'],
    ['1.2.3', 'v1.2.3'],
    ['10.0.1', 'v10.0.1'],
    ['1.20.0', 'v1.20'],
    ['2.0.0-beta.1', 'v2.0.0-beta.1']
  ])('%s -> %s', (version, label) => {
    expect(versionLabel(version)).toBe(label)
  })
})
