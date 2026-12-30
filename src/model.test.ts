import { expect, test } from 'vitest'
import { byColor, describeMedia, fromText, latinName, mentionedArtist, parseInput, stripNoise, suggestDisc, textQuery, toCandidates } from './autofill'
import { findDisc } from './circle'
import { mainColor } from './coverColor'
import { matchTracks, namesOf, pickAlbum } from './deezer'
import { bestPhoto } from './discogs'
import { blankItem, filterItems, inkOn, moveItem, NO_FILTERS, parseWishlist, renameTag, tagColor } from './model'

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
  expect(textQuery('MOVLP202', 'vinyl')).toContain('catno:"MOVLP202"')
  expect(textQuery('a" OR b', 'cd')).not.toContain('a""')
  expect(stripNoise('nevermind nirvana vinilo azul')).toBe('nevermind nirvana')
  expect(fromText('Slowdive - Souvlaki', blankItem('s'))).toMatchObject({ artist: 'Slowdive', title: 'Souvlaki' })
})

test('las ediciones del color pedido van primero', () => {
  const found = ['', 'white vinyl', 'blue', 'blue/white splatter'].map((comment) => ({ comment }))
  expect(byColor(found, 'nevermind vinilo azul splatter')[0].comment).toBe('blue/white splatter')
  expect(byColor(found, 'nevermind')).toBe(found)
})

test('los álbumes sin el formato pedido salen después, una vez y sin datos de otra edición', () => {
  const release = (id: string, group: string, format: string, type = 'Album') =>
    ({ id, title: group, country: 'UY', date: '2006', media: [{ format }], 'release-group': { id: group, 'primary-type': type } })
  const found = toCandidates([
    release('1', 'Suelto', 'Digital Media', 'Single'), release('2', 'Raro', 'CD'), release('3', 'Raro', 'Digital Media'),
    release('4', 'Emilio García', 'CD'), release('5', 'Emilio García', '12" Vinyl'),
  ], 'vinyl')
  expect(found.map((c) => c.id)).toEqual(['5', '2', '1'])
  expect(found[0]).toMatchObject({ year: 2006, format: 'LP 12"' })
  expect(found[1]).toMatchObject({ kind: 'vinyl', albumOnly: true, year: null, country: '', format: 'LP 12"' })
})

test('el original y su versión deluxe son dos discos, cada uno con su portada', () => {
  const release = (id: string, title: string, format: string, disambiguation = '') =>
    ({ id, title, disambiguation, media: [{ format }], 'release-group': { id: 'g', title: 'The Crux' } })
  const found = toCandidates([release('1', 'The Crux', 'Digital Media', 'deluxe'), release('2', 'The Crux', 'Digital Media'), release('3', 'The Crux Deluxe', '12" Vinyl'), release('4', 'The Crux Deluxe', 'CD')], 'vinyl')
  expect(found.map((c) => [c.id, c.title, !!c.albumOnly])).toEqual([['3', 'The Crux Deluxe', false], ['2', 'The Crux', true]])
  expect(found.map((c) => c.thumb)).toEqual(['https://coverartarchive.org/release/3/front-250', 'https://coverartarchive.org/release-group/g/front-250'])
})

test('junta romaji e inglés y reconoce al artista en los dos alfabetos', () => {
  const release = (id: string, title: string, script: string, language: string | null, format = 'CD', status = 'Official') =>
    ({ id, title, status, media: [{ format }], 'text-representation': { script, language }, 'release-group': { id: 'g' }, 'artist-credit': [{ name: '米津玄師', artist: { name: '米津玄師', 'sort-name': 'Yonezu, Kenshi' } }] })
  const jp = release('1', '盗作', 'Jpan', 'jpn')
  const all = [release('3', 'Plagiarism', 'Latn', 'eng', 'Digital Media'), release('2', 'Tousaku', 'Latn', null, 'CD', 'Pseudo-Release'), jp]
  expect(toCandidates(all, 'cd')).toMatchObject([{ id: '1', title: 'Tousaku / Plagiarism', artist: 'Kenshi Yonezu' }])
  expect(latinName('盗作', [{ title: '盗作', from: jp }])).toBe('盗作')
  expect(latinName('Nevermind (Deluxe)', [{ title: 'Nevermind', from: release('4', 'Nevermind', 'Latn', 'eng') }])).toBe('Nevermind (Deluxe)')

  const artists = [{ id: 'l', name: 'Elma', 'sort-name': 'Elma' }, { id: 'y', name: 'ヨルシカ', 'sort-name': 'Yorushika' }, { id: 'k', name: '米津玄師', 'sort-name': 'Yonezu, Kenshi' }]
  expect(mentionedArtist('YORUSHIKA - Elma', artists)).toEqual({ id: 'y', rest: ['Elma'] })
  expect(mentionedArtist('ヨルシカ', artists)).toEqual({ id: 'y', rest: [] })
  expect(mentionedArtist('kenshi yonezu', artists)).toEqual({ id: 'k', rest: [] })
  expect(mentionedArtist('kenshi elma', artists)).toBeNull()
})

test('distingue vinilos de CD', () => {
  expect(describeMedia([{ format: '12" Vinyl' }, { format: '12" Vinyl' }, { format: 'CD' }], 'vinyl')).toEqual({ kind: 'vinyl', format: '2×LP 12"' })
  expect(describeMedia([{ format: 'Enhanced CD' }], 'vinyl')).toEqual({ kind: 'cd', format: 'CD' })
  expect(describeMedia([{ format: 'CD' }, { format: 'CD' }, { format: 'DVD' }], 'cd')).toEqual({ kind: 'cd', format: '2×CD' })
  expect(describeMedia([], 'cd').kind).toBe('cd')
  expect(textQuery('evolve', 'cd')).toContain('format:(*cd*)')
  expect(fromText('Slowdive - Red', blankItem('s', 'cd')).disc.colors).toEqual(['#c9ced1'])
  const items = [blankItem('s'), blankItem('s', 'cd')]
  expect(filterItems(items, { ...NO_FILTERS, kind: 'cd' })).toEqual([items[1]])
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

test('encuentra el disco o la galleta en una foto y descarta lo que no es un disco', () => {
  const draw = (color: (d: number, x: number) => number) => {
    const data = Array.from({ length: 160 * 160 }, (_, i) => [i % 160, Math.floor(i / 160)]).flatMap(([x, y]) => {
      const c = color(Math.hypot(x - 82, y - 79), x)
      return [c, c, c, 255]
    })
    return findDisc({ data, width: 160, height: 160 })
  }
  const label = draw((d) => (d < 62 ? 220 : 20))!
  expect(label.outer.x).toBeCloseTo(82 / 160, 1)
  expect(label.outer.r).toBeCloseTo(62 / 160, 1)
  expect(label.label).toBeNull()
  expect(draw((d) => (d < 25 ? 220 : d < 75 ? 20 : 250))!.label!.r).toBeCloseTo(25 / 160, 1)
  // una galleta con un anillo impreso a un tercio: el agujero grande delata que no es el disco entero
  expect(draw((d) => (d < 6 ? 250 : d < 25 ? 90 : d < 75 ? 20 : 250))!.label).toBeNull()
  expect(draw((_, x) => (x < 80 ? 220 : 20))).toBeNull()
})

test('de las fotos sin etiquetar de Discogs elige el disco y no las portadas', () => {
  const circle = { x: 0.5, y: 0.5, r: 0.49 }
  const label = { ...circle, r: 0.16 }
  const photo = (url: string, score: number, fill: number, entire: boolean) => ({ url, found: { outer: circle, label: entire ? label : null, score, fill } })
  const cover = photo('portada', 86, 0.43, true)
  const code = photo('código de barras', 109, 0.35, true)
  const side = photo('galleta', 303, 0.49, false)
  const disc = photo('disco', 287, 0.5, true)
  expect(bestPhoto([cover, code, { url: 'nada', found: null }], 'vinyl', true)).toBeNull()
  expect(bestPhoto([cover, side, disc], 'vinyl', true)).toEqual({ url: 'disco', ...circle, whole: true })
  expect(bestPhoto([side, disc], 'vinyl', false)).toEqual({ url: 'disco', ...label, whole: false })
  expect(bestPhoto([side], 'vinyl', true)).toEqual({ url: 'galleta', ...circle, whole: false })
})

test('renombra etiquetas sin perder su color ni su efecto y descarta los inválidos', () => {
  const item = (tags: string[]) => ({ ...blankItem('s'), title: 'x', tags })
  const list = parseWishlist({ version: 1, tiers: [{ id: 's' }], tagColors: { grail: '#112233', roto: 'red;}' }, tagEffects: { grail: 'shine', urgente: 'pulse', roto: 'x' }, items: [item(['grail', 'urgente']), item(['favorito'])] })!
  expect(list.tagColors).toEqual({ grail: '#112233' })
  expect(list.tagEffects).toEqual({ grail: 'shine', urgente: 'pulse' })
  expect(renameTag(list, 'grail', 'joya').tagEffects).toEqual({ joya: 'shine', urgente: 'pulse' })
  const renamed = renameTag(list, 'grail', 'joya')
  expect(renamed).toMatchObject({ tagColors: { joya: '#112233' }, items: [{ tags: ['joya', 'urgente'] }, { tags: ['favorito'] }] })
  expect(renameTag(list, 'favorito', 'fav').tagColors?.fav).toBe(tagColor('favorito', {}))
  const merged = renameTag(list, 'grail', 'urgente')
  expect(merged.items[0].tags).toEqual(['urgente'])
  expect(merged.tagColors).toEqual({})
  expect(merged.tagEffects).toEqual({ urgente: 'pulse' })
  expect(tagColor('constructor', {})).toMatch(/^#/)
})

test('descarta datos hostiles o rotos', () => {
  const list = { version: 1, title: 'x', tiers: [{ id: 's', name: 'S', note: '', color: '#e2523a' }] }
  const good = { ...blankItem('s'), title: 'Dummy', cover: 'https://x.org/a.jpg' }
  expect(parseWishlist({ ...list, items: [good] })!.items).toEqual([good])
  expect(parseWishlist({ ...list, items: [{ ...good, disc: { ...good.disc, labelColor: '#00ff00' } }] })!.items[0].disc.labelColor).toBe('#00ff00')
  expect(parseWishlist({ ...list, items: [{ ...good, kind: 'cd' }] })!.items[0].kind).toBe('cd')
  expect(parseWishlist({ ...list, items: [{ ...good, disc2: { pattern: 'half', colors: ['#c4232b', 'x'] } }] })!.items[0].disc2).toMatchObject({ pattern: 'half', colors: ['#c4232b'], wear: 0 })
  const discPhoto = { url: 'https://x.org/d.jpg', x: 0.5, y: 0.5, r: 0.4, whole: true }
  expect(parseWishlist({ ...list, items: [{ ...good, discPhoto }, { ...good, discPhoto: null }, { ...good, discPhoto: { ...discPhoto, r: 0 } }] })!.items.map((i) => i.discPhoto)).toEqual([discPhoto, null, undefined])
  expect(parseWishlist({ ...list, items: [{ ...good, discPhoto, drawn: true }, { ...good, drawn: 'no' }] })!.items).toEqual([{ ...good, discPhoto, drawn: true }, good])
  const evil = { ...good, cover: 'javascript:alert(1)', source: { url: 'javascript:alert(1)' }, disc: { pattern: 'x', colors: ['red;}'], wear: 9 }, tierId: 'nope' }
  const [i] = parseWishlist({ ...list, items: [evil, { id: 1 }, null] })!.items
  expect(i).toMatchObject({ cover: null, source: null, disc: { pattern: 'solid', colors: ['#171614'], wear: 1 }, tierId: 's' })
  expect(parseWishlist('x')).toBeNull()
  expect(inkOn('#ffffff')).toBe('#191712')
})

test('la vista previa es del mismo artista y del álbum, no de un single ni de un karaoke', () => {
  const album = (name: string, title: string, nb_tracks: number) => ({ artist: { name }, title, nb_tracks })
  const found = [album('Karaoke', 'The Getaway', 13), album('Red Hot Chili Peppers', 'The Getaway', 1), album('Red Hot Chili Peppers', 'The Getaway', 13)]
  expect(pickAlbum(found, 'Red Hot Chili Peppers', 'The Getaway')).toBe(found[2])
  expect(pickAlbum(found, 'Red Hot Chili Peppers', 'The')).toBe(found[1])
  expect(pickAlbum(found, 'Djo', 'The Getaway')).toBeUndefined()
  expect(pickAlbum([album('Toby Fox', 'UNDERTALE Soundtrack', 101)], 'Toby Fox', 'UNDERTALE')?.nb_tracks).toBe(101)
  expect(pickAlbum([album('Arctic Monkeys', 'Amazing', 9)], 'Arctic Monkeys', 'AM')).toBeUndefined()
  expect(namesOf('Tousaku / Plagiarism')).toEqual(['Tousaku / Plagiarism', 'Tousaku', 'Plagiarism'])
  expect(namesOf('D o n’ t   L a u g h')).toEqual(['Don’t Laugh'])
})

test('cada canción de la lista encuentra la suya en Deezer', () => {
  expect(matchTracks(['Shasou / Train window', 'Gold', 'Demo'], ['Gold Rush', 'Gold', 'Train Window (Live)', 'Shots'])).toEqual([2, 1, -1])
  expect(matchTracks(['Kumo to Yuurei', 'Elma'], ['雲と幽霊', 'エルマ'])).toEqual([0, 1])
  expect(matchTracks(['Uno'], [])).toEqual([-1])
})

test('el fondo de la ficha toma el color que más se nota en la portada', () => {
  const image = (...pixels: [number, number, number, number][]) => new Uint8ClampedArray(pixels.flatMap(([r, g, b, times]) => Array(times).fill([r, g, b, 255]).flat()))
  expect(mainColor(image([10, 10, 10, 80], [200, 40, 30, 20]))).toBe('#c8281e') // mucho negro y algo de rojo
  expect(mainColor(image([30, 90, 200, 60], [200, 40, 30, 20]))).toBe('#1e5ac8')
  expect(mainColor(image([0, 0, 0, 10]))).toBe('#5c5c5c')
  expect(mainColor(image([255, 255, 255, 10]))).toBe('#adadad')
})
