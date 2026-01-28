/***********************
 * CONFIG
 ***********************/
const API_BASE = "http://localhost:3000/api";
const CASE_ID = "demo-case-id";
let ACTIVE_STEP = 1;

/***********************
 * STEPS (15)
 ***********************/
const STEPS = [
  { stepNo: 1, title: "Registrado", subtitle: "Estado inicial de la postulación", status: "PENDING", hasBatch: false },
  { stepNo: 2, title: "Pruebas de Datos e-CF", subtitle: "Ejecución de pruebas de datos", status: "PENDING", hasBatch: true },
  { stepNo: 3, title: "Pruebas Aprob./Rech. Comercial", subtitle: "Evaluación comercial del set", status: "PENDING", hasBatch: true },
  { stepNo: 4, title: "Pruebas Simulación e-CF", subtitle: "Simulación de emisión", status: "PENDING", hasBatch: true },
  { stepNo: 5, title: "Simulación Representación", subtitle: "Representación impresa", status: "PENDING", hasBatch: false },
  { stepNo: 6, title: "Validación Representación", subtitle: "Validación oficial PDF", status: "PENDING", hasBatch: false },
  { stepNo: 7, title: "URL Servicios Prueba", subtitle: "URLs ambiente prueba", status: "PENDING", hasBatch: false },
  { stepNo: 8, title: "Inicio Prueba Recepción", subtitle: "Listo para recibir", status: "PENDING", hasBatch: false },
  { stepNo: 9, title: "Recepción e-CF", subtitle: "Recepción y acuses", status: "PENDING", hasBatch: false },
  { stepNo: 10, title: "Inicio Aprobaciones Comerciales", subtitle: "Inicio pruebas receptor", status: "PENDING", hasBatch: false },
  { stepNo: 11, title: "Recepción Aprobación Comercial", subtitle: "Recepción de respuestas", status: "PENDING", hasBatch: false },
  { stepNo: 12, title: "URL Producción", subtitle: "URLs productivas", status: "PENDING", hasBatch: false },
  { stepNo: 13, title: "Declaración Jurada", subtitle: "Generar, firmar y enviar", status: "PENDING", hasBatch: false },
  { stepNo: 14, title: "Verificación Contribuyente", subtitle: "Checklist final", status: "PENDING", hasBatch: false },
  { stepNo: 15, title: "Finalizado", subtitle: "Cierre del caso", status: "PENDING", hasBatch: false }
];

// items por paso (vacío por defecto)
const itemsByStep = {};
STEPS.forEach(s => itemsByStep[s.stepNo] = []);
function getItemsForStep(stepNo){ return itemsByStep[stepNo] || []; }
function setItemsForStep(stepNo, arr){ itemsByStep[stepNo] = arr; }

/***********************
 * HELPERS
 ***********************/
function escapeXml(val){
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
function isDGIIEmpty(v){
  if (v === null || v === undefined) return true;
  const s = String(v).trim();
  if (!s) return true;
  if (s.toLowerCase() === "#e") return true;
  if (s.toLowerCase() === "nan") return true;
  return false;
}
function cleanDGII(v){
  return isDGIIEmpty(v) ? "" : String(v).trim();
}
function col(row, name){
  return cleanDGII(row?.[name]);
}
function tag(name, value){
  const v = cleanDGII(value);
  if(!v) return "";
  return `<${name}>${escapeXml(v)}</${name}>`;
}
function tagNum(name, value){
  const v = cleanDGII(value);
  if(!v) return "";
  return `<${name}>${escapeXml(v)}</${name}>`;
}

/***********************
 * VALIDACIÓN mínima (solo para WARNING visual)
 ***********************/
const REQUIRED_BY_TIPO = {
  "31": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal"],
  "32": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal"],
  "33": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal","NCFModificado","CodigoModificacion"],
  "34": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal","NCFModificado","CodigoModificacion"],
  "41": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal"],
  "43": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal"],
  "44": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal"],
  "45": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal"],
  "46": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal"],
  "47": ["TipoeCF","ENCF","RNCEmisor","RazonSocialEmisor","FechaEmision","MontoTotal"],
};
function validateRowByTipo(row){
  const tipo = col(row, "TipoeCF");
  const req = REQUIRED_BY_TIPO[tipo] || ["TipoeCF","ENCF","RNCEmisor","FechaEmision"];
  const missing = req.filter(k => isDGIIEmpty(row[k]));
  return { tipo, missing };
}

/***********************
 * UI HELPERS
 ***********************/
function log(msg){
  const el = document.getElementById("actionLog");
  if(el) el.textContent = "Estado: " + msg;
}
function statusChip(status){
  const s = (status || "PENDING").toUpperCase();
  if(s === "ACCEPTED") return `<span class="status-chip accepted"><i class="bi bi-check2-circle"></i> ACEPTADO</span>`;
  if(s === "WARNING")  return `<span class="status-chip warning"><i class="bi bi-exclamation-triangle"></i> CONDICIONAL</span>`;
  if(s === "REJECTED") return `<span class="status-chip rejected"><i class="bi bi-x-circle"></i> RECHAZADO</span>`;
  return `<span class="status-chip pending"><i class="bi bi-dot"></i> PENDIENTE</span>`;
}
function stepStatusIcon(status){
  if(status === "PASSED") return `<i class="bi bi-check-circle-fill text-success"></i>`;
  if(status === "WARNING") return `<i class="bi bi-exclamation-triangle-fill" style="color: var(--warn)"></i>`;
  if(status === "FAILED") return `<i class="bi bi-x-circle-fill text-danger"></i>`;
  if(status === "IN_PROGRESS") return `<i class="bi bi-hourglass-split" style="color: var(--accent)"></i>`;
  return `<i class="bi bi-circle" style="color: rgba(159,176,208,.7)"></i>`;
}

/***********************
 * RENDER
 ***********************/
function renderSteps(){
  const el = document.getElementById("stepsList");
  if(!el) return;

  el.innerHTML = STEPS.map(s => {
    const active = s.stepNo === ACTIVE_STEP ? "active" : "";
    return `
      <div class="step-item ${active}" data-step="${s.stepNo}">
        <div class="d-flex gap-2">
          <div class="step-dot">${s.stepNo}</div>
          <div class="flex-grow-1">
            <div class="d-flex align-items-center justify-content-between">
              <div class="step-title">${s.title}</div>
              <div>${stepStatusIcon(s.status)}</div>
            </div>
            <div class="step-sub">${s.subtitle}</div>
          </div>
        </div>
      </div>
    `;
  }).join("");

  [...el.querySelectorAll(".step-item")].forEach(node => {
    node.addEventListener("click", () => selectStep(Number(node.getAttribute("data-step"))));
  });
}

function renderHeader(){
  const step = STEPS.find(s => s.stepNo === ACTIVE_STEP);
  document.getElementById("stepTitle").textContent = step.title;
  document.getElementById("stepSubtitle").textContent = step.subtitle;
  document.getElementById("stepStatusPill").innerHTML = `<i class="bi bi-dot"></i> ${step.status}`;

  const items = getItemsForStep(ACTIVE_STEP);
  const hasAny = items.length > 0;
  document.getElementById("loadedPill").style.display = hasAny ? "inline-flex" : "none";
  document.getElementById("loadedCount").textContent = items.length;

  const hasXml = items.some(x => x.xml && x.xml.length > 0);
  const btnZip = document.getElementById("btnDownloadAll");
  if(btnZip) btnZip.disabled = !hasXml;
}

function renderGrid(){
  const step = STEPS.find(s => s.stepNo === ACTIVE_STEP);
  const items = getItemsForStep(ACTIVE_STEP);

  const grid = document.getElementById("batchGrid");
  const footer = document.getElementById("gridFooter");

  if(!step.hasBatch || items.length === 0){
    grid.innerHTML = `
      <div class="panel p-4 text-center" style="border-radius:16px;">
        <div class="mini">No hay registros generados para este paso.</div>
        <div class="mini mt-1">Sube el Excel DGII y presiona <b>Importar Excel</b> para generar el set.</div>
      </div>
    `;
    footer.textContent = `Paso ${ACTIVE_STEP} · 0 registros`;
    return;
  }

  const filter = document.getElementById("filterStatus").value;
  const q = document.getElementById("searchBox").value.trim().toLowerCase();

  let list = [...items];
  if(filter !== "ALL") list = list.filter(x => (x.status || "PENDING") === filter);
  if(q){
    list = list.filter(x =>
      String(x.tipo || "").includes(q) ||
      (x.encf || "").toLowerCase().includes(q) ||
      (x.rnc || "").toLowerCase().includes(q)
    );
  }

  grid.innerHTML = list.map(x => `
    <div class="card-soft p-3 test-card">
      ${statusChip(x.status)}
      <div class="card-title-row">
        <div class="fw-bold">#${x.idx} · Tipo ${x.tipo || "N/D"}</div>
      </div>

      <div class="kv mt-2">eNCF: <b>${x.encf || "N/D"}</b></div>
      <div class="kv">RNC: <b>${x.rnc || "N/D"}</b></div>

      <div class="d-flex gap-2 mt-3">
        <button class="btn btn-outline-soft btn-sm btn-view" data-id="${x.id}">
          <i class="bi bi-eye"></i> Ver
        </button>

        <button class="btn btn-outline-soft btn-sm btn-dl" data-id="${x.id}" ${x.xml ? "" : "disabled"}>
          <i class="bi bi-download"></i>
        </button>
      </div>
    </div>
  `).join("");

  [...grid.querySelectorAll(".btn-view")].forEach(btn => {
    btn.addEventListener("click", () => openDetails(btn.getAttribute("data-id")));
  });
  [...grid.querySelectorAll(".btn-dl")].forEach(btn => {
    btn.addEventListener("click", () => downloadXML(btn.getAttribute("data-id")));
  });

  footer.textContent = `Paso ${ACTIVE_STEP} · Mostrando ${list.length} de ${items.length}`;
}

/***********************
 * STEP SELECT
 ***********************/
function selectStep(stepNo){
  ACTIVE_STEP = stepNo;
  renderSteps();
  renderHeader();
  renderGrid();
  log(`Paso seleccionado: ${stepNo}`);
}

/***********************
 * EXCEL READER
 ***********************/
async function readExcelFile(file){
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const target = wb.SheetNames.includes("ECF") ? "ECF" : wb.SheetNames[0];
  const ws = wb.Sheets[target];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
  return { sheetName: target, rows };
}

/***********************
 * XML: builders (según aprobados)
 ***********************/
function buildTablaFormasPago(row){
  let filas = "";
  for(let n=1; n<=7; n++){
    const fp = col(row, `FormaPago[${n}]`);
    const mp = col(row, `MontoPago[${n}]`);
    if(!fp && !mp) continue;
    filas += `
      <FormaDePago>
        ${tag("FormaPago", fp)}
        ${tagNum("MontoPago", mp)}
      </FormaDePago>`;
  }
  if(!filas.trim()) return "";
  return `<TablaFormasPago>${filas}\n    </TablaFormasPago>`;
}

function buildIdDoc(tipo, row){
  // Secuencias exactas por tipo tomadas de tus XML aprobados
  const tablaFormas = buildTablaFormasPago(row);

  if(tipo === "43"){
    return `<IdDoc>
      ${tag("TipoeCF", tipo)}
      ${tag("eNCF", col(row, "ENCF"))}
      ${tag("FechaVencimientoSecuencia", col(row, "FechaVencimientoSecuencia"))}
    </IdDoc>`;
  }

  if(tipo === "34"){
    return `<IdDoc>
      ${tag("TipoeCF", tipo)}
      ${tag("eNCF", col(row, "ENCF"))}
      ${tag("IndicadorNotaCredito", col(row, "IndicadorNotaCredito"))}
      ${tag("TipoIngresos", col(row, "TipoIngresos"))}
      ${tag("TipoPago", col(row, "TipoPago"))}
    </IdDoc>`;
  }

  if(tipo === "45"){
    return `<IdDoc>
      ${tag("TipoeCF", tipo)}
      ${tag("eNCF", col(row, "ENCF"))}
      ${tag("FechaVencimientoSecuencia", col(row, "FechaVencimientoSecuencia"))}
      ${tag("IndicadorMontoGravado", col(row, "IndicadorMontoGravado"))}
      ${tag("TipoIngresos", col(row, "TipoIngresos"))}
      ${tag("TipoPago", col(row, "TipoPago"))}
    </IdDoc>`;
  }

  if(tipo === "41"){
    return `<IdDoc>
      ${tag("TipoeCF", tipo)}
      ${tag("eNCF", col(row, "ENCF"))}
      ${tag("FechaVencimientoSecuencia", col(row, "FechaVencimientoSecuencia"))}
      ${tag("IndicadorMontoGravado", col(row, "IndicadorMontoGravado"))}
      ${tag("TipoPago", col(row, "TipoPago"))}
      ${tablaFormas}
    </IdDoc>`;
  }

  if(tipo === "47"){
    return `<IdDoc>
      ${tag("TipoeCF", tipo)}
      ${tag("eNCF", col(row, "ENCF"))}
      ${tag("FechaVencimientoSecuencia", col(row, "FechaVencimientoSecuencia"))}
      ${tag("TipoPago", col(row, "TipoPago"))}
      ${tablaFormas}
    </IdDoc>`;
  }

  if(tipo === "46"){
    return `<IdDoc>
      ${tag("TipoeCF", tipo)}
      ${tag("eNCF", col(row, "ENCF"))}
      ${tag("FechaVencimientoSecuencia", col(row, "FechaVencimientoSecuencia"))}
      ${tag("TipoIngresos", col(row, "TipoIngresos"))}
      ${tag("TipoPago", col(row, "TipoPago"))}
      ${tag("FechaLimitePago", col(row, "FechaLimitePago"))}
      ${tag("TerminoPago", col(row, "TerminoPago"))}
      ${tablaFormas}
    </IdDoc>`;
  }

  // 31,32,33,44 comparten la misma secuencia aprobada
  // 33 incluye FechaVencimientoSecuencia y TablaFormasPago igual (y luego InformacionReferencia fuera del Encabezado)
  return `<IdDoc>
    ${tag("TipoeCF", tipo)}
    ${tag("eNCF", col(row, "ENCF"))}
    ${tipo === "31" ? tag("FechaVencimientoSecuencia", col(row, "FechaVencimientoSecuencia")) : ""}
    ${tipo === "33" ? tag("FechaVencimientoSecuencia", col(row, "FechaVencimientoSecuencia")) : ""}
    ${tipo === "44" ? tag("FechaVencimientoSecuencia", col(row, "FechaVencimientoSecuencia")) : ""}
    ${tipo === "32" ? "" : ""}

    ${tag("IndicadorMontoGravado", col(row, "IndicadorMontoGravado"))}
    ${tag("TipoIngresos", col(row, "TipoIngresos"))}
    ${tag("TipoPago", col(row, "TipoPago"))}
    ${tablaFormas}
  </IdDoc>`;
}

function buildTablaTelefonoEmisor(row){
  let telXml = "";
  for(let n=1; n<=3; n++){
    const t = col(row, `TelefonoEmisor[${n}]`);
    if(!t) continue;
    telXml += `\n      ${tag("TelefonoEmisor", t)}`;
  }
  if(!telXml.trim()) return "";
  return `<TablaTelefonoEmisor>${telXml}\n    </TablaTelefonoEmisor>`;
}

function buildEmisor(row, tipo){
  // Campos que existen en tus aprobados + existen en tu Excel (mismo nombre)
  // Ojo: FechaEmision en Emisor (en todos los aprobados)
  const parts = [];
  parts.push(tag("RNCEmisor", col(row, "RNCEmisor")));
  parts.push(tag("RazonSocialEmisor", col(row, "RazonSocialEmisor")));
  parts.push(tag("NombreComercial", col(row, "NombreComercial")));
  parts.push(tag("Sucursal", col(row, "Sucursal")));
  parts.push(tag("DireccionEmisor", col(row, "DireccionEmisor")));
  parts.push(tag("Municipio", col(row, "Municipio")));
  parts.push(tag("Provincia", col(row, "Provincia")));
  const tablaTel = buildTablaTelefonoEmisor(row);
  if(tablaTel) parts.push(tablaTel);
  parts.push(tag("CorreoEmisor", col(row, "CorreoEmisor")));
  parts.push(tag("WebSite", col(row, "WebSite")));
  parts.push(tag("ActividadEconomica", col(row, "ActividadEconomica")));
  parts.push(tag("CodigoVendedor", col(row, "CodigoVendedor")));
  parts.push(tag("NumeroFacturaInterna", col(row, "NumeroFacturaInterna")));
  parts.push(tag("NumeroPedidoInterno", col(row, "NumeroPedidoInterno")));
  parts.push(tag("ZonaVenta", col(row, "ZonaVenta")));
  parts.push(tag("RutaVenta", col(row, "RutaVenta")));

  // ✅ en tus aprobados SIEMPRE está en Emisor
  parts.push(tag("FechaEmision", col(row, "FechaEmision")));

  return `<Emisor>
    ${parts.filter(Boolean).join("\n    ")}
  </Emisor>`;
}

function buildComprador(row){
  // Solo lo pintamos si trae algo (en tipo 43 no existe)
  const parts = [];
  parts.push(tag("RNCComprador", col(row, "RNCComprador")));
  parts.push(tag("RazonSocialComprador", col(row, "RazonSocialComprador")));
  parts.push(tag("ContactoComprador", col(row, "ContactoComprador")));
  parts.push(tag("CorreoComprador", col(row, "CorreoComprador")));
  parts.push(tag("DireccionComprador", col(row, "DireccionComprador")));
  parts.push(tag("MunicipioComprador", col(row, "MunicipioComprador")));
  parts.push(tag("ProvinciaComprador", col(row, "ProvinciaComprador")));

  parts.push(tag("FechaEntrega", col(row, "FechaEntrega")));
  parts.push(tag("FechaOrdenCompra", col(row, "FechaOrdenCompra")));
  parts.push(tag("NumeroOrdenCompra", col(row, "NumeroOrdenCompra")));
  parts.push(tag("CodigoInternoComprador", col(row, "CodigoInternoComprador")));

  const inner = parts.filter(Boolean).join("\n    ");
  if(!inner.trim()) return "";
  return `<Comprador>
    ${inner}
  </Comprador>`;
}

function buildInformacionesAdicionales(row){
  // en aprobados: 31/33/45/46
  const parts = [];
  parts.push(tag("FechaEmbarque", col(row, "FechaEmbarque")));
  parts.push(tag("NumeroEmbarque", col(row, "NumeroEmbarque")));
  parts.push(tag("NumeroContenedor", col(row, "NumeroContenedor")));
  parts.push(tag("NumeroReferencia", col(row, "NumeroReferencia")));
  parts.push(tag("PesoBruto", col(row, "PesoBruto")));
  parts.push(tag("PesoNeto", col(row, "PesoNeto")));
  parts.push(tag("UnidadPesoBruto", col(row, "UnidadPesoBruto")));
  parts.push(tag("UnidadPesoNeto", col(row, "UnidadPesoNeto")));
  parts.push(tag("CantidadBulto", col(row, "CantidadBulto")));
  parts.push(tag("UnidadBulto", col(row, "UnidadBulto")));
  parts.push(tag("VolumenBulto", col(row, "VolumenBulto")));
  parts.push(tag("UnidadVolumen", col(row, "UnidadVolumen")));

  const inner = parts.filter(Boolean).join("\n    ");
  if(!inner.trim()) return "";
  return `<InformacionesAdicionales>
    ${inner}
  </InformacionesAdicionales>`;
}

function buildTransporte(row){
  const parts = [];
  parts.push(tag("Conductor", col(row, "Conductor")));
  parts.push(tag("DocumentoTransporte", col(row, "DocumentoTransporte")));
  parts.push(tag("Ficha", col(row, "Ficha")));
  parts.push(tag("Placa", col(row, "Placa")));
  parts.push(tag("RutaTransporte", col(row, "RutaTransporte")));
  parts.push(tag("ZonaTransporte", col(row, "ZonaTransporte")));
  parts.push(tag("NumeroAlbaran", col(row, "NumeroAlbaran")));

  const inner = parts.filter(Boolean).join("\n    ");
  if(!inner.trim()) return "";
  return `<Transporte>
    ${inner}
  </Transporte>`;
}

function buildTotales(row){
  // En tu Excel hay MUCHOS campos. Para que sea seguro:
  // Renderizamos en orden típico (como en aprobados) pero solo si tiene valor.
  const order = [
    "MontoGravadoTotal",
    "MontoGravadoI1",
    "MontoGravadoI2",
    "MontoGravadoI3",
    "ITBIS1",
    "ITBIS2",
    "ITBIS3",
    "TotalITBIS",
    "TotalITBIS1",
    "TotalITBIS2",
    "TotalITBIS3",
    "MontoExento",
    "MontoTotal"
  ];

  const parts = [];
  order.forEach(k => {
    const v = col(row, k);
    if(v) parts.push(tagNum(k, v));
  });

  // Si vinieran otros totales (propinas, descuentos, recargos), los puedes sumar aquí luego.
  // Por ahora esto ya te calza con tus aprobados.
  return `<Totales>
    ${parts.join("\n    ")}
  </Totales>`;
}

function buildEncabezado(tipo, row){
  const version = tag("Version", col(row, "Version") || "1.0");
  const iddoc = buildIdDoc(tipo, row);
  const emisor = buildEmisor(row, tipo);

  // Estructura exacta por tipo (según tus XML aprobados)
  if(tipo === "43"){
    return `<Encabezado>
      ${version}
      ${iddoc}
      ${emisor}
      ${buildTotales(row)}
    </Encabezado>`;
  }

  if(tipo === "44" || tipo === "32"){
    return `<Encabezado>
      ${version}
      ${iddoc}
      ${emisor}
      ${buildComprador(row)}
      ${buildTransporte(row)}
      ${buildTotales(row)}
    </Encabezado>`;
  }

  if(tipo === "46"){
    return `<Encabezado>
      ${version}
      ${iddoc}
      ${emisor}
      ${buildComprador(row)}
      ${buildInformacionesAdicionales(row)}
      ${buildTransporte(row)}
      ${buildTotales(row)}
    </Encabezado>`;
  }

  if(tipo === "31" || tipo === "33" || tipo === "45"){
    return `<Encabezado>
      ${version}
      ${iddoc}
      ${emisor}
      ${buildComprador(row)}
      ${buildInformacionesAdicionales(row)}
      ${buildTotales(row)}
    </Encabezado>`;
  }

  // 34, 41, 47
  return `<Encabezado>
    ${version}
    ${iddoc}
    ${emisor}
    ${buildComprador(row)}
    ${buildTotales(row)}
  </Encabezado>`;
}

function buildInformacionReferencia(tipo, row){
  if(tipo !== "33" && tipo !== "34") return "";
  const ncf = col(row, "NCFModificado");
  const fecha = col(row, "FechaNCFModificado");
  const cod = col(row, "CodigoModificacion");
  if(!ncf && !fecha && !cod) return "";
  return `<InformacionReferencia>
    ${tag("NCFModificado", ncf)}
    ${tag("FechaNCFModificado", fecha)}
    ${tag("CodigoModificacion", cod)}
  </InformacionReferencia>`;
}

function buildTablaCodigosItem(row, i){
  // TipoCodigo[i][k] y CodigoItem[i][k] (k 1..5)
  let rowsXml = "";
  for(let k=1; k<=5; k++){
    const tipoCod = col(row, `TipoCodigo[${i}][${k}]`);
    const cod = col(row, `CodigoItem[${i}][${k}]`);
    if(!tipoCod && !cod) continue;
    rowsXml += `
        <CodigosItem>
          ${tag("TipoCodigo", tipoCod)}
          ${tag("CodigoItem", cod)}
        </CodigosItem>`;
  }
  if(!rowsXml.trim()) return "";
  return `<TablaCodigosItem>${rowsXml}\n      </TablaCodigosItem>`;
}

function buildTablaSubDescuento(row, i){
  // TipoSubDescuento[i][k], SubDescuentoPorcentaje[i][k], MontoSubDescuento[i][k]
  let rowsXml = "";
  for(let k=1; k<=5; k++){
    const t = col(row, `TipoSubDescuento[${i}][${k}]`);
    const p = col(row, `SubDescuentoPorcentaje[${i}][${k}]`);
    const m = col(row, `MontoSubDescuento[${i}][${k}]`);
    if(!t && !p && !m) continue;
    rowsXml += `
        <SubDescuento>
          ${tag("TipoSubDescuento", t)}
          ${tagNum("SubDescuentoPorcentaje", p)}
          ${tagNum("MontoSubDescuento", m)}
        </SubDescuento>`;
  }
  if(!rowsXml.trim()) return "";
  return `<TablaSubDescuento>${rowsXml}\n      </TablaSubDescuento>`;
}

function buildRetencion(row, i){
  const ind = col(row, `IndicadorAgenteRetencionoPercepcion[${i}]`);
  const itbis = col(row, `MontoITBISRetenido[${i}]`);
  const isr = col(row, `MontoISRRetenido[${i}]`);
  if(!ind && !itbis && !isr) return "";
  return `<Retencion>
        ${tag("IndicadorAgenteRetencionoPercepcion", ind)}
        ${tagNum("MontoITBISRetenido", itbis)}
        ${tagNum("MontoISRRetenido", isr)}
      </Retencion>`;
}

function buildDetallesItems(tipo, row){
  let itemsXml = "";

  for(let i=1; i<=200; i++){
    // Si no hay NumeroLinea y no hay NombreItem y no hay MontoItem, asumimos que esa línea no existe
    const numeroLinea = col(row, `NumeroLinea[${i}]`);
    const nombre = col(row, `NombreItem[${i}]`);
    const monto = col(row, `MontoItem[${i}]`);
    const desc = col(row, `DescripcionItem[${i}]`);
    if(!numeroLinea && !nombre && !monto && !desc) continue;

    const indFact = col(row, `IndicadorFacturacion[${i}]`) || col(row, "IndicadorFacturacion") || "1";
    const indBienServ = col(row, `IndicadorBienoServicio[${i}]`) || col(row, "IndicadorBienoServicio") || "1";

    const tablaCod = buildTablaCodigosItem(row, i);
    const tablaSubDesc = buildTablaSubDescuento(row, i);

    // Retención solo para 41/47
    const retencion = (tipo === "41" || tipo === "47") ? buildRetencion(row, i) : "";

    itemsXml += `
    <Item>
      ${tag("NumeroLinea", numeroLinea || String(i))}
      ${tablaCod}
      ${tag("IndicadorFacturacion", indFact)}
      ${retencion}
      ${tag("NombreItem", nombre)}
      ${tag("IndicadorBienoServicio", indBienServ)}
      ${tag("DescripcionItem", desc)}
      ${tagNum("CantidadItem", col(row, `CantidadItem[${i}]`))}
      ${tag("UnidadMedida", col(row, `UnidadMedida[${i}]`))}
      ${tag("FechaElaboracion", col(row, `FechaElaboracion[${i}]`))}
      ${tag("FechaVencimientoItem", col(row, `FechaVencimientoItem[${i}]`))}
      ${tagNum("PrecioUnitarioItem", col(row, `PrecioUnitarioItem[${i}]`))}
      ${tagNum("DescuentoMonto", col(row, `DescuentoMonto[${i}]`))}
      ${tablaSubDesc}
      ${tagNum("MontoItem", monto)}
    </Item>`;
  }

  return `<DetallesItems>
    ${itemsXml}
  </DetallesItems>`;
}

function buildECFXML(row){
  const tipo = col(row, "TipoeCF") || "31";
  const encabezado = buildEncabezado(tipo, row);
  const detalles = buildDetallesItems(tipo, row);
  const infoRef = buildInformacionReferencia(tipo, row);

  // ✅ Igual que aprobados: Encabezado + DetallesItems + (InformacionReferencia si aplica)
  // No incluimos FechaHoraFirma ni Signature (eso va backend)
  return `<?xml version="1.0" encoding="UTF-8"?>
<ECF>
  ${encabezado}
  ${detalles}
  ${infoRef}
</ECF>`;
}

/***********************
 * BUILD ITEMS (por fila => 1 XML)
 ***********************/
function buildItemsFromExcelRows(rows){
  const items = [];

  for(let i = 0; i < rows.length; i++){
    const row = rows[i];

    const tipo = col(row, "TipoeCF") || "31";
    const encf = col(row, "ENCF") || `E${tipo}0000000000${String(i+1).padStart(2,"0")}`;
    const rnc  = col(row, "RNCEmisor") || "";

    const check = validateRowByTipo(row);
    const xml = buildECFXML(row);

    items.push({
      id: `${ACTIVE_STEP}-item-${i+1}`,
      idx: i + 1,
      tipo,
      encf,
      rnc,
      status: (check.missing.length > 0) ? "WARNING" : "PENDING",
      dgii: null,
      xml,
      rowRaw: row,
      validation: check
    });
  }

  return items;
}

/***********************
 * DOWNLOAD
 ***********************/
function downloadTextFile(filename, content, mime="application/xml"){
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function downloadAllZip(){
  const items = getItemsForStep(ACTIVE_STEP).filter(x => x.xml);
  if(items.length === 0){
    alert("No hay XML para descargar.");
    return;
  }

  const zip = new JSZip();
  items.forEach(x => {
    const name = `${x.rnc || "RNC"}-${x.encf || "ENCF"}-ECF.xml`;
    zip.file(name, x.xml);
  });

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Paso_${ACTIVE_STEP}_XML.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/***********************
 * MODAL
 ***********************/
let dgiiModal;
let currentModalItemId = null;

function openDetails(itemId){
  const items = getItemsForStep(ACTIVE_STEP);
  const item = items.find(x => x.id === itemId);
  if(!item) return;

  currentModalItemId = itemId;

  document.getElementById("modalSubtitle").textContent = `Paso ${ACTIVE_STEP} · Item #${item.idx}`;
  document.getElementById("mTipo").textContent = item.tipo;
  document.getElementById("mEncf").textContent = item.encf;
  document.getElementById("mRnc").textContent = item.rnc;

  const missing = item.validation?.missing || [];
  const msgBox = document.getElementById("mMensajes");
  if(missing.length > 0){
    msgBox.innerHTML = `<div><b>Faltan campos:</b> ${missing.map(m => `<span class="badge bg-warning text-dark me-1">${m}</span>`).join("")}</div>`;
  } else {
    msgBox.innerHTML = "Sin mensajes adicionales.";
  }

  const estadoTxt = item.status === "PENDING" ? "Pendiente (sin enviar)" :
                    item.status === "WARNING" ? "Condicional (faltan campos)" :
                    item.status === "ACCEPTED" ? "Aceptado" :
                    item.status === "REJECTED" ? "Rechazado" : "—";

  document.getElementById("mEstado").textContent = estadoTxt;
  document.getElementById("mCodigo").textContent = "—";
  document.getElementById("mTrack").textContent = "—";
  document.getElementById("mFecha").textContent = "—";
  document.getElementById("mSecuencia").textContent = "—";

  dgiiModal.show();
}

function downloadXML(itemId){
  const items = getItemsForStep(ACTIVE_STEP);
  const item = items.find(x => x.id === itemId);
  if(!item || !item.xml){
    alert("Este item no tiene XML generado.");
    return;
  }
  const filename = `${item.rnc || "RNC"}-${item.encf || "ENCF"}-ECF.xml`;
  downloadTextFile(filename, item.xml, "application/xml");
  log(`XML descargado: ${filename}`);
}

/***********************
 * BUTTONS
 ***********************/
function wireButtons(){
  document.getElementById("btnRefresh").addEventListener("click", () => {
    log("Refrescado (frontend).");
    renderSteps(); renderHeader(); renderGrid();
  });

  document.getElementById("btnUpload").addEventListener("click", async () => {
    const excel = document.getElementById("excelFile").files[0];
    const p12 = document.getElementById("p12File").files[0];
    if(!excel && !p12){
      alert("Sube al menos el Excel DGII o el Certificado P12.");
      return;
    }
    log("Archivos listos (frontend). Luego conectamos endpoints reales.");
    alert("Frontend listo. Falta backend para firma + envío DGII.");
  });

  document.getElementById("btnImportExcel").addEventListener("click", async () => {
    const step = STEPS.find(s => s.stepNo === ACTIVE_STEP);
    if(!step.hasBatch){
      alert("Este paso no utiliza set de pruebas (batch).");
      return;
    }

    const excel = document.getElementById("excelFile").files[0];
    if(!excel){
      alert("Selecciona el archivo Excel DGII primero.");
      return;
    }

    try{
      log("Leyendo Excel… (esto puede tardar un chin porque el set es grande)");
      const { sheetName, rows } = await readExcelFile(excel);

      if(!rows || rows.length === 0){
        alert("El Excel no tiene filas (o la hoja está vacía).");
        log("Excel vacío.");
        return;
      }

      log(`Excel leído: ${sheetName} · filas: ${rows.length}. Generando XML por fila…`);
      const items = buildItemsFromExcelRows(rows);

      setItemsForStep(ACTIVE_STEP, items);

      step.status = "IN_PROGRESS";
      renderSteps(); renderHeader(); renderGrid();

      log(`Listo: ${items.length} XML generados (estructura como aprobados). Descarga individual o ZIP.`);
    } catch(err){
      console.error(err);
      alert("Error leyendo el Excel. Revisa el formato.");
      log("Error al leer Excel.");
    }
  });

  document.getElementById("btnDownloadAll").addEventListener("click", downloadAllZip);

  document.getElementById("btnRunAll").addEventListener("click", async () => {
    alert("Backend pendiente: generar XML final + firmar P12 + enviar DGII + consultar TrackId.");
  });

  document.getElementById("btnRunFailed").addEventListener("click", async () => {
    alert("Backend pendiente: reintentar rechazados cuando ya exista respuesta DGII.");
  });

  document.getElementById("btnReset").addEventListener("click", async () => {
    if(!confirm("¿Seguro que deseas reiniciar este paso?")) return;
    setItemsForStep(ACTIVE_STEP, []);
    const step = STEPS.find(s => s.stepNo === ACTIVE_STEP);
    step.status = "PENDING";
    renderSteps(); renderHeader(); renderGrid();
    log("Paso reiniciado.");
  });

  document.getElementById("filterStatus").addEventListener("change", renderGrid);
  document.getElementById("searchBox").addEventListener("input", renderGrid);

  document.getElementById("btnDownloadXML").addEventListener("click", () => {
    if(currentModalItemId) downloadXML(currentModalItemId);
  });

  document.getElementById("btnDownloadResp").addEventListener("click", () => {
    alert("Backend pendiente: descarga de JSON real DGII.");
  });
}

/***********************
 * INIT
 ***********************/
document.addEventListener("DOMContentLoaded", () => {
  const modalEl = document.getElementById("dgiiModal");
  dgiiModal = new bootstrap.Modal(modalEl);

  renderSteps();
  renderHeader();
  renderGrid();
  wireButtons();
  log("Listo. Selecciona el Paso 2, sube el Excel DGII y presiona Importar Excel.");
});
