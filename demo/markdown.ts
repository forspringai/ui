// A small Markdown renderer for the brand guide (D-120): enough of CommonMark for brand/README.md and brand/voice.md,
// as they are written (headings, paragraphs, lists one level deep with continuation lines, tables, block quotes, fenced
// code, inline code, bold, italic and links). Everything is escaped first; only http(s) links stay links, so a repo-relative
// link (README.md, ../tokens) reads as its text on a public page. No dependency: the package ships none for this.

/** Links into private repositories read as their text on the public page (an outside reader would get a 404). */
const PRIVATE = /^https:\/\/github\.com\/forspringai\/(?!ui\b)/

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A heading's id: lower case, letters and digits joined by '-', with a prefix so two documents cannot collide. */
export function slug(text: string, prefix: string): string {
  return `${prefix}-${text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9æøå]+/g, '-')
    .replace(/^-|-$/g, '')}`
}

function inline(s: string): string {
  const codes: string[] = []
  let t = s.replace(/`([^`]+)`/g, (_, c: string) => `\u0000${codes.push(c) - 1}\u0000`)
  t = esc(t)
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) =>
    /^https?:\/\//.test(href) && !PRIVATE.test(href) ? `<a href="${href}">${label}</a>` : label,
  )
  t = t
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
  return t.replace(/\u0000(\d+)\u0000/g, (_, i: string) => `<code>${esc(codes[Number(i)]!)}</code>`)
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim())

/** Markdown to HTML. `prefix` namespaces heading ids; `shift` moves heading levels down (1 -> 1 + shift). */
export function markdown(
  src: string,
  o: { prefix: string; shift?: number; da?: readonly string[] },
): string {
  const lines = src.replace(/\r/g, '').split('\n')
  const out: string[] = []
  const shift = o.shift ?? 0
  let i = 0
  while (i < lines.length) {
    const l = lines[i]!
    if (l.trim() === '') {
      i++
      continue
    }
    const fence = /^```/.exec(l)
    if (fence) {
      const body: string[] = []
      for (i++; i < lines.length && !/^```/.test(lines[i]!); i++) body.push(lines[i]!)
      i++
      out.push(`<pre><code>${esc(body.join('\n'))}</code></pre>`)
      continue
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(l)
    if (h) {
      const level = Math.min(6, h[1]!.length + shift)
      const text = inline(h[2]!)
      out.push(`<h${level} id="${slug(h[2]!, o.prefix)}">${text}</h${level}>`)
      i++
      continue
    }
    if (/^\s*\|/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1]!)) {
      const head = cells(l)
      const rows: string[][] = []
      for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]!); i++) rows.push(cells(lines[i]!))
      out.push(
        `<div class="table-wrap" tabindex="0"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows
          .map(
            (r) =>
              // a column headed "Danish" holds Danish copy: its cells say so (WCAG 3.1.2, D-212)
              `<tr>${r.map((c, k) => `<td${/^danish$/i.test(head[k] ?? '') ? ' lang="da"' : ''}>${inline(c)}</td>`).join('')}</tr>`,
          )
          .join('')}</tbody></table></div>`,
      )
      continue
    }
    if (/^>\s?/.test(l)) {
      const body: string[] = []
      for (; i < lines.length && /^>\s?/.test(lines[i]!); i++)
        body.push(lines[i]!.replace(/^>\s?/, ''))
      out.push(`<blockquote><p>${inline(body.join(' '))}</p></blockquote>`)
      continue
    }
    const li = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(l)
    if (li) {
      const ordered = /\d/.test(li[2]!)
      const items: string[] = []
      const base = li[1]!.length // the list's own indent: an item further in nests under the last one
      while (i < lines.length) {
        const m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]!)
        if (/^\s*\|/.test(lines[i]!)) break // a table under an item ends the list and is drawn as a table
        // an indented item that opens the list is an item of its own (its parent was left out); items at its indent are siblings
        if (!m || (m[1]!.length > base + 1 && items.length > 0)) {
          // a continuation line or a nested item: part of the last item
          if (items.length && lines[i]!.trim() !== '' && /^\s+/.test(lines[i]!)) {
            const nested = /^\s+([-*]|\d+\.)\s+(.*)$/.exec(lines[i]!)
            items[items.length - 1] += nested ? `\n- ${nested[2]}` : ` ${lines[i]!.trim()}`
            i++
            continue
          }
          break
        }
        items.push(m[3]!)
        i++
      }
      if (items.length === 0) {
        i++
        continue
      } // never stand still on a line no block takes
      const tag = ordered ? 'ol' : 'ul'
      out.push(
        `<${tag}>${items
          .map((it) => {
            const [first, ...sub] = it.split('\n- ')
            return `<li>${inline(first!)}${sub.length ? `<ul>${sub.map((s) => `<li>${inline(s)}</li>`).join('')}</ul>` : ''}</li>`
          })
          .join('')}</${tag}>`,
      )
      continue
    }
    const para: string[] = []
    for (
      ;
      i < lines.length &&
      lines[i]!.trim() !== '' &&
      !/^(#{1,6}\s|\||>|```|\s*([-*]|\d+\.)\s)/.test(lines[i]!);
      i++
    )
      para.push(lines[i]!.trim())
    if (para.length === 0) {
      out.push(`<p>${inline(l.trim())}</p>`)
      i++
      continue
    }
    out.push(`<p>${inline(para.join(' '))}</p>`)
  }
  // Danish copy quoted in running text (a phrase as it is written in the source): marked lang="da" (WCAG 3.1.2, D-212)
  let html = out.join('\n')
  for (const phrase of o.da ?? []) {
    const e = inline(phrase)
    if (!html.includes(e))
      throw new Error(`markdown: the Danish phrase is not in the text: ${phrase}`)
    html = html.split(e).join(`<span lang="da">${e}</span>`)
  }
  return html
}
