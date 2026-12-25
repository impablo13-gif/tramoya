# Pruebas · 25 de diciembre de 2026

Equipo: AMD Ryzen 5 7530U, 15 GB, Windows 11, Chrome 159 sin ventana. Medios sintéticos generados con FFmpeg.

| Criterio | Resultado |
| --- | --- |
| 15 pruebas de modelo y catálogo | Pasan |
| Tipos y compilación | Sin errores |
| 1. Proyecto compartido entre las tres vistas, con recarga idéntica | Pasa |
| 2. Telestración: flecha 2–5 s y zona 7–9 s | Exactas al fotograma; se mantienen con recorte, 2× y escena duplicada |
| 2. Zona sobre parquet, seguimiento manual corregido | Pasa |
| 3. Vista previa frente a MP4 | Diferencia media máxima 4,51 de 255 |
| 3. Sincronía de audio | Desfase máximo 6,0 ms |
| 4. Búsquedas, filtros, favorito, abrir y sustituir plantilla | Pasa |
| 5. Micrófono denegado, archivo corrupto, fuente ausente, medio perdido, cierre al guardar, cancelar, dos pestañas | Pasa |
| 5. Falta de espacio | Pasa con el error **simulado** |
| 5. Migración | Solo con un proyecto **sintético**; no existe versión anterior real |
| 7. Recorrido móvil con eventos táctiles: presentación desde plantilla, clip recortado, flecha temporizada, MP4, PDF y copia | Pasa en Chrome con perfil de teléfono, 390 × 780 y 844 × 390 |
| 7. Nada se sale de la pantalla; botones y campos de 38 px o más (la mayoría, 44) | Pasa; se excluyen bloques de la línea de tiempo y muestras de color (36 px) |
| 7. MP4 con AAC sin codificador nativo | Pasa, con sonido |
| 7. Color sin `filter` frente al nativo | Diferencia media 0,01–0,99 de 255; desenfoque 5,21 |
| 7. Máscara dura, invertida y con borde suave | Pasa |
| 7. Motor WebKit con perfil de iPhone 15 (comprobación manual) | Interfaz, telestración, temas y PDF funcionan. Ese WebKit no trae WebCodecs: MP4 sin comprobar |
| 6. Teclado, foco visible, controles con nombre, contraste de paletas ≥ 4,5 | Pasa |

## Archivos conservados en `ejemplos/`

| Archivo | Contenido |
| --- | --- |
| `demo.pdf` | 5 páginas, 960 × 540 pt, texto con tildes seleccionable (pdfinfo, pdftotext) |
| `demo.mp4` | 1920 × 1080, H.264 y AAC 48 kHz, 30 fotogramas/s, 870 fotogramas, 29,00 s de vídeo (contenedor 29,01 s) |
| `demo.tramoya` | El proyecto editable de ambos |

## Rendimiento

| Medida (ms) | p50 | p95 |
| --- | ---: | ---: |
| Búsqueda en catálogo | 31,8 | 295,3 |
| 30 láminas, desplazar cabezal | 49,9 | 74,0 |
| 30 láminas, editar | 33,3 | 50,6 |
| 1080p, por cuadro al reproducir | 16,7 | 16,8 |
| 1080p, desplazar cabezal | 33,3 | 33,5 |
| 4K sin proxy, por cuadro al reproducir | 16,7 | 16,8 |
| 4K sin proxy, desplazar cabezal | 33,3 | 33,7 |

Medido con otras aplicaciones abiertas. Exportar los 29 s a 1080p tardó 20,5 s.

## Sin probar

Micrófono, cámara y pantalla reales; presentador con dos ventanas; partidos reales; archivos largos o de varios GB; fotogramas por segundo variables; Edge; **iPhone y Android físicos** (exportar MP4, grabar y volumen en Safari); rendimiento en un teléfono; lector de pantalla; exportar PNG y SRT desde la interfaz.
