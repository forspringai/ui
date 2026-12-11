// D-112: every element-level selector in forspring.base carries the data-kit guard, so a class-less element inside a [data-kit] root takes no
// ui base style. Parsed from the BUILT css (dist/components.css): a new base rule on a bare element without the guard fails here.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const GUARD = ':where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *)'
/** Bare-element parts in the components layer that are deliberately not guarded (none: a kit takes none of them). */
const ALLOWED_UNGUARDED_COMPONENTS: string[] = []
const css = readFileSync(join(import.meta.dirname, '../dist/components.css'), 'utf8')

/** The text inside the braces that follow `start` (balanced). */
const block = (text: string, start: number) => {
  const open = text.indexOf('{', start)
  let depth = 0
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}' && --depth === 0) return text.slice(open + 1, i)
  }
  throw new Error('unbalanced')
}

/** Every style rule's selector in a block of rules (the base layer holds no declarations at its top level), media queries flattened. */
const selectors = (body: string): string[] => {
  const clean = body.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: string[] = []
  let i = 0
  for (;;) {
    const open = clean.indexOf('{', i)
    if (open < 0) return out
    const prelude = clean.slice(i, open).trim()
    let depth = 0
    let close = open
    for (; close < clean.length; close++) {
      if (clean[close] === '{') depth++
      else if (clean[close] === '}' && --depth === 0) break
    }
    if (/^@(?:-webkit-)?keyframes/.test(prelude)) {
      // keyframe selectors (from, to, 50%) are not elements
    } else if (prelude.startsWith('@')) out.push(...selectors(clean.slice(open + 1, close)))
    else out.push(prelude)
    i = close + 1
  }
}

const parts = (sel: string) => {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const c of sel) {
    if ('(['.includes(c)) depth++
    if (')]'.includes(c)) depth--
    if (c === ',' && depth === 0) {
      out.push(cur.trim())
      cur = ''
    } else cur += c
  }
  out.push(cur.trim())
  return out.filter(Boolean)
}

/** The rightmost compound of a selector part. */
const subject = (part: string) => {
  let depth = 0
  let last = 0
  for (let i = 0; i < part.length; i++) {
    const c = part[i]!
    if ('(['.includes(c)) depth++
    else if (')]'.includes(c)) depth--
    else if (depth === 0 && ' >+~'.includes(c)) last = i + 1
  }
  return part.slice(last)
}

const baseStart = css.indexOf('@layer forspring.base {')
const base = block(css, baseStart)
// The one unguarded * rule: reduced motion respects the user's setting and must reach a kit's elements too. It is allowed by name, here and in components.css.
const motionAt = base.indexOf('@media (prefers-reduced-motion: reduce)')
const motionBlock = block(base, motionAt)
const baseRules =
  base.slice(0, motionAt) + base.slice(base.indexOf('{', motionAt) + motionBlock.length + 2)
const ALLOWED_UNGUARDED_BASE = ['*', '*::before', '*::after', '.org-picker-choices::after'] // all inside the reduced-motion block
const all = selectors(baseRules).flatMap(parts)
const motionParts = selectors(motionBlock).flatMap(parts)
/** What the guard leaves alone: the token scopes, the universal selector, html and body (the inheritance a kit still gets), the focus ring, and anything that is not a bare element (a ui class). */
const exempt = (s: string) =>
  /^(?::root|\[data-product\]|\[data-theme\]|\*|html|body|:focus-visible|\[data-focus-ring\]|[.#[:])(?![\w-])/.test(
    s,
  ) && !/^:is\(/.test(s)
const bare = (s: string) => /^(?:[a-z][a-z0-9]*|\*|:is\([a-z])/.test(s)

describe('the data-kit guard (D-112)', () => {
  test('the base layer has the element rules this test is about', () => {
    expect(all.length).toBeGreaterThan(40)
    expect(all.filter((p) => bare(subject(p))).length).toBeGreaterThan(35)
  })
  test('every selector part that targets a bare element ends in the guard', () => {
    const missing = all.filter(
      (p) => bare(subject(p)) && !/^(html|body)(?![\w-])/.test(subject(p)) && !p.includes(GUARD),
    )
    expect(missing).toEqual([])
  })
  test('the exempt parts are exactly the token scopes, html, body and the focus ring; the * reset is guarded; only the reduced-motion rules (allowed by name) are not', () => {
    const exemptParts = all.filter(
      (p) => !bare(subject(p)) || /^(html|body)(?![\w-])/.test(subject(p)),
    )
    expect([...new Set(exemptParts)].sort()).toEqual(
      [
        ':focus-visible',
        ':root',
        '[data-focus-ring]',
        '[data-product]',
        '[data-theme]',
        'body',
        'html',
      ].sort(),
    )
    expect(
      all.some((p) => (p.startsWith('*') && p.endsWith(GUARD)) || p.includes('*' + GUARD)),
    ).toBe(true)
    expect(all.filter((p) => /^\*/.test(p) && !p.includes(GUARD))).toEqual([])
    expect([...new Set(motionParts)].sort()).toEqual([...ALLOWED_UNGUARDED_BASE].sort())
  })
  test('the guard adds no specificity: it is a :where()', () => {
    expect(GUARD.startsWith(':where(')).toBe(true)
    expect(css).not.toMatch(
      /:not\(\[data-kit\] \*\)(?!, \[data-forspring-ui\], \[data-forspring-ui\] \*\))/,
    )
  })
  test('the components layer has no unguarded bare-element rule: a part whose subject is a bare element and that names no ui class is guarded', () => {
    const components = block(css, css.indexOf('@layer forspring.components {'))
    const parts_ = selectors(components).flatMap(parts)
    const bareOnly = (p: string) => {
      let flat = p.replace(/\[[^\]]*\]/g, '[]')
      for (let i = 0; i < 6; i++)
        flat = flat.replace(/:(?:has|not|is|where|nth-child|nth-of-type|dir|lang)\([^()]*\)/g, ':x')
      return !/[.#]/.test(flat)
    }
    const unguarded = parts_.filter(
      (p) =>
        bare(subject(p)) &&
        !/^(html|body)(?![\w-])/.test(subject(p)) &&
        bareOnly(p) &&
        !p.includes(GUARD),
    )
    expect(unguarded).toEqual(ALLOWED_UNGUARDED_COMPONENTS)
    expect(parts_.filter((p) => p.includes(GUARD)).length).toBeGreaterThan(15)
  })
  test('every selector part whose CONTAINER compound (left of a >, + or ~) is a bare or class-less element carries the guard on that compound, in both layers', () => {
    const tokens = (part: string) => {
      const out: string[] = []
      let depth = 0
      let cur = ''
      for (const c of part) {
        if ('(['.includes(c)) depth++
        if (')]'.includes(c)) depth--
        if (depth === 0 && /\s/.test(c)) {
          if (cur) out.push(cur)
          cur = ''
        } else cur += c
      }
      if (cur) out.push(cur)
      return out
    }
    const isComb = (t: string) => t === '>' || t === '+' || t === '~'
    const tagsIn = (compound: string) => {
      let flat = compound
        .replace(/\[[^\]]*\]/g, '')
        .replace(/:[a-z-]+/g, '')
        .replace(/\.[\w-]+|#[\w-]+/g, '')
      flat = flat.replace(/[()*,~+>]/g, ' ')
      return flat
        .split(/\s+/)
        .filter((w) => /^[a-z][a-z0-9]*$/.test(w) && !['html', 'body'].includes(w))
    }
    const everything = [
      ...selectors(baseRules),
      ...selectors(block(css, css.indexOf('@layer forspring.components {'))),
    ].flatMap(parts)
    // depth-0 view of a compound: the contents of (), [] blanked, so a class inside :where(.card) or :not([class]) does not count as the compound's own
    const own = (c: string) => {
      let depth = 0
      let flat = ''
      for (const ch of c) {
        if ('(['.includes(ch)) depth++
        else if (')]'.includes(ch)) depth--
        else if (depth === 0) flat += ch
      }
      return flat
    }
    const missing: string[] = []
    for (const part of everything) {
      const t = tokens(part)
      // the chain's ROOT container: a bare or class-less element (or a :where() list of them) followed by > + or ~, with no ui class on it and none on the subject
      // (a rule under a ui class, or one that styles a ui-classed element, is the class's business: kit-class reports a kit that wears it)
      if (t.length < 3 || !isComb(t[1]!)) continue
      const root = t[0]!
      if (tagsIn(root).length === 0 || /[.#]/.test(own(root)) || /[.#]/.test(own(t[t.length - 1]!)))
        continue
      if (!root.includes(GUARD)) missing.push(root + '  (in ' + part.slice(0, 80) + ')')
    }
    expect([...new Set(missing)]).toEqual([])
  })
  test('a guard sits before a pseudo-element, never after it', () => {
    expect(css).toContain('input[type="file"]' + GUARD + '::file-selector-button')
    expect(css).not.toMatch(/::[\w-]+:where\(:not\(\[data-kit\]/)
  })
})
