import { expect, test } from 'vitest'
import { byColor, fromText, parseInput, stripNoise, suggestDisc, textQuery } from './autofill'
import { blankItem, filterItems, inkOn, moveItem, NO_FILTERS, parseWishlist } from './model'

test('deduce el color de comentarios reales de MusicBrainz', () => {
  expect(suggestDisc('red transparent')).toMatchObject({ pattern: 'solid', colors: ['#c4232b'], translucent: true })
  expect(suggestDisc('translucent red with black splatter')).toMatchObject({ pattern: 'splatter', colors: ['#c4232b', '#171614'], translucent: true })
  expect(suggestDisc('clear with red splatter')).toMatchObject({ pattern: 'splatter', colors: ['#dce6e8', '#c4232b'] })
  expect(suggestDisc('half black/half orange vinyl')).toMatchObject({ pattern: 'half', colors: ['#171614', '#ec6d1e'] })
  expect(suggestDisc('pink/white marble')?.pattern).toBe('marble')
  expect(suggestDisc('vinilo translúcido marrón')).toMatchObject({ colors: ['#6f4628'], translucent: true })
  expect(suggestDisc('red labels, late 1980s')).toBeNull()
  expect(suggestDisc('half-speed mastered')).toBeNull()
  expect(suggestDisc('')).toBeNull()
})

test('reconoce enlaces, códigos y texto', () => {
  const id = '081ea37e-db59-4332-8cd2-ad020cb93af6'
  expect(parseInput(`https://musicbrainz.org/release/${id}`)).toEqual({ type: 'release', id })
  expect(parseInput('https://www.discogs.com/es/release/249504-Rick-Astley-Never')).toEqual({ type: 'discogs', url: 'https://www.discogs.com/release/249504', text: 'Rick Astley Never' })
  expect(parseInput('https://tienda.com/p/slowdive-souvlaki-lp.html')).toEqual({ type: 'text', text: 'slowdive souvlaki lp' })
  expect(parseInput('8 719262-017290')).toEqual({ type: 'barcode', code: '8719262017290' })
  expect(parseInput('1989')).toEqual({ type: 'text', text: '1989' })
  expect(textQuery('MOVLP202')).toContain('catno:"MOVLP202"')
  expect(textQuery('a" OR b')).not.toContain('a""')
  expect(stripNoise('nevermind nirvana vinilo azul')).toBe('nevermind nirvana')
  expect(fromText('Slowdive - Souvlaki', blankItem('s'))).toMatchObject({ artist: 'Slowdive', title: 'Souvlaki' })
})

test('las ediciones del color pedido van primero', () => {
  const found = ['', 'white vinyl', 'blue', 'blue/white splatter'].map((comment) => ({ comment }))
  expect(byColor(found, 'nevermind vinilo azul splatter')[0].comment).toBe('blue/white splatter')
  expect(byColor(found, 'nevermind')).toBe(found)
})

test('mueve dentro y entre niveles sin perder ítems', () => {
  const items = ['a', 'b', 'c'].map((id) => ({ ...blankItem('s'), id }))
  const ids = (x: typeof items) => x.map((i) => i.id).join('')
  expect(ids(moveItem(items, 'c', 's', 'a'))).toBe('cab')
  expect(ids(moveItem(items, 'a', 's', null))).toBe('bca')
  expect(moveItem(items, 'a', 'x', null).at(-1)).toMatchObject({ id: 'a', tierId: 'x' })
  expect(moveItem(items, 'a', 's', 'a')).toBe(items)
})

test('filtra por texto sin tildes, etiqueta y década', () => {
  const item = { ...blankItem('s'), title: 'Canción', year: 1994, tags: ['grail'] }
  expect(filterItems([item], { ...NO_FILTERS, text: 'cancion', tags: ['grail'], decade: '1990' })).toHaveLength(1)
  expect(filterItems([item], { ...NO_FILTERS, tags: ['grail', 'urgente'] })).toHaveLength(0)
  expect(filterItems([item], { ...NO_FILTERS, status: 'archived' })).toHaveLength(0)
})

test('descarta datos hostiles o rotos', () => {
  const list = { version: 1, title: 'x', tiers: [{ id: 's', name: 'S', note: '', color: '#e2523a' }] }
  const good = { ...blankItem('s'), title: 'Dummy', cover: 'https://x.org/a.jpg' }
  expect(parseWishlist({ ...list, items: [good] })!.items).toEqual([good])
  const evil = { ...good, cover: 'javascript:alert(1)', source: { url: 'javascript:alert(1)' }, disc: { pattern: 'x', colors: ['red;}'], wear: 9 }, tierId: 'nope' }
  const [i] = parseWishlist({ ...list, items: [evil, { id: 1 }, null] })!.items
  expect(i).toMatchObject({ cover: null, source: null, disc: { pattern: 'solid', colors: ['#171614'], wear: 1 }, tierId: 's' })
  expect(parseWishlist('x')).toBeNull()
  expect(inkOn('#ffffff')).toBe('#191712')
})
