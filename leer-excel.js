// Lee el Excel del baremo y devuelve { encabezado, capitulos, total, errores, avisos }.

// Nombre de cada familia tal y como sale en el presupuesto.
// Si se añade una familia nueva al baremo, basta con añadirla aquí.
const FAMILIAS = {
  EM: "ELECTROMECÁNICO",
  ING: "INGENIERÍA",
  LOC: "LOCALIZACIÓN",
  MAT: "MATERIALES",
  OC: "OBRA CIVIL",
  PCT: "PROTECCIONES Y TELECONTROL",
  SEG: "SEGURIDAD",
  SG: "SERVICIOS GENERALES",
};

// Campos de la hoja "Encabezado": texto de la columna A -> nombre interno.
const CAMPOS = {
  "referencia": "referencia",
  "cod presupuesto": "codigo",
  "responsable": "responsable",
  "nombre de presupuesto": "nombre",
  "fecha de ejecucion": "fechaEjecucion",
  "fecha entrega": "fechaEntrega",
  "no gom": "gom",
  "tipo": "tipo",
  "datos de empresa": "empresa",
};

const normalizar = (t) =>
  String(t ?? "").replace(/º/g, "o").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[:.]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

const limpio = (t) => String(t ?? "").replace(/\s+/g, " ").trim();

// Redondeo a 2 decimales. El medio céntimo justo va al par (42,945 -> 42,94), como en el
// presupuesto original. Excel lo sube siempre, así que a la vista puede variar un céntimo.
function redondear(n) {
  const c = +(Math.abs(n) * 100).toFixed(6), e = Math.floor(c);
  const r = c - e === 0.5 ? e + (e % 2) : Math.round(c);
  return (Math.sign(n) * r) / 100;
}

function celda(hoja, fila, col) {
  return col < 0 ? undefined : hoja[XLSX.utils.encode_cell({ r: fila, c: col })];
}

function valor(hoja, fila, col) {
  const c = celda(hoja, fila, col);
  return c && c.t !== "e" ? c.v : undefined;
}

function leerEncabezado(libro, errores, avisos) {
  const datos = {};
  const nombreHoja = libro.SheetNames.find((n) => normalizar(n) === "encabezado");
  if (!nombreHoja) {
    errores.push('Falta la hoja "Encabezado". Usa la plantilla que la incluye.');
    return datos;
  }
  const hoja = libro.Sheets[nombreHoja];
  const rango = XLSX.utils.decode_range(hoja["!ref"] || "A1");
  for (let f = 0; f <= rango.e.r; f++) {
    const campo = CAMPOS[normalizar(valor(hoja, f, 0))];
    if (!campo) continue;
    let v = valor(hoja, f, 1);
    if (campo.startsWith("fecha") && typeof v === "number") {
      const d = XLSX.SSF.parse_date_code(v);
      v = [String(d.d).padStart(2, "0"), String(d.m).padStart(2, "0"), d.y].join("/");
    }
    datos[campo] = limpio(v);
  }
  const vacios = [["codigo", "Cod presupuesto"], ["nombre", "Nombre de presupuesto"], ["fechaEntrega", "Fecha entrega"]]
    .filter(([k]) => !datos[k]).map(([, n]) => n);
  if (vacios.length) avisos.push("Sin rellenar en Encabezado: " + vacios.join(", ") + ".");
  return datos;
}

// Busca la hoja que tiene una fila de títulos con "Código" y "CANTIDAD".
function buscarBaremo(libro) {
  for (const nombre of libro.SheetNames) {
    const hoja = libro.Sheets[nombre];
    if (!hoja["!ref"]) continue;
    const rango = XLSX.utils.decode_range(hoja["!ref"]);
    for (let f = 0; f <= Math.min(rango.e.r, 10); f++) {
      const titulos = [];
      for (let c = 0; c <= rango.e.c; c++) titulos.push(normalizar(valor(hoja, f, c)));
      const col = (t) => titulos.indexOf(t);
      if (col("codigo") >= 0 && col("cantidad") >= 0) {
        return {
          hoja, nombre, desde: f + 1, hasta: rango.e.r,
          familia: col("familia"), codigo: col("codigo"), unidad: col("unidad"), cantidad: col("cantidad"),
          descripcion: col("descripcion"), precio: col("precio unidad"), total: col("total"),
          observaciones: titulos.findIndex((t) => t.startsWith("observaciones")),
        };
      }
    }
  }
  return null;
}

// Los totales suman los importes ya redondeados, para que el PDF cuadre al sumarlo a mano.
const sumar = (cosas) => redondear(cosas.reduce((s, x) => s + x.total, 0));

function leerExcel(datosArchivo) {
  const libro = XLSX.read(datosArchivo, { type: "array" });
  const errores = [], avisos = [];
  const encabezado = leerEncabezado(libro, errores, avisos);
  const vacio = { encabezado, capitulos: [], total: 0, errores, avisos };

  const b = buscarBaremo(libro);
  if (!b) {
    errores.push('No encuentro la hoja del baremo (con las columnas "Código" y "CANTIDAD").');
    return vacio;
  }
  for (const [k, titulo] of [["familia", "Familia"], ["descripcion", "Descripción"], ["precio", "Precio unidad"]]) {
    if (b[k] < 0) errores.push(`Falta la columna "${titulo}" en la hoja ${b.nombre}.`);
  }
  if (errores.length) return vacio;

  const porFamilia = new Map();
  for (let f = b.desde; f <= b.hasta; f++) {
    const c = celda(b.hoja, f, b.cantidad);
    if (!c || c.v === undefined || limpio(c.v) === "" || c.v === 0) continue;

    const codigo = limpio(valor(b.hoja, f, b.codigo));
    const donde = `${codigo || "Sin código"} (fila ${f + 1})`;
    if (c.t !== "n") { errores.push(`${donde}: la cantidad no es un número.`); continue; }
    const familia = limpio(valor(b.hoja, f, b.familia)).toUpperCase();
    if (!familia) { errores.push(`${donde}: no tiene familia en la columna A, así que no hay K ni precio.`); continue; }
    const precio = valor(b.hoja, f, b.precio);
    if (typeof precio !== "number") {
      errores.push(`${donde}: no tiene precio calculado. Abre el Excel, revisa la fila y guárdalo.`);
      continue;
    }
    const cantidad = c.v, total = redondear(cantidad * precio);
    const totalExcel = valor(b.hoja, f, b.total);
    if (typeof totalExcel === "number" && Math.abs(totalExcel - total) > 0.011) {
      avisos.push(`${donde}: el TOTAL del Excel no coincide con cantidad × precio. En el PDF sale cantidad × precio.`);
    }
    if (!porFamilia.has(familia)) porFamilia.set(familia, []);
    porFamilia.get(familia).push({
      codigo, cantidad, precio, total,
      unidad: limpio(valor(b.hoja, f, b.unidad)),
      descripcion: limpio(valor(b.hoja, f, b.descripcion)),
      observaciones: String(valor(b.hoja, f, b.observaciones) ?? "").trim(),
    });
  }

  const orden = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const capitulos = [...porFamilia].sort((x, y) => orden(x[0], y[0])).map(([codigo, lineas]) => {
    if (!FAMILIAS[codigo]) avisos.push(`La familia ${codigo} no tiene nombre asignado; sale con su código.`);
    lineas.sort((x, y) => orden(x.codigo, y.codigo));
    return { codigo, nombre: FAMILIAS[codigo] || codigo, lineas, total: sumar(lineas) };
  });
  if (!capitulos.length && !errores.length) errores.push("No hay ninguna cantidad puesta en el baremo.");
  return { encabezado, capitulos, total: sumar(capitulos), errores, avisos };
}
