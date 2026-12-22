# Presupuesto en PDF

Página web que convierte el Excel del baremo en el presupuesto en PDF. Se sube el Excel y se descarga el PDF. Todo ocurre en el navegador: no hay servidor y el Excel no sale del ordenador.

##  Uso

1. Abre `PLANTILLA_PRESUPUESTO.xlsx` y guárdala con otro nombre.
2. Rellena las celdas amarillas de la hoja **Encabezado**.
3. En la hoja **SSEE**, pon las cantidades en la columna **CANTIDAD**. Si una partida necesita una nota, escríbela en **Observaciones** (columna O).
4. Guarda el Excel, súbelo a la página y descarga el PDF.

Salen todas las partidas con cantidad, también las que estén ocultas por un filtro. Se agrupan por la familia de la columna A y se ordenan por código.

## Publicar en GitHub Pages

1. Crea un repositorio y sube todo el contenido de esta carpeta, con `index.html` en la raíz.
2. En **Settings > Pages**, elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`, y guarda.
3. Al cabo de un momento, la dirección de la página aparece ahí mismo.

También funciona sin publicar: descarga la carpeta y abre `index.html` con doble clic.

**No subas el Excel al repositorio si es público**: contiene los precios. `.gitignore` excluye los Excel y los PDF si usas git, pero no si los arrastras a la web de GitHub.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html`, `estilos.css`, `app.js` | La página |
| `leer-excel.js` | Lee el Excel y agrupa por familias. Aquí están los nombres de las familias (`FAMILIAS`) |
| `crear-pdf.js` | Dibuja el PDF |
| `libs/` | Librerías, logo y fuentes |

Los precios y las K no están en el código: salen del Excel. Si cambian las K, basta con cambiarlas en la hoja `Ks Huelva`.

## Licencias de terceros

SheetJS (Apache 2.0), jsPDF (MIT) y la fuente Carlito (SIL Open Font License 1.1). Los textos están en `libs/licencias/`.
