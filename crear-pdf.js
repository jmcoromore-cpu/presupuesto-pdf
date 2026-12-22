// Dibuja el presupuesto en PDF. Medidas en puntos sobre A4, tomadas del presupuesto original.

const GRIS = 127, OSCURO = 64;
const ARRIBA = 45.5;      // donde empieza el contenido en las páginas 2 en adelante
const ABAJO = 785;        // límite inferior antes del número de página
const ALTO_CAPITULO = 51.8, ALTO_TOTAL_CAPITULO = 22.4, ALTO_TOTAL = 35;
const X_DESC = 135.1, ANCHO_DESC = 242;

function numero(n) {
  const [entero, dec] = Math.abs(redondear(n)).toFixed(2).split(".");
  return (redondear(n) < 0 ? "-" : "") + entero.replace(/\B(?=(\d{3})+$)/g, ".") + "," + dec;
}
const euros = (n) => numero(n) + " €";

function crearPdf({ encabezado: h, capitulos, total }) {
  const doc = new jspdf.jsPDF({ unit: "pt", format: "a4", compress: true, putOnlyUsedFonts: true });
  for (const [archivo, estilo] of [["regular", "normal"], ["negrita", "bold"]]) {
    doc.addFileToVFS(archivo + ".ttf", RECURSOS[archivo]);
    doc.addFont(archivo + ".ttf", "Carlito", estilo);
  }
  doc.setProperties({ title: [h.codigo, h.nombre].filter(Boolean).join(" ") || "Presupuesto" });

  // Escribe un texto. "y" es la parte alta de la letra. Con "max" reduce el tamaño hasta que quepa.
  function texto(t, x, y, { tam = 10, color = OSCURO, alinear = "left", estilo = "bold", raya = false, max } = {}) {
    if (!t) return 0;
    doc.setFont("Carlito", estilo);
    doc.setFontSize(tam);
    let ancho = doc.getTextWidth(t);
    if (max && ancho > max) {
      doc.setFontSize((tam * max) / ancho);
      ancho = max;
    }
    doc.setTextColor(color);
    const x0 = alinear === "right" ? x - ancho : alinear === "center" ? x - ancho / 2 : x;
    doc.text(t, x0, y + tam * 0.75);
    if (raya) {
      doc.setFillColor(color);
      doc.rect(x0, y + tam * 0.84, ancho, tam >= 14 ? 0.96 : tam >= 11 ? 0.72 : 0.6, "F");
    }
    return ancho;
  }
  const titulo = (t, x, y, opciones) => texto(t, x, y, { color: GRIS, raya: true, ...opciones });

  // En gris, para que se vean tan finas como en el original en cualquier visor.
  function linea(y, discontinua) {
    doc.setFillColor(150);
    if (discontinua) for (let x = 32.4; x < 576; x += 3) doc.rect(x, y, 1.6, 0.12, "F");
    else doc.rect(29.4, y, 544.6, 0.12, "F");
  }

  function cabecera() {
    doc.addImage(RECURSOS.logo, "JPEG", 29.4, 50.3, 130.4, 48.8);
    texto(h.empresa, 359.5, 54.6, { tam: 6, color: GRIS, alinear: "center", estilo: "normal", max: 386 });
    texto(h.tipo, 571.7, 94.8, { alinear: "right", max: 380 });

    titulo("Referencia:", 33, 151.4);
    texto(h.referencia, 143.8, 151.4, { max: 350 });

    titulo("Cod presupuesto:", 33, 171.2);
    doc.setFont("Carlito", "bold");
    doc.setFontSize(10);
    const ancho = doc.getTextWidth(h.codigo || "");
    const x = ancho <= 100 ? 212.6 - ancho / 2 : 143.5;
    const anchoFinal = texto(h.codigo, x, 172, { max: 200 });
    if (h.responsable) {
      const guion = h.codigo ? Math.max(251.6, x + anchoFinal + 4) : 143.5;
      if (h.codigo) texto("-", guion, 172.1, { tam: 11 });
      const xResp = h.codigo ? guion + 8.2 : guion;
      texto(h.responsable, xResp, 172, { max: 500 - xResp });
    }

    titulo("Nombre de presupuesto:", 33, 191.2);
    texto(h.nombre, 143.5, 191.3, { max: 355 });

    titulo("Fecha de ejecución:", 33, 211);
    texto(h.fechaEjecucion, 176.6, 211.1, { alinear: "center", max: 120 });
    titulo("Nº GOM:", 271.1, 211);
    texto(h.gom, 314, 211.1, { max: 190 });

    titulo("Fecha entrega", 510.1, 168.5);
    texto(h.fechaEntrega, 539.6, 191.2, { alinear: "center", max: 66 });

    doc.setFillColor(0);
    doc.rect(29.4, 229.6, 541.4, 1.92, "F");
  }

  function cabeceraCapitulo(cap) {
    titulo("Cod Capítulo", 31.3, y + 3.9);
    titulo("Capítulo", 89.6, y + 3.9);
    texto(cap.codigo, 57.9, y + 18.1, { alinear: "center" });
    texto(cap.nombre, 89.8, y + 18.1);
    linea(y + 32);
    for (const [t, x] of [["Cod unidad", 37], ["Unidad", 95.2], ["Descripción", 133], ["Cantidad", 400.9], ["P. Unit", 464.4], ["P. Total", 525.5]]) {
      titulo(t, x, y + 37.7, { tam: 9 });
    }
    linea(y + ALTO_CAPITULO);
    y += ALTO_CAPITULO;
  }

  function partir(t, tam, estilo) {
    if (!t) return [];
    doc.setFont("Carlito", estilo);
    doc.setFontSize(tam);
    return doc.splitTextToSize(t, ANCHO_DESC);
  }

  // Calcula las líneas de texto y el alto de una partida.
  function medir(l) {
    const desc = partir(l.descripcion, 8, "bold"), obs = partir(l.observaciones, 10, "normal");
    const altoDesc = Math.max(20.55, 8.5 + 9.7 * desc.length);
    return { ...l, desc, obs, altoDesc, alto: altoDesc + (obs.length ? 14.1 + 12.2 * (obs.length - 1) : 0) };
  }

  function partida(l) {
    const t = y + 3.5, o = { tam: 8 };
    texto(l.codigo, 56.25, t, { ...o, alinear: "center" });
    texto(l.unidad, 108.95, t, { ...o, alinear: "center" });
    l.desc.forEach((d, i) => texto(d, X_DESC, t + 9.7 * i, o));
    texto(numero(l.cantidad), 447.8, t, { ...o, alinear: "right" });
    texto(euros(l.precio), 499.3, t, { ...o, alinear: "right" });
    texto(euros(l.total), 570.9, t, { ...o, alinear: "right" });
    l.obs.forEach((d, i) => texto(d, X_DESC, y + l.altoDesc + 0.4 + 12.2 * i, { estilo: "normal" }));
    y += l.alto;
    linea(y, true);
  }

  function asegurar(alto) {
    if (y + alto > ABAJO) {
      doc.addPage();
      y = ARRIBA;
    }
  }

  cabecera();
  let y = 232.6;
  capitulos.forEach((cap, i) => {
    const lineas = cap.lineas.map(medir);
    // La última partida va siempre junto a los totales, para que no queden solos en otra página.
    const necesario = (n) =>
      lineas[n].alto + (n < lineas.length - 1 ? 0 : ALTO_TOTAL_CAPITULO + (i < capitulos.length - 1 ? 0 : ALTO_TOTAL));
    asegurar(ALTO_CAPITULO + necesario(0));
    cabeceraCapitulo(cap);
    lineas.forEach((l, n) => {
      if (n) asegurar(necesario(n));
      partida(l);
    });
    titulo("TOTAL CAPÍTULO:", 145.6, y + 9.7, { tam: 11 });
    titulo(cap.nombre, 231.7, y + 9.7, { tam: 11 });
    titulo(euros(cap.total), 569.7, y + 9.7, { tam: 11, alinear: "right" });
    y += ALTO_TOTAL_CAPITULO;
  });
  titulo("TOTAL PRESUPUESTO: ", 333.2, y + 10.5, { tam: 14 });
  texto(euros(total), 568.3, y + 10.5, { tam: 14, alinear: "right", raya: true });

  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    texto(`Página ${p} de ${paginas}`, 569.5, 799.1, { alinear: "right", estilo: "normal" });
  }
  return doc;
}
