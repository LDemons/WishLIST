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
- **`DiscVariant`**: `pattern` (sólido, mármol, splatter, mitad), 1 a 3 colores, `translucent`, `labelColor` (la galleta) y `wear`. Translúcido va aparte del patrón porque existen splatters y mitades translúcidos.
- **`year` y `pressingYear`**: el primero es del álbum y alimenta el filtro por década; el segundo es de la edición que se busca.
- **`Source`**: proveedor, id externo, URL, lo que se escribió y fecha. Permite volver a consultar la ficha.

La lista pasa siempre por `parseWishlist` ([src/model.ts](src/model.ts)), que descarta campos inválidos y URLs que no sean `https`.

## 2. Visual y motion

**Dirección: brutalismo cálido.** Fondo gris cartón y tinta casi negra. El color lo ponen los objetos: separadores de plástico, discos y stickers. Una sola familia, Archivo variable, que va de condensada (galleta del disco) a expandida (letra del nivel).

**Niveles.** Cada uno es una batea: separador de color, cajón y un borde negro que muestra el disco apuntado. Con muchos discos las fundas se solapan solas.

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
2. Con varias ediciones muestra el selector; con una sola pasa directo al formulario. Después de las ediciones salen los álbumes que MusicBrainz no tiene en ese formato: de esos completa título, año, portada y canciones, y deja en blanco sello, país y catálogo.
3. Deduce el color del comentario de la edición ("red transparent", "half black/half orange") con reglas, no con IA: es inmediato, gratis y tiene tests.
4. Si MusicBrainz está ocupado reintenta. Si falla, se guarda con lo escrito.

### Más adelante, si hace falta

- **Cambiar el estilo**: los colores base, la letra y los tamaños están juntos al inicio de [src/styles.css](src/styles.css); los colores de cada nivel se cambian desde la página.
- **Discogs**: tiene más prensajes y colores, pero exige un token. Puede vivir en el servidor local, que ya solo usas tú.
