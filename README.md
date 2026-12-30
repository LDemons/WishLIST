# Batea

Wishlist de vinilos y CD: una tierlist con la física de una batea de disquería.

**Página:** https://ldemons.github.io/WishLIST/

## Uso

**Editar** (solo tú, en tu computador):

```powershell
npm install
```

```powershell
npm run dev
```

Cada cambio se guarda en `lista.json`. Ese archivo es toda tu lista: para respaldarla, cópialo.

**Ver lo que verá la gente:**

```powershell
npm run preview
```

**Publicar tus cambios:**

```powershell
npm run publicar
```

Sube la lista y cualquier otro cambio del proyecto. GitHub reconstruye la página sola en un par de minutos ([publicar.yml](.github/workflows/publicar.yml)).

La página es de solo lectura y no muestra los discos archivados. El repositorio sí: `lista.json` completo se puede leer ahí, así que no escribas nada privado en las notas.

`npm test` corre los tests.

## 1. Datos

El esquema completo está en [src/types.ts](src/types.ts).

- **`Wishlist`**: título, `tiers[]` e `items[]`. El orden de cada arreglo es el orden en pantalla, así que reordenar es mover un elemento, sin campo `position` que mantener.
- **`ItemBase`**: lo común a cualquier categoría (título, año, portada, nivel, etiquetas, notas, estado, fuente). `AlbumItem` le suma lo propio de un disco, y su `kind` (`vinyl` o `cd`) decide qué objeto se dibuja y qué ediciones se buscan. Otra categoría es otro tipo en la unión `WishlistItem`, con su `kind`, su formulario y su objeto visual.
- **`tagColors`**: el color de cada etiqueta, por nombre. Se cambia con **Editar lista**, igual que el nombre; sin color elegido usa uno automático.
- **`tagEffects`**: el efecto de cada etiqueta (Brilla, Holográfica o Late), en el mismo lugar. Con `prefers-reduced-motion` queda quieta.
- **`DiscVariant`**: `pattern` (sólido, mármol, splatter, mitad), 1 a 3 colores, `translucent`, `labelColor` (la galleta) y `wear`. Translúcido va aparte del patrón porque existen splatters y mitades translúcidos.
- **`disc2`**: el segundo disco de un álbum doble, otro `DiscVariant`. Es opcional: sin él se dibuja uno solo, diga lo que diga el formato.
- **`discPhoto`**: la foto real del disco y dónde está su círculo. `null` = no hay; ausente = todavía no se busca.
- **`year` y `pressingYear`**: el primero es del álbum y alimenta el filtro por década; el segundo es de la edición que se busca.
- **`Source`**: proveedor, id externo, URL, lo que se escribió y fecha. Permite volver a consultar la ficha.

La lista pasa siempre por `parseWishlist` ([src/model.ts](src/model.ts)), que descarta campos inválidos y URLs que no sean `https`.

## 2. Visual y motion

**Dirección: brutalismo cálido.** Fondo gris cartón y tinta casi negra. El color lo ponen los objetos: separadores de plástico, discos y stickers. Una sola familia, Archivo variable, que va de condensada (galleta del disco) a expandida (letra del nivel).

**Niveles.** Cada uno es una batea: separador de color, cajón y un borde negro que muestra el disco apuntado. Los discos no se tapan: los que no caben siguen en otra fila, y las filas llenas quedan justificadas.

**Capas de un disco**, de atrás hacia delante:

1. Arte del disco en SVG: color, patrón, surcos, galleta y agujero real. Las manchas salen de una semilla, así que cada disco es siempre igual.
2. Brillo fijo: el disco gira y la luz no.
3. Funda: portada (o una generada si falta), ringwear, lomo y reflejo que sigue al puntero.

| Momento | Movimiento | Valores |
|---|---|---|
| Hover | Sube 14 px, se inclina hasta 7°, el disco asoma y vibra | 240 ms; el disco, 620 ms con resorte |
| Abrir | La misma funda viaja de la batea a la ficha | Resorte 0,5 s, rebote 0,14 |
| Extracción | El disco sale rodando 200° hasta la mitad | Resorte 0,9 s, rebote 0,22, espera 0,24 s |
| Cerrar | El disco entra y la funda vuelve a su sitio | 200 ms; la página ya responde |
| Guardar uno nuevo | La vista previa vuela a su nivel | Igual que abrir |

Los valores están en [src/motion.ts](src/motion.ts) y al inicio de [src/styles.css](src/styles.css). Con `prefers-reduced-motion` desaparecen los desplazamientos y quedan los fundidos.

## 3. Stack

| Pieza | Elección | Motivo |
|---|---|---|
| Frontend | React, TypeScript, Vite | Sitio estático, se publica en cualquier hosting |
| Animación | Motion para vuelos, resortes y arrastre; CSS para hover | Motion resuelve la transición compartida; el hover no necesita JS |
| Persistencia | `lista.json`, que escribe el servidor local de Vite ([vite.config.ts](vite.config.ts)) | Sin cuentas ni base de datos |
| Vista pública | La misma página, construida sin edición | No hay nada que proteger con contraseña: el sitio publicado no puede escribir |
| Autocompletado | MusicBrainz y Cover Art Archive | Sin clave y con CORS abierto |

### Autocompletado

Acepta texto libre, número de catálogo, código de barras y enlaces de MusicBrainz o Discogs. De otras tiendas aprovecha las palabras del enlace.

1. Busca el texto literal. Si no hay ediciones en el formato pedido, quita palabras como "vinilo azul splatter" y las usa para sugerir el color y ordenar las ediciones.
2. Con varias ediciones muestra el selector; con una sola pasa directo al formulario. Después de las ediciones salen los álbumes que MusicBrainz no tiene en ese formato: de esos completa título, año, portada y canciones, y deja en blanco sello, país y catálogo. Un original y su versión ampliada (*The Crux* y *The Crux Deluxe*) cuentan como dos álbumes, cada uno con su portada.
3. Un artista se encuentra igual por su nombre original que por el latino (ヨルシカ o Yorushika). Título y canciones quedan como "romaji / inglés" con lo que haya en MusicBrainz; si no hay ninguna versión latina, queda el original.
4. Deduce el color del comentario de la edición ("red transparent", "half black/half orange") con reglas, no con IA: es inmediato, gratis y tiene tests.
5. Si MusicBrainz está ocupado reintenta. Si falla, se guarda con lo escrito.

### Foto real del disco

Con `npm run dev` abierto, cada disco que tenga ficha de MusicBrainz y todavía no tenga foto la busca solo, de a uno ([src/discPhoto.ts](src/discPhoto.ts)). Se guarda el enlace, no la imagen.

1. Pide a Cover Art Archive las fotos marcadas como "Medium" de esa edición. Si no hay, prueba con otras ediciones del álbum en el mismo formato.
2. Ubica el círculo en la foto ([src/circle.ts](src/circle.ts)) para calzarla sobre el dibujo, y descarta las que no son de un disco.
3. En un CD la foto cubre todo el disco. En un vinilo cubre el disco si se ve entero, o solo la galleta. De otra edición toma solo la galleta, porque el color puede ser distinto.
4. Sin foto queda el disco dibujado. Al editar un disco se elige entre **Foto real** y **Lo creo yo** (`drawn`): la foto no se borra, así que se puede volver a ella.

### Fotos de Discogs, solo para ti

Al abrir la ficha de un disco sin foto, la busca en Discogs ([src/discogs.ts](src/discogs.ts)) por código de barras o, si no hay, por artista y título. Solo pasa con `npm run dev`: sus [reglas](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use) no dejan guardar las fotos ni mostrarlas con más de 6 horas, y la página publicada es fija. Ahí se ve el disco dibujado.

Las claves van en `.env.discogs`, que git ignora, con las líneas `DISCOGS_KEY=` y `DISCOGS_SECRET=`. Las usa el servidor local ([vite.config.ts](vite.config.ts)); nunca llegan al navegador. Sin ese archivo todo lo demás funciona igual.

This application uses Discogs’ API but is not affiliated with, sponsored or endorsed by Discogs. ‘Discogs’ is a trademark of Zink Media, LLC.

### Vista previa

La ficha busca el disco en Deezer ([src/deezer.ts](src/deezer.ts)), por código de barras o por artista y título, y toca fragmentos de 30 segundos de sus canciones, uno tras otro. Se puede cambiar de canción, también tocándola en la lista **Canciones**, donde brilla la que suena, y mover el avance; mientras suena, el disco gira a 33⅓ rpm (quieto con `prefers-reduced-motion`). Funciona también en la página publicada: no usa clave.

Se consulta cada vez que se abre una ficha, porque los enlaces de audio vencen a los 15 minutos. Deezer no abre CORS, así que la consulta es JSONP: la página ejecuta la respuesta de `api.deezer.com`. Si no encuentra el disco, lo dice.

### Ficha

El fondo, la canción que suena y la barra de avance usan el color que más se nota en la portada ([src/coverColor.ts](src/coverColor.ts)); si no hay portada o no se puede leer, el del nivel. Las flechas pasan al disco de al lado en el orden de la pantalla, con los filtros puestos.

### Más adelante, si hace falta

- **Cambiar el estilo**: los colores base, la letra y los tamaños están juntos al inicio de [src/styles.css](src/styles.css); los colores de cada nivel se cambian desde la página.
