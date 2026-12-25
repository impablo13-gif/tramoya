# Arquitectura y decisiones

React 19, TypeScript estricto y Vite. Sin servidor: todo ocurre en el navegador.

| Pieza | Archivo |
| --- | --- |
| Modelo, tiempos, dividir, recortar, migrar | `src/model.ts` |
| Pintor único (vista previa, miniaturas, presentador, exportación) | `src/render.ts` |
| Decodificación y reproducción | `src/media.ts` |
| MP4, PDF y PNG | `src/exporter.ts` |
| IndexedDB, versiones, copia `.tramoya` | `src/db.ts` |
| Estado e historial | `src/store.ts` |
| Catálogo | `src/catalog/` |
| Interfaz | `src/ui/` (`Mobile.tsx`: teléfono; `Dock.tsx`: telestración) |

## Decisiones

1. **Un solo pintor en Canvas 2D.** Lo que se ve y lo que se exporta salen del mismo código. Diferencia medida: 4,51 de 255 como máximo.
2. **Tiempo en enteros de 1/120000 s.** Exacto a 24, 25, 30, 50 y 60 fotogramas/s; no acumula error.
3. **Marcas ancladas al clip.** Guardan el tiempo del archivo y coordenadas relativas a su imagen. Recortar, mover, acelerar o reencuadrar arrastra la marca. Las no ancladas siguen el tiempo de la escena.
4. **Las transiciones no alargan el proyecto.** Ocupan el principio de la escena entrante; la saliente queda en su último fotograma.
5. **Historial por instantáneas** inmutables, común a las tres vistas. Un gesto es un paso.
6. **WebCodecs con mediabunny y jsPDF**, sin servidor. Remotion no se evaluó con un prototipo: su licencia no es libre para todos los usos y este motor cubrió la fase.
7. **Conflicto entre pestañas por número de revisión**: avisa y deja elegir; no sobrescribe.
8. **Temas por referencia** (`@fg`, `@titulo`): cambiar la paleta actualiza todo salvo lo que se coloreó a mano.
9. **Una aplicación, dos interfaces.** Móvil y escritorio comparten modelo, pintor, estado y paneles; cambia la distribución. No hay funciones exclusivas de una de ellas, salvo la ventana pública del presentador (escritorio).
10. **Vías alternativas para móvil.** Color píxel a píxel si Canvas no tiene `filter`; volumen con Web Audio si `volume` es de solo lectura (iPhone); AAC en WebAssembly si falta el codificador; `<canvas>` en lugar de `OffscreenCanvas`. Exportar MP4 exige WebCodecs de vídeo: sin él quedan PDF, PNG y copia editable.
11. **Ver antes de aplicar.** La prueba se pinta sobre una copia del proyecto; solo «Aplicar» toca el historial.

## Límites conocidos

- La exportación se compone en memoria: un vídeo muy largo puede agotarla. No hay prueba con archivos de varios GB.
- Cambiar la velocidad cambia el tono de la voz.
- PDF: cada página es una imagen con texto seleccionable encima; no contiene vectores ni enlaces.
- Exporta H.264/AAC en MP4 hasta 1080p. Sin proxy para 4K.
- Aparece un aviso de tamaño al compilar: la aplicación se carga en un solo bloque (328 kB comprimida).
