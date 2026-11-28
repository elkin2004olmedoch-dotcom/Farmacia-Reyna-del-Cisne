import '../models/catalog-sections.js';
import {escape,money} from './common.js';
import {publicImageUrl} from '../config.js';
import {promotionPublication} from '../models/promotion-publication.js';
const columns={
  saldoLote:[['nombre','Producto'],['entradas','Entradas (u.)'],['salidas','Salidas (u.)'],['saldo','Quedan (u.)']],
  kardex:[['createdAt','Fecha · Ecuador'],['tipo','Movimiento'],['loteNumero','Referencia interna'],['loteFabricante','Lote del fabricante'],['motivo','Motivo'],['entradas','Entradas'],['salidas','Salidas'],['saldo','Saldo']],
  auditoria:[['createdAt','Fecha · Ecuador'],['actor','Administrador'],['accion','Acción'],['status','Resultado']],
  productos:[['id','ID'],['nombre','Nombre'],['categoria','Categoría'],['precio','PVP']],
  usuarios:[['id','ID'],['username','Usuario'],['nombre','Nombre'],['role','Rol'],['activo','Activo'],['createdAt','Creado']],
  pedidos:[['id','Pedido'],['userId','Usuario'],['nombre','Comprador'],['email','Correo'],['telefono','Teléfono'],['documento','Documento enmascarado'],['total','Total'],['baseImponible','Base imponible'],['ivaMonto','IVA'],['estado','Estado'],['entrega','Entrega'],['provincia','Provincia'],['ciudad','Ciudad'],['direccion','Dirección'],['codigoPostal','Código postal'],['createdAt','Creado']],
  detalles:[['pedidoId','Pedido'],['productoId','Producto'],['nombreProducto','Nombre al comprar'],['cantidad','Cantidad'],['precioUnitario','Precio unitario'],['precioOriginal','Precio original'],['descuentoPorcentaje','Descuento %'],['ivaPorcentaje','IVA %'],['baseImponible','Base imponible'],['ivaMonto','IVA']],
  promociones:[['titulo','Campaña'],['productoId','Producto'],['descuentoPorcentaje','Descuento configurado %'],['publicacion','Estado y aplicación'],['inicio','Inicio'],['fin','Fin']],
  proveedores:[['nombre','Proveedor'],['ruc','RUC'],['email','Correo'],['telefono','Teléfono'],['direccion','Dirección'],['activo','Activo']],
  lotes:[['producto','Producto'],['numero','Referencia interna'],['loteFabricante','Lote del fabricante'],['proveedor','Proveedor'],['cantidadRecibida','Unidades recibidas'],['costoUnitario','Precio de compra por unidad'],['costoTotalCentavos','Total de compra'],['stock','Stock actual'],['vencimiento','Vencimiento']],
  movimientos:[['createdAt','Fecha · Ecuador'],['producto','Producto'],['lote','Lote'],['tipo','Movimiento'],['cantidad','Unidades'],['motivo','Motivo'],['actor','Registrado por']],
};
const dateTime=value=>new Intl.DateTimeFormat('es-EC',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Guayaquil'}).format(new Date(value));
const dayEcuador=()=>new Date(Date.now()-5*3600000).toISOString().slice(0,10);
const actionLabel=value=>({'product.create':'Producto creado','product.update':'Producto actualizado','product.delete':'Producto retirado','promotion.create':'Promoción creada','promotion.update':'Promoción actualizada','promotion.delete':'Promoción retirada','inventory.lot.create':'Lote registrado','inventory.adjust':'Inventario ajustado','order.status.update':'Estado del pedido actualizado','delivery.zone.create':'Cobertura creada','delivery.zone.update':'Tarifa o cobertura actualizada','delivery.assign':'Repartidor asignado','delivery.state.update':'Estado de entrega actualizado','security.mfa.enable':'Segundo factor activado','security.mfa.disable':'Segundo factor desactivado','supplier.create':'Proveedor creado','supplier.update':'Proveedor actualizado','image.upload':'Imagen publicada','payment.start':'Pago iniciado','fiscal.configuration.create':'Impuestos actualizados','billing.configuration.update':'Datos de facturación actualizados','billing.certificate.upload':'Firma de facturación actualizada','billing.invoice.create':'Comprobante creado','billing.invoice.emit':'Comprobante emitido'}[value]||'Operación administrativa');
const cell=(key,value)=>key==='costoTotalCentavos'?(value==null?'Sin registro':money(value)):key==='accion'?escape(actionLabel(value)):key==='status'?value>=200&&value<300?'Completado':'No completado':['precio','pvpMaximo','precioUnitario','precioOriginal','total','costoUnitario','baseImponible','ivaMonto'].includes(key)?value===null || value===undefined?'—':money(Math.round(Number(value)*100)):key==='ivaCategoria'?value==='cero'?'0 %':'Tarifa general':key==='createdAt'||key==='inicio'||key==='fin'?value?escape(dateTime(value)):'—':key==='vencimiento'?`${escape(value?.slice(0,10) || '—')}${value?.slice(0,10)<dayEcuador()?' <span class="admin-state-badge">Vencido</span>':''}`:['producto','proveedor','actor','lote'].includes(key)?escape(value?.nombre || value?.numero || '—'):typeof value==='boolean'?(value?'Sí':'No'):value!==null && value!==undefined && value!==''?escape(value):'—';
const sections={kardex:['Kárdex de inventario','Consulta las entradas, salidas y el saldo de cada producto en unidades.'],auditoria:['Historial de acciones','Consulta las operaciones administrativas registradas. Los datos privados y contraseñas no se guardan en este historial.'],facturacion:['Facturación SRI','Configura el emisor y gestiona los comprobantes electrónicos de la farmacia.'],productos:['Productos','Gestiona precios con IVA incluido, descuento directo de hasta 85 %, clasificación tributaria y ficha farmacéutica.'],promociones:['Promociones','Crea campañas de hasta 85 %; define su orden y vigencia en hora de Ecuador.'],pedidos:['Pedidos de clientes','Consulta todos los pedidos recibidos, sus compradores y los datos de entrega.'],usuarios:['Usuarios','Crea cuentas y administra su nombre de usuario, rol y estado. Los datos de contacto se consultan al editar.'],detalles:['Detalles de pedidos','Revisa los productos, cantidades y precios registrados en cada pedido.'],proveedores:['Proveedores','Registra los proveedores con RUC y datos de contacto ecuatorianos.'],lotes:['Lotes y vencimientos','Registra entradas por lote y consulta existencias y fechas de vencimiento.'],movimientos:['Movimientos de inventario','Registra entradas o salidas justificadas; el historial identifica al administrador.'],fiscal:['Configuración de IVA','Define la tarifa general y su vigencia con respaldo normativo. Los pedidos anteriores conservan sus impuestos.']};
export function adminSectionView(name) {
  const [title,description]=name==='dashboard'?['Dashboard ejecutivo','Resumen operativo de Farmacia Reina del Cisne.']:name==='datos'?['Configuración y datos','Consulta todas las tablas y abre su gestor para realizar cambios autorizados.']:sections[name];
  document.getElementById('admin-page-title').textContent=title;document.getElementById('admin-page-description').textContent=description;
  document.getElementById('admin-dashboard').hidden=name!=='dashboard';document.getElementById('admin-records').hidden=['dashboard','fiscal','facturacion'].includes(name);document.getElementById('admin-fiscal').hidden=name!=='fiscal';document.getElementById('admin-billing').hidden=name!=='facturacion';
  document.getElementById('admin-product-filter').hidden=name!=='productos';
  document.getElementById('kardex-controls').hidden=name!=='kardex';
  document.getElementById('admin-resource-controls').hidden=name!=='datos';
  document.getElementById('admin-section-title').textContent=title;document.getElementById('admin-section-description').textContent=description;
  if(!['dashboard','fiscal','facturacion'].includes(name))document.getElementById('admin-table-choice').value=name;
  for(const link of document.querySelectorAll('[data-admin-section]')){if(link.dataset.adminSection===name)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}
  for(const group of document.querySelectorAll('.admin-advanced')){if(group.dataset.section!==name && group.querySelector('[aria-current="page"]'))group.open=true;group.dataset.section=name;}
  document.getElementById('admin-create').textContent=({productos:'Nuevo registro',usuarios:'Crear usuario',promociones:'Crear promoción →',proveedores:'Crear proveedor →',lotes:'Registrar lote →',movimientos:'Registrar ajuste →'})[name] || 'Crear registro →';
  document.getElementById('admin-product-total').hidden=name!=='productos';
  document.getElementById('admin-records').dataset.section=name;
  document.getElementById('admin-table').setAttribute('aria-label',title);
}
export function tableView(name,result) {
  const editable=['productos','promociones','proveedores','usuarios'].includes(name);const manageOrder=name==='pedidos';const labels=name==='datos'?result.resource.columns.map(({key,label})=>[key,label]):columns[result.codigo?'saldoLote':name];
  const actions=row=>editable?`<td><button class="text-link" data-edit="${escape(row.id)}" aria-label="Editar ${escape(row.nombre || row.titulo)}" ${row.activo===false && !['proveedores','usuarios'].includes(name)?'disabled':''}>Editar</button>${name==='productos' && row.activo?`<button class="text-link" data-purchase="${escape(row.id)}" aria-label="Registrar compra de ${escape(row.nombre)}">Registrar compra</button>`:''}${['proveedores','usuarios'].includes(name)?'':`<button class="text-link" data-delete="${escape(row.id)}" aria-label="Eliminar ${escape(row.nombre || row.titulo)}" ${row.activo===false?'disabled':''}>Eliminar</button>`}</td>`:manageOrder&&row.recorrido?'<td>Seguimiento automático</td>':manageOrder?`<td><button class="text-link" data-order-state="${escape(row.id)}" aria-label="Gestionar estado del pedido ${escape(row.id.slice(0,8))}">Gestionar estado</button></td>`:'';
  const rows=[...result.items];
  if(name==='kardex' && result.producto && result.page===Math.max(1,Math.ceil(result.total/result.pageSize))){
    rows.push({tipo:'Saldo de apertura',motivo:'Existencias al inicio del historial',saldo:result.saldoInicial});
  }
  document.getElementById('admin-table').innerHTML=rows.length?`<table class="admin-data-table${name==='productos'?' admin-products-table':''}"><caption${name==='productos'?' class="sr-only"':''}>${escape(name==='datos'?result.resource.label:result.codigo?'Lote '+result.codigo:name)} · ${result.total} registros</caption><thead><tr>${labels.map(([key,label])=>`<th scope="col">${label}</th>`).join('')}${editable || manageOrder?'<th scope="col">Acciones</th>':''}</tr></thead><tbody>${rows.map(row=>`<tr>${labels.map(([key])=>`<td>${name==='lotes' && key==='numero'?`<a class="text-link" href="admin.html?tabla=kardex&amp;referencia=${encodeURIComponent(row.numero)}">${escape(row.numero)}</a>`:name==='datos'?escape(row[key] ?? '—'):key==='publicacion'?escape(promotionPublication(row).label):key==='categoria'?escape(globalThis.Farmacia.catalogSections.find(row[key])?.nombre || row[key]):cell(key,key==='estado'&&row.recorrido?row.recorrido.etiqueta:row[key])}${name==='productos' && key==='nombre' && row.activo===false?' <span class="admin-state-badge">Inactivo</span>':''}${name==='productos' && key==='nombre' && row.soloConsulta?' <span class="admin-state-badge">Solo consulta</span>':''}${name==='productos' && key==='nombre'?`<small class="admin-product-stock">Stock · <span data-product-stock>${cell('stock',row.stock)}</span></small><small class="admin-product-stock">Proveedor · ${escape(row.proveedorNombre || 'Sin asignar')}</small>`:''}</td>`).join('')}${actions(row)}</tr>`).join('')}</tbody></table>`:name==='productos' && document.getElementById('admin-product-search').value.trim()?'<p class="shop-empty">No se encontraron productos con ese nombre.</p>':'<p class="shop-empty">No hay registros en esta tabla.</p>';
  if(name==='kardex')document.getElementById('kardex-resumen').textContent=result.codigo?((result.total?'Totales para ':'Sin coincidencias para ')+(result.tipo==='referencia'?'la referencia interna ':'el lote del fabricante ')+result.codigo):result.producto?'Saldo de apertura: '+result.saldoInicial+' unidades · Stock actual: '+result.producto.stock+' unidades':'';
  document.getElementById('admin-page-info').textContent=name==='productos'?`Página ${result.page} de ${Math.max(1,Math.ceil(result.total/result.pageSize))} · ${result.total?(result.page-1)*result.pageSize+1:0}–${Math.min(result.page*result.pageSize,result.total)} de ${result.total} registros`:`Página ${result.page} · ${result.total} registros`;
  if(name==='productos')document.getElementById('admin-product-total').textContent=`${result.total} productos`;
  document.getElementById('admin-prev').disabled=result.page<=1;document.getElementById('admin-next').disabled=result.page*result.pageSize>=result.total;
  document.getElementById('admin-create').hidden=!editable && !['lotes','movimientos'].includes(name);
}
export function resourceView(resources,key){
  const resource=resources.find(item=>item.key===key);
  const select=document.getElementById('admin-resource-select');
  select.innerHTML=resources.map(item=>`<option value="${escape(item.key)}">${escape(item.label)}</option>`).join('');
  select.value=key;
  document.getElementById('admin-resource-title').textContent=resource.label;
  document.getElementById('admin-resource-description').textContent='';
  document.getElementById('admin-resource-actions').innerHTML=resource.actions.filter(action=>/^(?:admin|cuenta|entregas)\.html(?:[?#]|$)/.test(action.href)).map(action=>`<a class="button button-outline" href="${escape(action.href)}">${escape(action.label)}</a>`).join('');
}
export function editorView(form,values={}) {
  form.reset();for(const [key,value] of Object.entries(values)){const field=form.elements.namedItem(key);if(!field)continue;if(field.type==='checkbox')field.checked=value;else if(field.type==='datetime-local')field.value=value?localTime(value):'';else field.value=value??'';}
  if(form.id==='product-form')document.getElementById('product-save-changes').hidden=!values.id;
  if(form.id==='user-form'){form.elements.password.required=!values.id;form.elements.password.value='';}
  document.getElementById('editor-title').textContent=(values.id?'Editar ':'Crear ')+({ 'product-form':'producto','promotion-form':'promoción','supplier-form':'proveedor','lot-form':'lote','movement-form':'ajuste de inventario','user-form':'usuario'})[form.id];
}
export function promotionEditorState(form){
  const campaign={descuentoPorcentaje:Number(form.elements.descuentoPorcentaje.value || 0),activa:form.elements.activa.checked,vistaPrevia:form.elements.vistaPrevia.checked,inicio:form.elements.inicio.value?form.elements.inicio.value+'-05:00':null,fin:form.elements.fin.value?form.elements.fin.value+'-05:00':null};
  const state=promotionPublication(campaign);
  const status=document.getElementById('promotion-publication-status');
  if(!status)return state;
  status.textContent=state.message;status.dataset.state=state.kind;
  const publish=document.getElementById('promotion-publish-discount');
  publish.hidden=state.percentage<=0 || (!campaign.vistaPrevia && campaign.activa);
  publish.disabled=state.expired;
  publish.textContent=state.scheduled?'Publicar descuento programado':'Publicar descuento del '+state.percentage+' %';
  const submit=form.querySelector('[type=submit]');
  submit.textContent=!campaign.activa?'Guardar sin publicar':campaign.vistaPrevia?'Guardar vista previa sin descuento':state.expired?'Guardar campaña finalizada':state.scheduled?'Guardar campaña programada':state.percentage>0?'Guardar y publicar descuento':'Guardar campaña sin descuento';
  submit.classList.toggle('button-primary',publish.hidden);submit.classList.toggle('button-outline',!publish.hidden);
  return state;
}
const localTime=value=>new Date(new Date(value).getTime()-5*60*60000).toISOString().slice(0,16);

export function fiscalView(data){
  const current=data.vigente;const rows=data.historial || [];
  document.getElementById('admin-fiscal').innerHTML=`<div class="admin-fiscal-grid"><section class="admin-card" aria-labelledby="fiscal-current-title"><h2 id="fiscal-current-title">Tarifa general vigente</h2><strong class="admin-metric-value">${escape(current?.tarifaGeneral ?? '—')} %</strong><p>${current?`Desde ${escape(dateTime(current.inicioVigencia))} · Ecuador`:'No se encontró una tarifa vigente.'}</p><p class="admin-card-note">${escape(current?.referenciaNormativa || '')}</p><p class="admin-card-note">Los medicamentos y demás productos elegibles se clasifican individualmente con tarifa 0 % y fundamento legal. La reducción turística al 8 % corresponde a actividades turísticas y no se aplica a esta farmacia.</p><a href="https://www.sri.gob.ec/impuesto-al-valor-agregado-iva" target="_blank" rel="noopener noreferrer" class="text-link">Consultar normativa del SRI ↗</a></section><section class="admin-card" aria-labelledby="fiscal-new-title"><h2 id="fiscal-new-title">Programar tarifa general</h2><p class="admin-card-note">Los precios publicados incluyen IVA. Una nueva tarifa actualiza el desglose de impuestos desde su vigencia y conserva el precio final. Los pedidos ya registrados no se modifican.</p><p id="fiscal-status" class="form-alert" role="alert"></p><form id="fiscal-form" class="shop-form" novalidate><div class="shop-field"><label for="fiscal-tarifaGeneral">Tarifa general (%)</label><select id="fiscal-tarifaGeneral" name="tarifaGeneral" aria-describedby="fiscal-tarifaGeneral-help fiscal-tarifaGeneral-error"><option value="13">13 %</option><option value="14">14 %</option><option value="15" selected>15 %</option></select><small id="fiscal-tarifaGeneral-help">Selecciona únicamente la tarifa general respaldada por la norma vigente.</small><span id="fiscal-tarifaGeneral-error" class="field-error" hidden></span></div><div class="shop-field"><label for="fiscal-inicioVigencia">Inicio de vigencia (hora de Ecuador, UTC−5)</label><input id="fiscal-inicioVigencia" name="inicioVigencia" type="datetime-local" required aria-describedby="fiscal-inicioVigencia-error"><span id="fiscal-inicioVigencia-error" class="field-error" hidden></span></div><div class="shop-field"><label for="fiscal-referenciaNormativa">Norma que respalda el cambio</label><textarea id="fiscal-referenciaNormativa" name="referenciaNormativa" required minlength="8" maxlength="300" rows="3" aria-describedby="fiscal-referenciaNormativa-help fiscal-referenciaNormativa-error"></textarea><small id="fiscal-referenciaNormativa-help">Número de decreto, resolución o circular y motivo. Verifica su aplicabilidad antes de guardar.</small><span id="fiscal-referenciaNormativa-error" class="field-error" hidden></span></div><button type="submit" class="button button-primary">Guardar vigencia de IVA</button></form></section></div><section class="admin-card admin-fiscal-history" aria-labelledby="fiscal-history-title"><h2 id="fiscal-history-title">Historial de tarifas</h2><div class="table-scroll" role="region" aria-label="Historial de tarifas de IVA" tabindex="0"><table class="admin-data-table"><caption class="sr-only">Tarifas generales registradas y sus fechas de vigencia</caption><thead><tr><th scope="col">Tarifa</th><th scope="col">Inicio · Ecuador</th><th scope="col">Respaldo normativo</th><th scope="col">Registrado</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${escape(row.tarifaGeneral)} %</td><td>${escape(dateTime(row.inicioVigencia))}</td><td>${escape(row.referenciaNormativa)}</td><td>${escape(dateTime(row.createdAt))}</td></tr>`).join('')}</tbody></table></div></section>`;
}

export function imagePreviewView(prefix,path){
  const image=document.getElementById(prefix+'-image-preview');
  const valid=/^assets\/(?:images\/[a-z0-9-]+\.(?:jpg|png|webp|svg)|uploads\/[a-f0-9-]+\.webp)$/.test(path || '');
  image.hidden=!valid;if(valid)image.src=publicImageUrl(path);else image.removeAttribute('src');
}
const stateLabels={pendiente:'Pendiente',confirmado:'Confirmado',preparado:'Preparado',entregado:'Entregado',cancelado:'Cancelado'};
export function orderStateView(order){
  const transitions={pendiente:['confirmado','cancelado'],confirmado:['preparado','cancelado'],preparado:['entregado','cancelado'],entregado:[],cancelado:[]};
  document.getElementById('order-state-current').textContent=`Pedido ${order.id.slice(0,8)} · Estado actual: ${stateLabels[order.estado] || order.estado}`;
  const choices=transitions[order.estado] || [];const select=document.getElementById('order-state');
  select.innerHTML=choices.length?choices.map(state=>`<option value="${state}">${stateLabels[state]}</option>`).join(''):'<option value="">Estado final: no admite cambios</option>';
  select.disabled=!choices.length;document.querySelector('#order-state-form [type=submit]').disabled=!choices.length;
  document.getElementById('order-state-status').textContent='';
  const history=order.historial || [];
  document.getElementById('order-state-history').innerHTML=history.length?`<ol>${history.map(item=>`<li>${escape(stateLabels[item.estado] || item.estado)} · ${escape(new Intl.DateTimeFormat('es-EC',{dateStyle:'short',timeStyle:'short',timeZone:'America/Guayaquil'}).format(new Date(item.createdAt)))}</li>`).join('')}</ol>`:'<p>Sin cambios de estado registrados.</p>';
}
