/***********************
 * CONFIG
 ***********************/
const API_BASE = "https://managment-certification-ecf-api.onrender.com";
// ✅ Cambia esta ruta a la tuya
const ECF_SINGLE_ENDPOINT = "/ecf/ecf";
// (Opcional)
const ECF_BATCH_ENDPOINT  = "/ecf/batch";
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

/***********************
 * UI: mostrar/ocultar bloque de carga Excel/P12 según el paso
 ***********************/
function toggleExcelOnlyUI(){
  const step = STEPS.find(s => s.stepNo === ACTIVE_STEP);
  const el = document.getElementById("excelOnlyBlock");
  if(!el) return;
  // Regla: solo mostrar cuando el paso tenga batch (donde realmente se carga Excel)
  el.style.display = (step && step.hasBatch) ? "" : "none";
}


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

  const hasXml = items.some(x => x.ecfJson && x.ecfJson.length > 0);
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
      <div class="header-line">
        <span>#${x.idx}</span> · <span>Tipo</span> <span class="tipo-num">${x.tipo || "N/D"}</span>
      </div>
      <div class="status-row">
        ${statusChip(x.status)}
      </div>

      <div class="kv mt-2">eNCF: <b>${x.encf || "N/D"}</b></div>
      <div class="kv">RNC: <b>${x.rnc || "N/D"}</b></div>

      <div class="d-flex gap-2 mt-3">
        <button class="btn btn-outline-soft btn-sm btn-view" data-id="${x.id}">
          <i class="bi bi-eye"></i> Ver
        </button>

        <button class="btn btn-outline-soft btn-sm btn-dl" data-id="${x.id}" ${x.ecfJson ? "" : "disabled"}>
          <i class="bi bi-download"></i>
        </button>

        <button class="btn btn-primary btn-sm btn-send" data-id="${x.id}" ${x.ecfJson ? "" : "disabled"}>
          <i class="bi bi-send"></i> Enviar
        </button>
      </div>
    </div>
  `).join("");

  [...grid.querySelectorAll(".btn-view")].forEach(btn => {
    btn.addEventListener("click", () => openDetails(btn.getAttribute("data-id")));
  });
  [...grid.querySelectorAll(".btn-dl")].forEach(btn => {
    btn.addEventListener("click", () => downloadJSON(btn.getAttribute("data-id")));
  });
  [...grid.querySelectorAll(".btn-send")].forEach(btn => {
    btn.addEventListener("click", () => sendOneById(btn.getAttribute("data-id")));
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
  toggleExcelOnlyUI();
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


/***********************
 * BUILD ECF JSON (por fila => 1 JSON)
 * (Estructura exacta que espera el backend: Encabezado + (InformacionReferencia) + DetallesItems)
 ***********************/
function toIntOrNull(v){
  const x = cleanDGII(v);
  if(x === "" || x === null || x === undefined) return null;
  const n = Number(x);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}
function toNumOrNull(v){
  const x = cleanDGII(v);
  if(x === "" || x === null || x === undefined) return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}
function buildTotalesJson(row){
  const t = {};
  const fieldsNum = [
    "MontoGravadoTotal","MontoGravadoI1","MontoGravadoI2","MontoGravadoI3",
    "MontoExento","TotalITBIS","TotalITBIS1","TotalITBIS2","TotalITBIS3",
    "MontoTotal","MontoNoFacturable","MontoPeriodo"
  ];
  fieldsNum.forEach(k => {
    const n = toNumOrNull(col(row,k));
    if(n !== null) t[k] = n;
  });
  return t;
}

function buildDetallesItemsJson(row){
  const items = [];
  for(let i=1; i<=200; i++){
    const nombre = col(row, `NombreItem[${i}]`) || col(row, `NombreItem_${i}`);
    const monto  = col(row, `MontoItem[${i}]`)  || col(row, `MontoItem_${i}`);
    const precio = col(row, `PrecioUnitarioItem[${i}]`) || col(row, `PrecioUnitarioItem_${i}`);
    const cant   = col(row, `CantidadItem[${i}]`) || col(row, `CantidadItem_${i}`);
    const indFac = col(row, `IndicadorFacturacion[${i}]`) || col(row, `IndicadorFacturacion_${i}`) || col(row, "IndicadorFacturacion");

    // si no hay señales de item, seguimos
    if(!nombre && !monto && !precio && !cant) continue;

    const it = {};
    it.NumeroLinea = toInt(col(row, `NumeroLinea[${i}]`) || col(row, `NumeroLinea_${i}`)) || i;
    pickInt(it, "IndicadorFacturacion", indFac || 1);
    pick(it, "NombreItem", nombre);

    // opcionales comunes
    pickInt(it, "IndicadorBienoServicio", col(row, `IndicadorBienoServicio[${i}]`) || col(row, `IndicadorBienoServicio_${i}`));
    pick(it, "DescripcionItem", col(row, `DescripcionItem[${i}]`) || col(row, `DescripcionItem_${i}`));
    pick(it, "UnidadMedida", col(row, `UnidadMedida[${i}]`) || col(row, `UnidadMedida_${i}`));
    pick(it, "CantidadReferencia", col(row, `CantidadReferencia[${i}]`) || col(row, `CantidadReferencia_${i}`));

    pickNum(it, "CantidadItem", cant || 1);
    pickNum(it, "PrecioUnitarioItem", precio);
    pickNum(it, "DescuentoMonto", col(row, `DescuentoMonto[${i}]`) || col(row, `DescuentoMonto_${i}`));
    pickNum(it, "RecargoMonto", col(row, `RecargoMonto[${i}]`) || col(row, `RecargoMonto_${i}`));

    // impuestos item (si vienen)
    pickNum(it, "ITBISItem", col(row, `ITBISItem[${i}]`) || col(row, `ITBISItem_${i}`));
    pickNum(it, "MontoITBISItem", col(row, `MontoITBISItem[${i}]`) || col(row, `MontoITBISItem_${i}`));

    pickNum(it, "MontoItem", monto);

    // Otra moneda en detalle (si existe)
    const precioOM = col(row, `PrecioOtraMoneda[${i}]`) || col(row, `PrecioOtraMoneda_${i}`);
    const montoOM  = col(row, `MontoItemOtraMoneda[${i}]`) || col(row, `MontoItemOtraMoneda_${i}`);
    if(precioOM || montoOM){
      it.OtraMonedaDetalle = {};
      if(precioOM) it.OtraMonedaDetalle.PrecioOtraMoneda = toNum(precioOM) ?? cleanDGII(precioOM);
      const descOM = col(row, `DescuentoOtraMoneda[${i}]`) || col(row, `DescuentoOtraMoneda_${i}`);
      const recOM  = col(row, `RecargoOtraMoneda[${i}]`) || col(row, `RecargoOtraMoneda_${i}`);
      if(descOM) it.OtraMonedaDetalle.DescuentoOtraMoneda = toNum(descOM) ?? cleanDGII(descOM);
      if(recOM) it.OtraMonedaDetalle.RecargoOtraMoneda = toNum(recOM) ?? cleanDGII(recOM);
      if(montoOM) it.OtraMonedaDetalle.MontoItemOtraMoneda = toNum(montoOM) ?? cleanDGII(montoOM);
    }

    items.push(it);
  }
  return items;
}

function buildInformacionReferenciaJson(tipo, row){
  // Para 33/34 es requerido por backend (según tu clase)
  const ncf = cleanDGII(col(row, "NCFModificado"));
  const cod = toIntOrNull(col(row, "CodigoModificacion"));
  const razon = cleanDGII(col(row, "RazonModificacion"));
  if(!ncf && (tipo === 33 || tipo === 34)) return null;
  if(!ncf) return null;

  const ref = { NCFModificado: ncf };
  if(cod !== null) ref.CodigoModificacion = cod;
  if(razon) ref.RazonModificacion = razon;
  const rncOtro = cleanDGII(col(row, "RNCOtroContribuyente"));
  if(rncOtro) ref.RNCOtroContribuyente = rncOtro;
  return ref;
}
// buildECFJson definido arriba (fix v1.7)

/***********************
 * BUILD ECF JSON (mínimo + compatible con API /ecf/ecf)
 ***********************/
function toInt(v){
  const x = cleanDGII(v);
  if(x === "" || x === null || x === undefined) return null;
  const n = Number(x);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}
function toNum(v){
  const x = cleanDGII(v);
  if(x === "" || x === null || x === undefined) return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}
function pick(obj, key, v){
  const x = cleanDGII(v);
  if(x !== "" && x !== null && x !== undefined) obj[key] = x;
}
function pickInt(obj, key, v){
  const n = toInt(v);
  if(n !== null) obj[key] = n;
}
function pickNum(obj, key, v){
  const n = toNum(v);
  if(n !== null) obj[key] = n;
}

function buildDetallesItemsJson(row){
  const items = [];
  for(let i=1; i<=60; i++){
    const nombre = col(row, `NombreItem[${i}]`) || col(row, `NombreItem_${i}`);
    const monto  = col(row, `MontoItem[${i}]`)  || col(row, `MontoItem_${i}`);
    const precio = col(row, `PrecioUnitarioItem[${i}]`) || col(row, `PrecioUnitarioItem_${i}`);
    const cant   = col(row, `CantidadItem[${i}]`) || col(row, `CantidadItem_${i}`);
    if(!nombre && !monto && !precio && !cant) continue;

    const it = {};
    it.NumeroLinea = toInt(col(row, `NumeroLinea[${i}]`)) || i;
    pickInt(it, "IndicadorFacturacion", col(row, `IndicadorFacturacion[${i}]`) || col(row, "IndicadorFacturacion") || 1);
    pick(it, "NombreItem", nombre);
    pickNum(it, "CantidadItem", cant || 1);
    pickNum(it, "PrecioUnitarioItem", precio);
    pickNum(it, "MontoItem", monto);
    // opcional
    pickInt(it, "IndicadorBienoServicio", col(row, `IndicadorBienoServicio[${i}]`));
    pickNum(it, "DescuentoMonto", col(row, `DescuentoMonto[${i}]`));
    pickNum(it, "RecargoMonto", col(row, `RecargoMonto[${i}]`));

    items.push(it);
  }
  return items;
}

function buildInformacionReferenciaJson(tipo, row){
  const ncf = col(row, "NCFModificado");
  if(!ncf) return null;
  const ref = { NCFModificado: ncf };
  pickInt(ref, "CodigoModificacion", col(row, "CodigoModificacion"));
  pick(ref, "RazonModificacion", col(row, "RazonModificacion"));
  pick(ref, "FechaNCFModificado", col(row, "FechaNCFModificado"));
  pick(ref, "RNCOtroContribuyente", col(row, "RNCOtroContribuyente"));
  return ref;
}

function buildECFJson(row){
  const tipo = toInt(col(row, "TipoeCF")) || 31;

  // --- IdDoc ---
  const IdDoc = {};
  IdDoc.TipoeCF = tipo;

  // eNCF (en Excel viene como ENCF)
  const encf = col(row, "eNCF") || col(row, "ENCF") || col(row, "eNCF ") || col(row, "ENCF ");
  if(encf) IdDoc.eNCF = String(encf);

  // Copiar escalares de IdDoc
  const IDDOC_SCALAR = ["FechaVencimientoSecuencia","IndicadorNotaCredito","IndicadorEnvioDiferido","IndicadorMontoGravado","TipoIngresos","TipoPago","FechaLimitePago","TerminoPago","TipoCuentaPago","NumeroCuentaPago","BancoPago","FechaDesde","FechaHasta","TotalPaginas"];
  IDDOC_SCALAR.forEach(k => {
    const v = col(row, k);
    if(v === null || v === undefined || v === "") return;

    // Normalizar TipoIngresos como string con 2 dígitos si aplica
    if(k === "TipoIngresos") {
      const s = String(v).trim();
      IdDoc[k] = s.length === 1 ? s.padStart(2, "0") : s;
      return;
    }

    // ints comunes
    if(["IndicadorNotaCredito","IndicadorEnvioDiferido","IndicadorMontoGravado","TipoPago","TotalPaginas"].includes(k)) {
      const n = toInt(v);
      if(n !== null) IdDoc[k] = n;
      return;
    }

    // fecha: dejarlas como vienen (backend formatea)
    if(k.startsWith("Fecha")) {
      IdDoc[k] = String(v);
      return;
    }

    // default
    IdDoc[k] = cleanDGII(v);
  });

  // Formas de pago: FormaPago[n] y MontoPago[n] -> arrays
  const formas = [];
  const montos = [];
  for(let i=1;i<=7;i++) {
    const fp = col(row, `FormaPago[${i}]`) || col(row, `FormaPago_${i}`);
    const mp = col(row, `MontoPago[${i}]`) || col(row, `MontoPago_${i}`);
    if(fp !== null && fp !== undefined && String(fp).trim() !== "" &&
       mp !== null && mp !== undefined && String(mp).trim() !== "") {
      formas.push(String(fp).trim());
      const n = toNum(mp);
      montos.push(n === null ? Number(mp) : n);
    }
  }
  if(formas.length) IdDoc.FormaPago = formas;
  if(montos.length) IdDoc.MontoPago = montos;

  // --- Emisor ---
  const Emisor = {};
  const EMISOR_SCALAR = ["RNCEmisor","RazonSocialEmisor","NombreComercial","Sucursal","DireccionEmisor","Municipio","Provincia","CorreoEmisor","WebSite","ActividadEconomica","CodigoVendedor","NumeroFacturaInterna","NumeroPedidoInterno","ZonaVenta","RutaVenta","InformacionAdicionalEmisor"]; // FechaEmision se trata aparte
  EMISOR_SCALAR.forEach(k => {
    const v = col(row, k);
    if(v === null || v === undefined || v === "") return;
    Emisor[k] = cleanDGII(v);
  });
  // FechaEmision
  const fe = col(row, "FechaEmision");
  if(fe) Emisor.FechaEmision = String(fe);

  // TablaTelefonoEmisor: TelefonoEmisor[n] -> array TelefonoEmisor
  const tels = [];
  for(let i=1;i<=3;i++) {
    const t = col(row, `TelefonoEmisor[${i}]`) || col(row, `TelefonoEmisor_${i}`);
    if(t) tels.push(String(t).trim());
  }
  if(tels.length) Emisor.TelefonoEmisor = tels;

  // --- Comprador ---
  const Comprador = {};
  const COMPRADOR_SCALAR = ["RNCComprador","IdentificadorExtranjero","RazonSocialComprador","ContactoComprador","CorreoComprador","DireccionComprador","MunicipioComprador","ProvinciaComprador","PaisComprador","FechaEntrega","ContactoEntrega","DireccionEntrega","TelefonoAdicional","FechaOrdenCompra","NumeroOrdenCompra","CodigoInternoComprador","ResponsablePago","VolumenBulto","UnidadVolumen","ViaTransporte","PaisOrigen","DireccionDestino","PaisDestino"];
  COMPRADOR_SCALAR.forEach(k => {
    const v = col(row, k);
    if(v === null || v === undefined || v === "") return;
    // fechas
    if(k.startsWith("Fecha")) { Comprador[k] = String(v); return; }
    Comprador[k] = cleanDGII(v);
  });

  // --- InformacionesAdicionales / Exportación (según template Excel) ---
  const InformacionesAdicionales = {};
  const INFO_ADD = ["InformacionAdicionalComprador","FechaEmbarque","NumeroEmbarque","NumeroContenedor ","NumeroContenedor","NumeroReferencia","NombrePuertoEmbarque","CondicionesEntrega","TotalFob","Seguro","Flete","OtrosGastos","TotalCif","RegimenAduanero","NombrePuertoSalida","NombrePuertoDesembarque","PesoBruto","PesoNeto","UnidadPesoBruto","UnidadPesoNeto","CantidadBulto","UnidadBulto"];
  INFO_ADD.forEach(k => {
    // soportar header con espacio al final
    const v = (k === "NumeroContenedor") ? (col(row,"NumeroContenedor") || col(row,"NumeroContenedor ")) : col(row, k);
    if(v === null || v === undefined || v === "") return;
    InformacionesAdicionales[k.trim()] = cleanDGII(v);
  });
  const hasInfoAdd = Object.keys(InformacionesAdicionales).length > 0;

  // --- Transporte ---
  const Transporte = {};
  const TRANSP = ["RNCIdentificacionCompaniaTransportista","NombreCompaniaTransportista","NumeroViaje","Conductor","DocumentoTransporte","Ficha","Placa","RutaTransporte","ZonaTransporte","NumeroAlbaran"];
  TRANSP.forEach(k => {
    const v = col(row, k);
    if(v === null || v === undefined || v === "") return;
    Transporte[k] = cleanDGII(v);
  });
  const hasTransporte = Object.keys(Transporte).length > 0;

  // --- Totales ---
  const Totales = {};
  const TOTALES_SCALAR = ["MontoGravadoTotal","MontoGravadoI1","MontoGravadoI2","MontoGravadoI3","MontoExento","ITBIS1","ITBIS2","ITBIS3","TotalITBIS","TotalITBIS1","TotalITBIS2","TotalITBIS3","MontoImpuestoAdicional","MontoTotal","MontoNoFacturable","MontoPeriodo","SaldoAnterior","MontoAvancePago","ValorPagar","TotalITBISRetenido","TotalISRRetencion","TotalITBISPercepcion","TotalISRPercepcion","TipoMoneda","TipoCambio","MontoGravadoTotalOtraMoneda","MontoGravado1OtraMoneda","MontoGravado2OtraMoneda","MontoGravado3OtraMoneda","MontoExentoOtraMoneda","TotalITBISOtraMoneda","TotalITBIS1OtraMoneda","TotalITBIS2OtraMoneda","TotalITBIS3OtraMoneda","MontoImpuestoAdicionalOtraMoneda","MontoTotalOtraMoneda"];
  TOTALES_SCALAR.forEach(k => {
    const v = col(row, k);
    if(v === null || v === undefined || v === "") return;

    // porcentajes ITBIS
    if(["ITBIS1","ITBIS2","ITBIS3"].includes(k)) {
      const n = toNum(v);
      Totales[k] = n === null ? Number(v) : n;
      return;
    }

    // números
    const n = toNum(v);
    if(n !== null) { Totales[k] = n; return; }
    Totales[k] = cleanDGII(v);
  });

  // Impuestos adicionales (TipoImpuesto[n]...)
  const impuestos = [];
  for(let i=1;i<=4;i++) {
    const tipoImp = col(row, `TipoImpuesto[${i}]`);
    const tasa = col(row, `TasaImpuestoAdicional[${i}]`);
    const esp = col(row, `MontoImpuestoSelectivoConsumoEspecifico[${i}]`);
    const adv = col(row, `MontoImpuestoSelectivoConsumoAdvalorem[${i}]`);
    const otros = col(row, `OtrosImpuestosAdicionales[${i}]`);
    if(tipoImp || tasa || esp || adv || otros) {
      const obj = {};
      if(tipoImp) obj.TipoImpuesto = cleanDGII(tipoImp);
      if(tasa) obj.TasaImpuestoAdicional = toNum(tasa) ?? cleanDGII(tasa);
      if(esp) obj.MontoImpuestoSelectivoConsumoEspecifico = toNum(esp) ?? cleanDGII(esp);
      if(adv) obj.MontoImpuestoSelectivoConsumoAdvalorem = toNum(adv) ?? cleanDGII(adv);
      if(otros) obj.OtrosImpuestosAdicionales = toNum(otros) ?? cleanDGII(otros);
      impuestos.push(obj);
    }
  }
  if(impuestos.length) Totales.ImpuestosAdicionales = impuestos;

  // --- Encabezado ---
  const Encabezado = { IdDoc, Emisor, Totales };
  if(Object.keys(Comprador).length) Encabezado.Comprador = Comprador;
  if(hasInfoAdd) Encabezado.InformacionesAdicionales = InformacionesAdicionales;
  if(hasTransporte) Encabezado.Transporte = Transporte;

  // --- DetallesItems ---
  const DetallesItems = buildDetallesItemsJson(row);

  // --- InformacionReferencia (para 33/34, y si viene en excel) ---
  const ref = buildInformacionReferenciaJson(tipo, row);
  const out = { Encabezado, DetallesItems };
  if(ref) out.InformacionReferencia = ref;

  return out;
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
    const ecfJson = buildECFJson(row);

    items.push({
id: `${ACTIVE_STEP}-item-${i+1}`,
      idx: i + 1,
      tipo,
      encf,
      rnc,
      status: (check.missing.length > 0) ? "WARNING" : "PENDING",
      dgii: null,      ecfJson,
rowRaw: row,
      validation: check
        });
  }

  return items;
}

/***********************
 * DOWNLOAD
 ***********************/
function downloadTextFile(filename, content, mime="application/json"){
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
  const items = getItemsForStep(ACTIVE_STEP).filter(x => x.ecfJson);
  if(items.length === 0){
    alert("No hay JSON para descargar.");
    return;
  }

  const zip = new JSZip();
  items.forEach(x => {
    const name = `${x.rnc || "RNC"}-${x.encf || "ENCF"}-ECF.json`;
    zip.file(name, JSON.stringify(x.ecfJson, null, 2));
  });

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Paso_${ACTIVE_STEP}_JSON.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}


/***********************
 * HTTP
 ***********************/
async function postJSON(url, body){
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if(!res.ok){
    throw new Error(data?.message || `HTTP ${res.status}`);
  }
  return data;
}

/***********************
 * HTTP (soporta respuesta XML/text o JSON)
 ***********************/
async function postAny(url, body){
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const text = await res.text();

  let json = null;
  if(contentType.includes("application/json")){
    try{ json = JSON.parse(text); }catch(_){ json = null; }
  }

  if(!res.ok){
    const msg = (json && (json.message || json.error)) ? (json.message || json.error) : text;
    throw new Error(msg || `HTTP ${res.status}`);
  }

  return { contentType, text, json };
}


/***********************
 * Enviar 1 comprobante (por ID) al backend (ONE BY ONE)
 ***********************/
async function sendOneById(itemId){
  const stepNo = ACTIVE_STEP;
  const items = getItemsForStep(stepNo);
  const it = items.find(x => x.id === itemId);

  if(!it){
    alert("No se encontró el comprobante.");
    return;
  }
  if(!it.ecfJson){
    alert("Este comprobante no tiene JSON generado.");
    return;
  }

  // UI feedback
  it.status = "SENDING";
  setItemsForStep(stepNo, items);
  renderGrid();

  // ✅ Si tu backend quiere el JSON pelado, cambia payload = it.ecfJson;
  const payload = it.ecfJson;

  try{
    const resp = await postAny(`${API_BASE}${ECF_SINGLE_ENDPOINT}`, payload);
    it.backendContentType = resp.contentType;
    it.backendRaw = resp.text;
    it.dgii = resp.json || null;
    it.backend = resp; // guarda metadatos (contentType/text)
    it.status = (resp.json && resp.json.status) ? resp.json.status : "OK";
    it.ok = true;
  }catch(err){
    it.status = "ERROR";
    it.dgii = { error: err?.message || String(err) };
    alert("Error enviando este comprobante: " + (err?.message || err));
  }

  setItemsForStep(stepNo, items);
  renderGrid();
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
                    item.status === "SENDING" ? "Enviando..." :
                    (item.status === "OK" || item.status === "DONE" || item.status === "ACCEPTED") ? "Enviado (OK)" :
                    item.status === "REJECTED" ? "Rechazado" :
                    item.status === "ERROR" ? "Error" : "—";

  document.getElementById("mEstado").textContent = estadoTxt;
  document.getElementById("mCodigo").textContent = "—";
  document.getElementById("mTrack").textContent = "—";
  document.getElementById("mFecha").textContent = "—";
  // XML devuelto por el backend
  const backendBox = document.getElementById("mBackendBox");
  const backendPre = document.getElementById("mBackendXml");
  const btnDl = document.getElementById("btnDownloadXML");
  if(item.backendRaw){
    backendBox.style.display = "block";
    backendPre.textContent = item.backendRaw;
    btnDl.disabled = false;
  } else {
    backendBox.style.display = "none";
    backendPre.textContent = "";
    btnDl.disabled = true;
  }

  document.getElementById("mSecuencia").textContent = "—";

  dgiiModal.show();
}

function downloadJSON(itemId){
  const items = getItemsForStep(ACTIVE_STEP);
  const item = items.find(x => x.id === itemId);
  if(!item || !item.ecfJson){
    alert("Este item no tiene JSON generado.");
    return;
  }
  const filename = `${item.rnc || "RNC"}-${item.encf || "ENCF"}-ECF.json`;
  downloadTextFile(filename, JSON.stringify(item.ecfJson, null, 2), "application/json");
  log(`JSON descargado: ${filename}`);
}
// Descargar XML devuelto por backend (si existe); si no, descarga el JSON generado
function downloadBackendResponse(itemId){
  const stepNo = ACTIVE_STEP;
  const items = getItemsForStep(stepNo);
  const item = items.find(x => x.id === itemId);
  if(!item){ alert("No se encontró el item."); return; }

  if(item.backendRaw){
    const ct = (item.backendContentType || "").toLowerCase();
    const looksXml = (item.backendRaw || "").trim().startsWith("<");
    const ext = (ct.includes("xml") || looksXml) ? "xml" : "txt";
    const filename = `${item.rnc || "RNC"}-${item.encf || "ENCF"}-ECF.${ext}`;
    const looksXml2 = (item.backendRaw || "").trim().startsWith("<");
    const mime = (ct.includes("xml") || looksXml2) ? "application/xml" : "text/plain";
    downloadTextFile(filename, item.backendRaw, mime);
    log(`XML backend descargado: ${filename}`);
    return;
  }

  downloadJSON(itemId);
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

      log(`Excel leído: ${sheetName} · filas: ${rows.length}. Generando JSON por fila…`);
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
  try{
    const stepNo = ACTIVE_STEP;
    const items = getItemsForStep(stepNo);

    if(!items || items.length === 0){
      alert("No hay comprobantes cargados en este paso.");
      return;
    }

    // payload recomendado: el backend recibe LISTA de ECF JSON por fila
    const payload = {
      caseId: CASE_ID,
      stepNo,
      items: items.map(x => x.ecfJson)
    };

    log("Enviando JSON al backend…");
    const step = STEPS.find(s => s.stepNo === stepNo);
    if(step){ step.status = "IN_PROGRESS"; renderSteps(); renderHeader(); }

    // ✅ Ajusta este endpoint a tu backend real
    const resp = await postJSON(`${API_BASE}/ecf/batch`, payload);

    // Si tu backend devuelve resultados por item, aquí los guardamos
    // (si no devuelve nada, igual dejamos el UI intacto)
    if(resp && resp.items && Array.isArray(resp.items)){
      resp.items.forEach((r, idx) => {
        const it = items[idx];
        if(!it) return;
        if(r.status) it.status = r.status;
        it.dgii = r;
      });
      setItemsForStep(stepNo, items);
    }

    if(step){ step.status = "DONE"; renderSteps(); renderHeader(); }
    renderGrid();
    log("Listo. JSON enviado.");
  }catch(err){
    console.error(err);
    alert("Error enviando al backend: " + (err?.message || err));
    log("Error enviando al backend.");
  }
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
    if(currentModalItemId) downloadBackendResponse(currentModalItemId);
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
