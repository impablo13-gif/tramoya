# Tramoya

Editor de presentaciones, vídeo y telestración sobre un mismo proyecto. Funciona en local, en español y sin cuentas ni servicios de pago.

## Abrirlo

Doble clic en **`Abrir Tramoya.cmd`**. Se abre en `http://localhost:5210`. Deja abierta la ventana negra mientras trabajas.

A mano (Node.js 22 o posterior):

```
npm ci
npm run build
npm start
```

Para programar: `npm run dev`. Tras cambiar el código, repite `npm run build`; el lanzador usa la última compilación.

## Las tres vistas

- **Presentaciones**: láminas, notas, transiciones y vista de presentador.
- **Vídeo rápido**: soltar o grabar clips, recortar, ordenar.
- **Vídeo avanzado**: pistas, fotogramas clave, volumen, velocidad y marcas ancladas al clip.

Las tres editan el mismo proyecto; deshacer funciona entre ellas.

## En el móvil

La interfaz cambia sola en pantallas pequeñas: lienzo arriba, barra inferior según lo que tengas seleccionado y paneles que suben desde abajo. En horizontal, la línea de tiempo ocupa el lado derecho. Un dedo mueve, dos dedos amplían o giran; todo se puede ajustar también con números. Para tenerla como una aplicación, usa «Añadir a pantalla de inicio».

La primera vez necesita conexión. Los proyectos se quedan en el móvil: para pasarlos al ordenador, exporta una copia editable.

## Dónde están tus proyectos

En el almacenamiento de **ese navegador y esa dirección** (`localhost:5210` o la web publicada; no se comparten). Otro navegador, otro puerto o borrar los datos de navegación los deja fuera de alcance. Guarda lo importante desde **Exportar → Copia editable** (`.tramoya`, incluye los medios).

## Comprobar que funciona

```
npm test                    # modelo y catálogo
node scripts/e2e.mjs 1 2 3  # recorrido, telestración, robustez
node scripts/e2e.mjs 5 6    # recorrido móvil, vías alternativas del motor
node scripts/e2e.mjs 4      # teclado y rendimiento, solo y sin carga
```

Las pruebas e2e necesitan Chrome y FFmpeg instalados y el puerto 5210 libre.

## Más

[Cobertura](docs/COBERTURA.md), [Arquitectura](docs/ARQUITECTURA.md), [Pruebas](docs/PRUEBAS.md), [Licencias](docs/LICENCIAS.md), [Skills](docs/SKILLS.md). Ejemplo: `ejemplos/demo.tramoya`.

## Publicar en la web

La aplicación publicada (https://impablo13-gif.github.io/tramoya/) es la rama `gh-pages`, que solo contiene la compilación. Subir `main` no la actualiza; para hacerlo, desde Git Bash:

```bash
npm test && npm run build && touch dist/.nojekyll && cd dist \
  && git init -q -b gh-pages && git config user.email "$(git -C .. config user.email)" \
  && git add -A && git commit -qm "Publicar Tramoya" \
  && git push -f https://github.com/impablo13-gif/tramoya.git gh-pages; cd ..; rm -rf dist/.git
```
