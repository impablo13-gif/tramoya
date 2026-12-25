# Matriz de cobertura

Referencias del prompt: PR-01 Canva Presentations, AV-01 guía de CapCut, AV-02 CapCut Desktop, VR-01 Clipchamp, VR-02 comparativa de Clipchamp; TE y RO son requisitos propios. **Esas webs no se han vuelto a consultar**: la columna de referencia procede del prompt (25-12-2026) y no acredita planes, regiones ni disponibilidad. La investigación de fase 0 queda parcial.

«Validada» exige una prueba ejecutada; «implementada» significa que está en la aplicación sin prueba completa.

Resumen: 18 validada, 12 prevista, 5 implementada, 5 parcial, 2 dependiente de terceros.

| ID | Función | Vista | Fase | Estado | Prueba o nota |
| --- | --- | --- | ---: | --- | --- |
| PR-01.01 | Láminas: crear, duplicar, reordenar, ocultar, secciones | Presentaciones | 1 | validada | e2e 1 (ocultar y secciones: sin prueba propia) |
| PR-01.02 | Plantillas: 12 presentaciones y 12 vídeos | Todas | 1 | validada | catálogo, e2e 1 |
| PR-01.03 | Elementos con procedencia (250 o más), 12 fuentes, 24 paletas, 12 pares, 8 efectos, 6 transiciones | Todas | 1 | validada | catálogo |
| PR-01.04 | Búsqueda en español con sinónimos, filtros y favoritos | Todas | 1 | validada | catálogo, e2e 1 |
| PR-01.05 | Tablas y gráficos con datos editables | Todas | 1 | implementada |  |
| PR-01.06 | Capas, grupos, bloqueo, imán, alinear | Todas | 1 | parcial | Falta distribuir y guías propias |
| PR-01.07 | Texto: efectos, interlineado, tracking, acento por fragmento | Todas | 1 | parcial | Falta formato rico por fragmento y texto en curva |
| PR-01.08 | Notas, reloj, lámina siguiente, dibujo en directo | Presentaciones | 1 | validada | e2e 1; ventana pública separada sin probar |
| PR-01.09 | PDF con texto seleccionable | Exportar | 1 | validada | e2e 1 |
| PR-01.10 | PNG por lámina | Exportar | 1 | implementada |  |
| PR-01.11 | Páginas maestras, cabecera, pie, numeración, enlaces | Presentaciones | 2 | prevista |  |
| PR-01.12 | PPTX | Exportar | 2 | prevista |  |
| PR-01.13 | Colecciones, marcas y paquetes de equipo | Catálogo | 2 | prevista |  |
| AV-01.01 | Varias pistas, mover, recortar, dividir, velocidad, congelar | Avanzado | 1 | validada | e2e 1 y 2; congelar sin prueba propia |
| AV-01.02 | Fotogramas clave con curva | Avanzado | 1 | validada | e2e 1 |
| AV-01.03 | Volumen y fundidos de audio | Avanzado | 1 | implementada |  |
| AV-01.04 | Filtros de color básicos | Avanzado | 1 | parcial | Faltan niveles, curvas, HSL y LUT |
| AV-01.05 | MP4 H.264/AAC hasta 1080p | Exportar | 1 | validada | e2e 1 y 2 |
| AV-01.06 | Insertar, sobrescribir, ripple, roll, slip, slide, multicámara, marcadores, forma de onda | Avanzado | 2 | prevista |  |
| AV-01.07 | Máscaras (forma, borde suave, invertir), croma, modos de mezcla | Todas | 2 | parcial | Máscaras: e2e 5 y 6. Faltan croma, mezcla y animar la máscara |
| AV-01.08 | Reducción de ruido, ducking, normalización, paneo | Avanzado | 2 | prevista |  |
| AV-01.09 | Curvas de velocidad, reverso, estabilización | Avanzado | 3 | prevista |  |
| AV-02.01 | Cambio de proporción del proyecto | Todas | 1 | implementada | Prueba de modelo; sin reencuadre automático |
| AV-02.02 | Subtítulos automáticos y traducción | Rápido | 3 | prevista | Exige modelo local o servicio |
| AV-02.03 | Seguimiento automático | Avanzado | 3 | prevista |  |
| AV-02.04 | Imagen o vídeo generados con IA | Todas | 4 | dependiente de terceros | Coste y envío de datos: requiere autorización |
| VR-01.01 | Importar vídeo, imagen y audio | Rápido | 1 | validada | e2e 1 y 3 |
| VR-01.02 | Grabar voz | Rápido | 1 | parcial | Validada con micrófono sintético |
| VR-01.03 | Grabar pantalla y cámara | Rápido | 1 | implementada | Sin probar con dispositivos reales |
| VR-01.04 | Subtítulos manuales, SRT y WebVTT | Todas | 1 | validada | e2e 1; importar y exportar solo en modelo |
| VR-01.05 | Texto a voz, teleprompter | Rápido | 3 | prevista |  |
| VR-01.06 | Proxies, WebM, GIF, 4K | Exportar | 3 | prevista |  |
| VR-02.01 | Editar desde la transcripción | Rápido | 3 | prevista | Depende de AV-02.02 |
| VR-02.02 | Colaboración, nube, publicación | Todas | 4 | dependiente de terceros | Requiere autorización |
| TE.01 | 20 herramientas: flechas, zonas, conos, fichas, foco, lupa… | Todas | 1 | validada | e2e 2; no se prueban las 20 una a una |
| TE.02 | Marcas temporizadas y ancladas al clip | Todas | 1 | validada | e2e 2 |
| TE.03 | Seguimiento manual con corrección | Avanzado | 1 | validada | e2e 2 |
| TE.04 | Pista 40 × 20 editable, media pista, vertical, parquet, leyenda | Todas | 1 | validada | e2e 2; variantes sin prueba propia |
| TE.05 | Borrador por objeto parcial, marcas en grabación en directo | Todas | 2 | prevista |  |
| MO.01 | Interfaz móvil vertical y horizontal con gestos y controles numéricos | Todas | 1 | validada | e2e 5 en Chrome con perfil de teléfono; sin iPhone ni Android físicos |
| MO.02 | Vista previa de plantillas, paletas, fuentes, transiciones y efectos antes de aplicar | Todas | 1 | validada | e2e 1 y 5 (plantilla, paleta, transición) |
| RO.01 | Autoguardado, versiones, conflicto, relink, copia .tramoya | Todas | 1 | validada | e2e 1 y 3; restaurar versión sin prueba propia |

## Fases

- **0**: motor y exportación reproducible, validados. Investigación de referencias, parcial.
- **1**: usable; el escenario principal y los conteos de catálogo pasan.
- **2**: empezada por las máscaras.
- **3 y 4**: sin empezar.

Siguiente paso: probar en un iPhone y un Android reales, y con un vídeo de partido real y con micrófono, cámara y pantalla reales. Después, fase 2 empezando por PPTX y edición ripple.
