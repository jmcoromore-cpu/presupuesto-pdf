const zona = document.getElementById("zona");
const entrada = document.getElementById("archivo");
const resultado = document.getElementById("resultado");
let enlacePdf = null;

function crear(etiqueta, props = {}, ...hijos) {
  const e = Object.assign(document.createElement(etiqueta), props);
  e.append(...hijos);
  return e;
}

function lista(clase, titulo, mensajes) {
  return crear("div", { className: clase }, crear("p", {}, titulo),
    crear("ul", {}, ...mensajes.map((m) => crear("li", {}, m))));
}

function nombrePdf(h) {
  const base = [h.codigo, h.nombre].filter(Boolean).join(" ") || "Presupuesto";
  return base.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 120).trim() + ".pdf";
}

async function procesar(archivo) {
  if (!archivo) return;
  if (enlacePdf) URL.revokeObjectURL(enlacePdf);
  enlacePdf = null;
  resultado.hidden = false;
  resultado.replaceChildren("Creando el PDF…");
  try {
    const p = leerExcel(new Uint8Array(await archivo.arrayBuffer()));
    const contenido = [];
    if (p.errores.length) {
      contenido.push(lista("error", "No se ha creado el PDF. Corrige esto en el Excel y vuelve a subirlo:", p.errores));
    } else {
      enlacePdf = URL.createObjectURL(crearPdf(p).output("blob"));
      contenido.push(crear("h2", {}, p.encabezado.nombre || "Presupuesto"));
      if (p.avisos.length) contenido.push(lista("aviso", "Revisa antes de enviarlo:", p.avisos));
      const filas = p.capitulos.map((c) => crear("tr", {}, crear("td", {}, c.nombre), crear("td", {}, euros(c.total))));
      filas.push(crear("tr", { className: "total" }, crear("td", {}, "Total"), crear("td", {}, euros(p.total))));
      contenido.push(crear("table", {}, crear("tbody", {}, ...filas)));
      contenido.push(crear("a", { className: "boton", href: enlacePdf, download: nombrePdf(p.encabezado) }, "Descargar PDF"));
    }
    resultado.replaceChildren(...contenido);
  } catch (e) {
    console.error(e);
    resultado.replaceChildren(lista("error", "No se ha podido leer el archivo.",
      ["Comprueba que es un Excel (.xlsx) sin contraseña y que no está dañado."]));
  }
}

entrada.addEventListener("change", () => {
  procesar(entrada.files[0]);
  entrada.value = ""; // permite volver a subir el mismo archivo ya corregido
});
// Evita que, si se suelta fuera del recuadro, el navegador abra el archivo.
for (const ev of ["dragover", "drop"]) document.addEventListener(ev, (e) => e.preventDefault());
zona.addEventListener("dragover", () => zona.classList.add("encima"));
zona.addEventListener("dragleave", () => zona.classList.remove("encima"));
zona.addEventListener("drop", (e) => {
  zona.classList.remove("encima");
  procesar(e.dataTransfer.files[0]);
});
