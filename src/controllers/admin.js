import {administration,adminFormIssues,ecuadorDateTime,ecuadorToday} from '../models/admin.js';
import {catalog} from '../models/catalog.js';
import {tableView,resourceView,editorView,promotionEditorState,adminSectionView,orderStateView,fiscalView} from '../views/admin.js';
import {promotionPublication} from '../models/promotion-publication.js';
import {message,busy,formErrors,money} from '../views/common.js';
import {confirmAction} from './dialog.js';
import {requireUser} from './layout.js';
import {auth} from '../models/auth.js';
import {dashboardView,dashboardLoadingView,dashboardErrorView} from '../views/admin-dashboard.js';
import {watchUpdates,preserveFocus} from './updates.js';
import {imageController} from './images.js';
import {billingController} from './billing.js';
import {adminCompanionController} from './admin-companion.js';
import {ZONE_FORM_DRAFT,deliveries} from '../models/deliveries.js';

const editableSections=['productos','promociones','proveedores','lotes','movimientos','usuarios'];
const sectionForms={productos:'product-form',promociones:'promotion-form',proveedores:'supplier-form',lotes:'lot-form',movimientos:'movement-form',usuarios:'user-form'};
const companionTables=[...editableSections,'pedidos','zonas','entregas'];
const companionRecordId=/^[a-z0-9][a-z0-9-]{0,79}$/;
function productValues(form){
  const fields=Object.fromEntries(Array.from(new FormData(form),([key,value])=>[key,typeof value==='string'?value.trim():value]));
  const optionalFields=['proveedorId','codigoInterno','codigoBarras','laboratorio','principioActivo','concentracion','presentacion','registroSanitario','fundamentoIva','advertencias'];
  const flags=['requiereReceta','controlado','biologico','cadenaFrio','soloConsulta'];
  return {
    ...fields,
    ...Object.fromEntries(optionalFields.map(key=>[key,fields[key] || null])),
    precio:Number(fields.precio),
    pvpMaximo:fields.pvpMaximo?Number(fields.pvpMaximo):null,
    stock:Number(fields.stock),
    stockMinimo:Number(fields.stockMinimo),
    descuentoPorcentaje:Number(fields.descuentoPorcentaje),
    ...Object.fromEntries(flags.map(key=>[key,form.elements[key].checked])),
  };
}
/** Locate the exact record across pages, checking the live administrator after every read. */
export async function findCompanionRecord({table,record,load,allowed,first}){
  if(!companionTables.includes(table)||!companionRecordId.test(record||''))throw new Error('El enlace de registro o tabla no es válido.');
  for(let page=1;;page++){
    if(!allowed())throw new Error('Inicia sesión nuevamente como administrador.');
    const result=page===1&&first?first:await load(table,page);
    if(!allowed())throw new Error('Inicia sesión nuevamente como administrador.');
    const found=result.items.find(row=>row.id===record);if(found)return {record:found,page,result};
    if(!result.items.length||!Number.isInteger(result.pageSize)||result.pageSize<1||page*result.pageSize>=result.total)return null;
  }
}
export async function adminController() {
  if(!requireUser('admin.html',true))return;
  document.getElementById('admin-area').hidden=false;
  const query=new URLSearchParams(location.search),requested=query.get('tabla'),requestedRecord=query.get('registro');
  let name=[...editableSections,'pedidos','usuarios','detalles','auditoria','fiscal','facturacion','datos','kardex',...(['zonas','entregas'].includes(requested)&&requestedRecord?['zonas','entregas']:[])].includes(requested)?requested:requested?'productos':'dashboard',page=/^[1-9]\d*$/.test(query.get('page') || '')?Math.min(100000,Number(query.get('page'))):1,result,editing=null,editingVersion=null,editingValues=null,summarySnapshot='',requestId=0,openingId=0,previousFocus=null,stateFocus=null,lotRequest=0;
  let kardexId=query.get('producto')||'';
  const batchSearch=document.getElementById('kardex-lote');
  const batchType=document.getElementById('kardex-tipo');
  const batchParam=query.has('lote') && !query.has('referencia')?'lote':'referencia';
  batchType.value=batchParam==='lote'?'fabricante':'referencia';
  batchSearch.value=name==='kardex'?(query.get(batchParam)||'').slice(0,80):'';
  const auditView=document.getElementById('admin-audit-view');
  auditView.value=query.get('tipo')==='cambios'?'cambios':'acciones';
  const ledgerSearch=document.getElementById('kardex-buscar-producto');
  ledgerSearch.value=name==='kardex'?(query.get('q')||'').slice(0,120):'';
  let batchTimer;
  const searchField=document.getElementById('admin-product-search');
  searchField.value=name==='productos' && !requestedRecord?(query.get('q') || '').slice(0,120):'';
  let searchTimer;
  let resourceKey=query.get('recurso') || 'productos',resources=null;
  const fullInventory=requested==='datos' && query.get('vista')==='completa';
  const routeQuery=()=>new URLSearchParams({tabla:name,...(name==='auditoria' && auditView.value==='cambios'?{tipo:'cambios'}:{}),...(name==='kardex'?(batchSearch.value.trim()?{[batchType.value==='fabricante'?'lote':'referencia']:batchSearch.value.trim()}:{producto:kardexId,...(ledgerSearch.value.trim()?{q:ledgerSearch.value.trim()}:{})}):{}),...(name==='datos'?{recurso:resourceKey}:{}),page:String(page),...(name==='productos' && searchField.value.trim()?{q:searchField.value.trim()}:{}),...(name==='datos' && fullInventory?{vista:'completa'}:{})});
  const dialog=document.getElementById('editor-dialog');const forms=Object.fromEntries(Object.entries(sectionForms).map(([section,id])=>[section,document.getElementById(id)]));
  const productImage=imageController(forms.productos,'product');const promoImage=imageController(forms.promociones,'promotion');
  const stateDialog=document.getElementById('order-state-dialog');const stateForm=document.getElementById('order-state-form');let stateOrder=null;
  const billing=billingController();
  const purchaseForm=forms.lotes,purchaseDetail=document.getElementById('purchase-detail'),purchaseNext=document.getElementById('purchase-next'),purchaseAdd=document.getElementById('purchase-add');
  let purchaseKey,purchaseLines=[];
  const lineCents=line=>line.cantidad*Math.round(line.costoUnitario*100);
  const currentLine=()=>({productoId:purchaseForm.elements.productoId.value,vencimiento:purchaseForm.elements.vencimiento.value,cantidad:purchaseForm.elements.cantidad.valueAsNumber,costoUnitario:purchaseForm.elements.costoUnitario.valueAsNumber});
  function showPurchaseTotal(){
    const {cantidad,costoUnitario}=forms.lotes.elements;
    const valid=cantidad.value!=='' && costoUnitario.value!=='' && cantidad.validity.valid && costoUnitario.validity.valid;
    const subtotal=purchaseLines.reduce((total,line)=>total+lineCents(line),0);
    document.getElementById('lot-total').textContent=valid || purchaseLines.length?money(subtotal+(valid?lineCents(currentLine()):0)):'—';
  }
  function purchaseStep(detail){
    const {proveedorId,fecha,comprobante}=purchaseForm.elements;
    purchaseDetail.hidden=!detail;purchaseDetail.disabled=!detail;
    proveedorId.disabled=detail;fecha.disabled=detail || !proveedorId.value;comprobante.disabled=fecha.disabled;
    purchaseAdd.hidden=!proveedorId.value;purchaseNext.textContent=detail?'Editar encabezado':'Continuar al detalle';
    purchaseNext.disabled=detail && purchaseLines.length>0;
    purchaseNext.nextElementSibling.hidden=detail;
  }
  function purchaseHeaderValid(){
    const {proveedorId,fecha,comprobante}=purchaseForm.elements,issues={};
    if(proveedorId.required && !proveedorId.value)issues.proveedorId='Selecciona el proveedor de la compra.';
    if(proveedorId.value && (!fecha.value || !fecha.validity.valid))issues.fecha='Usa la fecha de compra de hoy o una anterior.';
    if(proveedorId.value && /[<>\x00-\x1f\x7f]/.test(comprobante.value))issues.comprobante='Escribe una referencia válida del proveedor.';
    return errors(purchaseForm,issues);
  }
  purchaseNext.addEventListener('click',()=>{
    if(!purchaseDetail.hidden){purchaseStep(false);purchaseForm.elements.proveedorId.focus();return;}
    if(purchaseHeaderValid()){purchaseStep(true);purchaseForm.elements.productoId.focus();}
  });
  function renderPurchaseLines(){
    const list=document.getElementById('purchase-lines');list.replaceChildren();
    for(const [i,line] of purchaseLines.entries()){
      const item=document.createElement('li'),remove=document.createElement('button');
      item.textContent=line.nombre+' · '+line.cantidad+' × '+money(Math.round(line.costoUnitario*100))+' · '+money(lineCents(line))+' ';
      remove.type='button';remove.className='text-link';remove.textContent='Quitar';remove.setAttribute('aria-label','Quitar renglón '+(i+1)+' de '+line.nombre);
      remove.addEventListener('click',()=>{purchaseLines.splice(i,1);renderPurchaseLines();purchaseAdd.focus();});
      item.append(remove);list.append(item);
    }
    purchaseNext.disabled=purchaseLines.length>0;showPurchaseTotal();
  }
  purchaseAdd.addEventListener('click',()=>{
    if(!errors(purchaseForm,adminFormIssues(purchaseForm)))return;
    if(purchaseLines.length>=50){document.getElementById('editor-status').textContent='La compra admite hasta 50 renglones.';return;}
    const {productoId,cantidad,vencimiento}=purchaseForm.elements;
    if(!productoId.value)return;
    purchaseLines.push({...currentLine(),nombre:productoId.selectedOptions[0].textContent});
    cantidad.value='';vencimiento.value='';renderPurchaseLines();productoId.focus();
  });
  forms.lotes.addEventListener('input',showPurchaseTotal);
  let priceRequest=0;
  const priceHint=document.getElementById('lot-costoUnitario-help');
  priceHint.setAttribute('role','status');
  forms.lotes.elements.costoUnitario.addEventListener('input',()=>{
    priceRequest++;
    priceHint.textContent='';
  });
  async function loadPurchasePrice(){
    const {productoId,proveedorId,costoUnitario}=forms.lotes.elements;
    const seq=++priceRequest;
    costoUnitario.value='';
    showPurchaseTotal();
    if(!productoId.value){priceHint.textContent='Selecciona un producto para consultar su costo.';return;}
    priceHint.textContent='Consultando precio de compra…';
    try{
      const price=await administration.purchasePrice(productoId.value,proveedorId.value);
      if(seq!==priceRequest || !auth.isAdmin)return;
      if(price.costoUnitario==null){priceHint.textContent='Producto sin costo de referencia. Ingresa el valor unitario de la factura.';return;}
      costoUnitario.value=Number(price.costoUnitario).toFixed(2);
      priceHint.textContent=price.origen==='estimado'?'Costo estimado. Puedes ajustarlo según la factura.':
        proveedorId.value?'Último costo registrado con este proveedor.':'Último costo registrado sin proveedor.';
      showPurchaseTotal();
    }catch(error){if(seq===priceRequest && auth.isAdmin)priceHint.textContent='No se pudo consultar el precio. Puedes ingresar el de la factura.';}
  }
  forms.lotes.elements.proveedorId.addEventListener('change',()=>{purchaseStep(false);void loadPurchasePrice();});
  function pharmaceuticalRequired(){const form=forms.productos;form.elements.fundamentoIva.required=form.elements.ivaCategoria.value==='cero';for(const key of ['precio','stock'])form.elements[key].required=!form.elements.soloConsulta.checked;for(const key of ['pvpMaximo','laboratorio','presentacion','registroSanitario'])form.elements[key].required=form.elements.tipoProducto.value==='medicamento'&&!form.elements.soloConsulta.checked;}
  function errors(form,issues){
    if(!auth.isAdmin || !form.isConnected)return false;
    const valid=formErrors(form,issues);
    if(form===forms.productos){const file=document.getElementById('product-image-file');file.setAttribute('aria-invalid',String(Boolean(issues.imagen)));const note=document.getElementById('product-imagen-error');if(note){note.textContent=issues.imagen || '';note.hidden=!issues.imagen;}if(Object.keys(issues)[0]==='imagen')file.focus();}
    return valid;
  }
  function focusRecord(node,table){requestAnimationFrame(()=>{if(auth.isAdmin&&name===table&&node.isConnected){node.focus();node.scrollIntoView({block:'nearest'});}});}
  async function linkedDeliveryRecord(table,id,silent){
    const area=document.getElementById('admin-table');
    adminSectionView('pedidos');document.getElementById('admin-table-choice').hidden=true;
    const title=table==='zonas'?'Zona de cobertura':'Entrega';
    for(const key of ['admin-page-title','admin-section-title'])document.getElementById(key).textContent=title;
    for(const key of ['admin-page-description','admin-section-description'])document.getElementById(key).textContent='Registro guardado desde la ayuda administrativa.';
    document.getElementById('admin-create').hidden=true;
    for(const key of ['admin-prev','admin-next'])document.getElementById(key).disabled=true;
    if(!silent)area.textContent='Consultando el registro…';area.setAttribute('aria-busy','true');
    try{
      const found=await findCompanionRecord({table,record:id,allowed:()=>auth.isAdmin&&name===table&&area.isConnected,load:async(_table,page)=>table==='entregas'?deliveries.list(page):deliveries.adminZones().then(items=>({items,total:items.length,pageSize:items.length||1}))});
      if(!found){area.textContent='El registro ya no está disponible o no pertenece a esta sección.';return;}
      const record=found.record,card=document.createElement('article');card.className='admin-card';card.tabIndex=-1;card.dataset.companionRecord=id;
      const fields=table==='zonas'?[['Registro',record.id],['Nombre',record.nombre],['Provincia',record.provincia],['Cantón',record.canton],['Tarifa en USD',record.tarifaCentavos==null?'Por confirmar':(record.tarifaCentavos/100).toFixed(2)],['Activa',record.activa?'Sí':'No'],['Versión',record.version]]:[['Registro',record.id],['Pedido',record.pedidoId],['Estado',record.estado],['Repartidor',record.repartidor?.nombre||'Sin asignar'],['Versión',record.version]];
      const list=document.createElement('dl');for(const [label,value] of fields){const term=document.createElement('dt'),description=document.createElement('dd');term.textContent=label;description.textContent=value??'—';list.append(term,description);}card.append(list);
      const link=document.createElement('a');link.href='entregas.html';link.className='text-link';link.textContent='Gestionar entregas y cobertura';card.append(link);preserveFocus(area,()=>area.replaceChildren(card));document.getElementById('admin-page-info').textContent='Registro localizado';if(!silent)focusRecord(card,table);
    }catch(error){if(auth.isAdmin&&name===table)area.textContent='No se pudo consultar el registro. Vuelve a abrir Ver registro para intentarlo de nuevo.';throw error;}
    finally{area.removeAttribute('aria-busy');}
  }
  async function render({silent=false,loadedResult=null}={}){
    if(!auth.isAdmin || !document.getElementById('admin-area'))return;
    const id=++requestId;const tableName=name;const tablePage=page;
    document.getElementById('admin-table-choice').hidden=false;
    if(['zonas','entregas'].includes(tableName)){await linkedDeliveryRecord(tableName,requestedRecord,silent);return;}
    if(!silent)adminSectionView(tableName);
    if(tableName==='facturacion'){await billing.render({silent});return;}
    if(tableName==='fiscal'){
      if(silent)return;
      const area=document.getElementById('admin-fiscal');area.setAttribute('aria-busy','true');area.innerHTML='<p class="admin-card admin-empty" role="status">Cargando tarifas y vigencias…</p>';
      try{const loaded=await administration.fiscal();if(id===requestId && auth.isAdmin)fiscalView(loaded);}
      catch(error){if(id!==requestId || !auth.isAdmin)return;area.innerHTML='<p class="admin-card admin-empty">No se pudieron consultar las tarifas. Selecciona Configuración de IVA para volver a intentar.</p>';throw error;}
      finally{if(id===requestId)area.removeAttribute('aria-busy');}return;
    }
    if(tableName==='dashboard'){
      const dashboard=document.getElementById('admin-dashboard');dashboard.setAttribute('aria-busy','true');if(!silent)dashboardLoadingView();
      try{const data=await administration.summary();if(id===requestId && auth.isAdmin){const snapshot=JSON.stringify({...data,generadoEn:null});if(!silent || snapshot!==summarySnapshot){preserveFocus(dashboard,()=>dashboardView(data));summarySnapshot=snapshot;}}}
      catch(error){if(id!==requestId || !auth.isAdmin)return;if(!silent)dashboardErrorView();throw error;}
      finally{if(id===requestId)dashboard.removeAttribute('aria-busy');}return;
    }
    const table=document.getElementById('admin-table');const create=document.getElementById('admin-create');
    table.setAttribute('aria-busy','true');if(!silent){result=null;table.innerHTML='<p class="shop-empty" role="status">Cargando registros…</p>';create.disabled=true;for(const button of ['admin-prev','admin-next'])document.getElementById(button).disabled=true;}
    try{
      if(tableName==='datos'){
        if(!resources){
          const available=await administration.resources();
          const hidden=['configuracion-emisor','secuencias-factura','facturas','entregas','sesiones-moviles','incidencias-entrega'];
          resources=fullInventory ? available.map(item=>({...item,actions:[]})) : available
            .filter(item=>!hidden.includes(item.key))
            .map(item=>({...item,actions:item.actions.filter(action=>!action.href.startsWith('entregas.html'))}));
        }
        if(id!==requestId || !auth.isAdmin)return;
        if(!resources.some(resource=>resource.key===resourceKey))resourceKey=resources[0].key;
        if(!silent){resourceView(resources,resourceKey);history.replaceState(null,'','admin.html?'+routeQuery());}
      }
      let loaded=loadedResult;
      if(tableName==='kardex'){
        ledgerSearch.disabled=Boolean(batchSearch.value.trim());
        if(ledgerSearch.disabled)document.getElementById('kardex-coincidencias').textContent='';
        document.getElementById('kardex-producto').disabled=ledgerSearch.disabled;
      }
      if(tableName==='kardex' && batchSearch.value.trim()){
        const codigo=batchSearch.value.trim();
        const tipo=batchType.value;
        const items=await administration.lotLedger(codigo,tipo);
        loaded={codigo,tipo,items,total:items.length,page:1,pageSize:Math.max(items.length,1)};
      }else if(tableName==='kardex'){
        const select=document.getElementById('kardex-producto');
        if(!silent || !select.options.length){
          const term=ledgerSearch.value.trim();
          const {items:products,total}=await administration.table('productos',1,term);
          if(id!==requestId || !auth.isAdmin)return;
          document.getElementById('kardex-coincidencias').textContent=total>products.length?
            `Hay ${total} productos. Escribe más del nombre para acotar los ${products.length} resultados visibles.`:'';
          if(!term && kardexId && !products.some(product=>product.id===kardexId)){
            loaded=await administration.kardex(kardexId,tablePage);
            if(loaded.producto)products.push(loaded.producto);
          }
          if(id!==requestId || !auth.isAdmin)return;
          products.sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
          populate(select,products);
          if(products.some(p=>p.id===kardexId))select.value=kardexId;
          kardexId=select.value;
          history.replaceState(null,'','admin.html?'+routeQuery());
        }
        loaded=loaded || (kardexId?await administration.kardex(kardexId,tablePage):{items:[],total:0,page:1,pageSize:20});
      }else if(tableName==='auditoria'){
        const tipo=auditView.value;
        loaded={...await administration.audit(tipo,tablePage),tipo};
      }else if(!loaded)loaded=await (tableName==='datos'?administration.resourceTable(resourceKey,tablePage):administration.table(tableName,tablePage,searchField.value.trim()));
      if(id!==requestId || !auth.isAdmin || (silent && document.querySelector('dialog[open]')))return;
      const lastPage=Math.max(1,Math.ceil(loaded.total/loaded.pageSize));
      if(['productos','datos'].includes(tableName) && tablePage>lastPage){
        page=lastPage;const route=new URLSearchParams(location.search);route.set('tabla',tableName);route.set('page',String(page));if(tableName==='datos')route.set('recurso',resourceKey);
        history.replaceState(null,'','admin.html?'+route);await render({silent});return;
      }
      if(!silent || JSON.stringify(loaded)!==JSON.stringify(result)){result=loaded;preserveFocus(table,()=>tableView(tableName,loaded));}
      create.disabled=false;
    }
    catch(error){if(id!==requestId || !auth.isAdmin)return;if(!silent)table.innerHTML='<p class="shop-empty">No se pudieron cargar los registros. Selecciona la sección para volver a intentar.</p>';throw error;}
    finally{if(id===requestId)table.removeAttribute('aria-busy');}
  }
  function populate(select,items,{empty=null,label=item=>item.nombre}={}){
    select.replaceChildren();if(empty!==null){const option=document.createElement('option');option.value='';option.textContent=empty;select.append(option);}
    for(const item of items){const option=document.createElement('option');option.value=item.id;option.textContent=label(item);select.append(option);}select.required=empty===null;
  }
  async function loadMovementLots(){
    const form=forms.movimientos;const id=++lotRequest;const productId=form.elements.productoId.value;const select=form.elements.loteId;const status=document.getElementById('movement-lot-status');const submit=form.querySelector('[type=submit]');
    select.disabled=true;submit.disabled=true;status.textContent='Consultando lotes del producto…';
    try{const data=await administration.lots(productId);if(id!==lotRequest || !auth.isAdmin)return;populate(select,data.items,{empty:'Existencias sin lote',label:lot=>`${lot.numero} · ${lot.stock} unidades · vence ${lot.vencimiento.slice(0,10)}`});status.textContent=data.items.length?'Selecciona el lote correspondiente o las existencias sin lote.':'Este producto todavía no tiene lotes registrados.';select.disabled=false;submit.disabled=false;}
    catch(error){if(id!==lotRequest || !auth.isAdmin)return;status.textContent=error.message;message(error.message,true);}
  }
  async function open(record,purchaseProduct){
    const origin=name,section=purchaseProduct?'lotes':name;
    const id=++openingId,opener=document.activeElement;
    const choicesRequest=section==='lotes'?administration.products().then(products=>products.filter(product=>product.activo)):
      ['promociones','movimientos'].includes(section)?catalog.all().then(products=>products.filter(product=>section!=='promociones'||globalThis.Farmacia.pharmacyPolicy.allowsPromotion(product))):Promise.resolve([]);
    const [choices,suppliers]=await Promise.all([choicesRequest,
      ['productos','lotes'].includes(section)?administration.suppliers():Promise.resolve(null)]);
    if(section==='usuarios' && record)record=await administration.user(record.id);
    if(id!==openingId || name!==origin || !auth.isAdmin || !dialog.isConnected)return;
    editing=record?.id || null;editingVersion=record?.updatedAt || null;previousFocus=opener;
    for(const [key,form] of Object.entries(forms))form.hidden=key!==section;
    const form=forms[section];if(!form)return;
    if(choices.length || ['promociones','lotes','movimientos'].includes(section))populate(form.elements.productoId,choices);
    if(section==='lotes')populate(form.elements.proveedorId,suppliers.items.filter(s=>s.activo),{empty:'Sin proveedor'});
    if(section==='productos'){
      const available=suppliers.items.filter(s=>s.activo || s.id===record?.proveedorId);
      const field=form.elements.proveedorId;
      populate(field,available,{empty:'Sin asignar',label:s=>s.nombre+(s.activo?'':' (inactivo)')});
      field.setAttribute('aria-describedby','product-proveedorId-error product-supplier-help');
      document.getElementById('product-supplier-help').textContent=available.some(s=>s.activo)?'':'Registra un proveedor en Administración → Proveedores para poder seleccionarlo.';
    }
    editorView(form,record);errors(form,{});document.getElementById('editor-status').textContent='';
    if(section==='productos'){productImage.reset();pharmaceuticalRequired();editingValues=productValues(form);}
    if(section==='promociones'){promoImage.reset();promotionEditorState(form);}
    if(section==='lotes'){
      const supplier=form.elements.proveedorId,product=form.elements.productoId;
      const available=new Set(suppliers.items.filter(item=>item.activo).map(item=>item.id));
      if(purchaseProduct)product.value=purchaseProduct.id;
      const selected=purchaseProduct?.proveedorId;
      supplier.value=available.has(selected)?selected:available.size===1?available.values().next().value:'';
      product.required=true;product.onchange=loadPurchasePrice;
      purchaseKey=crypto.randomUUID();purchaseLines=[];renderPurchaseLines();
      form.elements.fecha.value=ecuadorToday();form.elements.fecha.max=ecuadorToday();purchaseStep(false);
      void loadPurchasePrice();
      form.elements.vencimiento.min=ecuadorToday();
      showPurchaseTotal();
      supplier.required=Boolean(purchaseProduct);
      form.querySelector('label[for="lot-proveedorId"]').textContent=purchaseProduct?'Proveedor de la compra':'Proveedor (opcional)';
      if(purchaseProduct)document.getElementById('editor-title').textContent='Registrar compra a proveedor';
    }
    dialog.showModal();form.querySelector('input:not([type=hidden]),select,textarea')?.focus();
    if(section==='movimientos')await loadMovementLots();
  }
  document.getElementById('admin-create').addEventListener('click',()=>open().catch(error=>message(error.message,true)));
  document.getElementById('admin-dashboard').addEventListener('click',async event=>{if(!event.target.closest('#admin-retry-summary'))return;try{message('');await render();}catch(error){message(error.message,true);}});
  searchField.addEventListener('input',()=>{
    clearTimeout(searchTimer);
    requestId++;
    page=1;
    history.replaceState(null,'','admin.html?'+routeQuery());
    searchTimer=setTimeout(()=>{if(name==='productos' && auth.isAdmin)render().catch(error=>message(error.message,true));},200);
  });
  function refreshBatchSearch(){
    clearTimeout(batchTimer);
    requestId++;
    page=1;
    document.getElementById('kardex-resumen').textContent='';
    document.getElementById('admin-table').textContent='Consultando inventario…';
    history.replaceState(null,'','admin.html?'+routeQuery());
    batchTimer=setTimeout(()=>{if(name==='kardex')render().catch(error=>message(error.message,true));},200);
  }
  ledgerSearch.addEventListener('input',()=>{kardexId='';refreshBatchSearch();});
  auditView.addEventListener('change',()=>{page=1;history.replaceState(null,'','admin.html?'+routeQuery());render().catch(error=>message(error.message,true));});
  batchSearch.addEventListener('input',refreshBatchSearch);
  batchType.addEventListener('change',refreshBatchSearch);
  document.getElementById('admin-table-choice').addEventListener('change',async event=>{name=event.target.value;page=1;searchField.value='';history.replaceState(null,'','admin.html?tabla='+name);try{await render();}catch(error){message(error.message,true);}});
  for(const [id,offset] of [['admin-prev',-1],['admin-next',1]])document.getElementById(id).addEventListener('click',async()=>{page+=offset;history.replaceState(null,'','admin.html?'+routeQuery());try{await render();}catch(error){message(error.message,true);}});
  document.getElementById('admin-resource-select').addEventListener('change',async event=>{resourceKey=event.target.value;page=1;history.replaceState(null,'','admin.html?'+routeQuery());try{await render();}catch(error){message(error.message,true);}});
  document.getElementById('kardex-producto').addEventListener('change',async event=>{
    kardexId=event.target.value;page=1;
    history.replaceState(null,'','admin.html?'+routeQuery());
    try{await render({silent:true});}catch(error){message(error.message,true);}
  });
  forms.productos.elements.ivaCategoria.addEventListener('change',pharmaceuticalRequired);
  forms.productos.elements.tipoProducto.addEventListener('change',pharmaceuticalRequired);
  forms.productos.elements.soloConsulta.addEventListener('change',pharmaceuticalRequired);
  for(const event of ['input','change'])forms.promociones.addEventListener(event,()=>promotionEditorState(forms.promociones));
  document.getElementById('promotion-publish-discount')?.addEventListener('click',()=>{
    const form=forms.promociones;if(!auth.isAdmin || form.querySelector('[type=submit][aria-busy=true]'))return;
    form.elements.activa.checked=true;form.elements.vistaPrevia.checked=false;promotionEditorState(form);form.requestSubmit();
  });
  forms.movimientos.elements.productoId.addEventListener('change',()=>void loadMovementLots());
  const supplierDialog=document.getElementById('lot-supplier-dialog');
  const supplierForm=document.getElementById('lot-supplier-form');
  async function chooseLotSupplier(row){
    const data=await administration.suppliers();
    if(name!=='lotes' || !auth.isAdmin || supplierDialog.open)return;
    const active=data.items.filter(item=>item.activo);
    if(!active.length){message('Registra un proveedor activo en Proveedores para asignarlo a esta compra.',true);return;}
    populate(supplierForm.elements.proveedorId,active,{empty:active.length===1?null:'Selecciona un proveedor'});
    supplierForm.elements.proveedorId.required=true;
    supplierForm.dataset.lot=row.id;
    document.getElementById('lot-supplier-reference').textContent=row.producto.nombre+' · '+row.numero;
    supplierDialog.showModal();
  }
  document.getElementById('lot-supplier-cancel').addEventListener('click',()=>supplierDialog.close());
  supplierForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const button=supplierForm.querySelector('[type=submit]');
    if(button.disabled || !auth.isAdmin)return;
    busy(button,true);
    try{await administration.assignLotSupplier(supplierForm.dataset.lot,supplierForm.elements.proveedorId.value);supplierDialog.close();await render();message('Proveedor asignado a la compra.');}
    catch(error){supplierDialog.close();message(error.message,true);}
    finally{busy(button,false);}
  });
  document.getElementById('admin-table').addEventListener('click',async event=>{
    const button=event.target.closest('button');if(!button)return;
    const row=result?.items.find(row=>row.id===(button.dataset.edit || button.dataset.delete || button.dataset.orderState || button.dataset.purchase || button.dataset.lotSupplier));if(!row)return;
    try{if(button.dataset.lotSupplier){await chooseLotSupplier(row);}else if(button.dataset.purchase){await open(undefined,row);}else if(button.dataset.orderState){stateFocus=button;stateOrder=row;orderStateView(row);stateDialog.showModal();stateForm.querySelector('select').focus();}else if(button.dataset.edit)await open(row);else if(button.dataset.delete && await confirmAction(`¿Eliminar ${row.nombre || row.titulo}? Los productos vendidos se conservan en el historial.`)){busy(button,true);await (name==='productos'?administration.removeProduct(row.id):administration.removePromotion(row.id));await render();if(auth.isAdmin){document.getElementById('admin-create')?.focus();message('Registro eliminado.');}}}catch(error){message(error.message,true);}finally{if(button.isConnected)busy(button,false);}
  });
  async function saveEditor(section,form,event,partial=false){
    event.preventDefault();if(!auth.isAdmin || !form.isConnected || form.querySelector('button[aria-busy=true]'))return;
    if(section==='lotes' && purchaseDetail.hidden){purchaseNext.click();return;}
    const status=document.getElementById('editor-status');const image=section==='productos'?productImage:section==='promociones'?promoImage:null;
    if(image?.pending){status.textContent='Espera a que termine de cargar la imagen.';return;}
    const issues=adminFormIssues(form);
    const onlyStaged=section==='lotes' && purchaseLines.length>0 && !form.elements.cantidad.value && !form.elements.vencimiento.value;
    if(onlyStaged)for(const field of ['productoId','cantidad','vencimiento','costoUnitario'])delete issues[field];
    if(!errors(form,issues)){status.textContent='Revisa los campos indicados antes de guardar.';return;}
    const fields=Object.fromEntries(new FormData(form));let values;
    if(section==='productos'){
      values=productValues(form);
      if(partial){
        if(!editing || !editingValues)return;
        values=Object.fromEntries(Object.entries(values).filter(([key,value])=>value!==editingValues[key]));
        if(!Object.keys(values).length){status.textContent='No hay cambios para guardar.';return;}
      }
      if(editing)values.esperadoUpdatedAt=editingVersion;
    }
    else if(section==='promociones')values={...fields,imagen:fields.imagen || null,alt:fields.imagen?fields.alt:null,descuentoPorcentaje:Number(fields.descuentoPorcentaje),activa:form.elements.activa.checked,vistaPrevia:form.elements.vistaPrevia.checked,orden:Number(fields.orden),inicio:ecuadorDateTime(fields.inicio),fin:ecuadorDateTime(fields.fin)};
    else if(section==='proveedores')values={...fields,activo:form.elements.activo.checked};
    else if(section==='usuarios'){values={...fields,username:fields.username?globalThis.Farmacia.validation.normalizeUsername(fields.username):null,activo:form.elements.activo.checked};if(!fields.password)delete values.password;if(editing)values.esperadoUpdatedAt=editingVersion;}
    else if(section==='lotes'){
      const {proveedorId,fecha,comprobante}=form.elements;
      const detalles=purchaseLines.map(({nombre,...line})=>line);
      if(!onlyStaged)detalles.push(currentLine());
      if(detalles.length>50){status.textContent='La compra admite hasta 50 renglones.';return;}
      values=proveedorId.value?{claveSolicitud:purchaseKey,proveedorId:proveedorId.value,fecha:fecha.value,...(comprobante.value.trim()?{comprobante:comprobante.value.trim()}:{}),detalles}:{...detalles[0],numero:'INTERNO-'+purchaseKey,proveedorId:null};
    }
    else values={...fields,loteId:fields.loteId || null,cantidad:Number(fields.cantidad)};
    if(editing && ['promociones','proveedores'].includes(section))values.esperadoUpdatedAt=editingVersion;
    const save={productos:()=>partial?administration.patchProduct(values,editing):administration.saveProduct(values,editing),promociones:()=>administration.savePromotion(values,editing),proveedores:()=>administration.saveSupplier(values,editing),lotes:()=>values.detalles?administration.savePurchase(values):administration.saveLot(values),movimientos:()=>administration.saveMovement(values),usuarios:()=>administration.saveUser(values,editing)}[section];
    const submit=partial?document.getElementById('product-save-changes'):form.querySelector('[type=submit]');const locked=Array.from(form.elements).filter(control=>!control.disabled && control!==submit);for(const control of locked)control.disabled=true;busy(submit,true);for(const button of dialog.querySelectorAll('[data-editor-close]'))button.disabled=true;status.textContent='';let serverIssues;
    try{const saved=await save();if(!auth.isAdmin || !dialog.isConnected)return;dialog.close();await render();if(auth.isAdmin){message(section==='lotes'?(values.detalles?'Compra registrada por '+money(saved.totalCentavos)+'. Se actualizaron las existencias.':'Lote registrado. Se actualizaron las existencias del producto.'):section==='promociones'?promotionPublication(values).message:'Cambios guardados en la farmacia.');document.getElementById('admin-create')?.focus();}}
    catch(error){status.textContent=error.message;serverIssues=Object.fromEntries((error.details || []).map(issue=>[issue.field,issue.message]));}
    finally{for(const control of locked)control.disabled=false;busy(submit,false);for(const button of dialog.querySelectorAll('[data-editor-close]'))button.disabled=false;if(serverIssues)errors(form,serverIssues);}
  }
  for(const [section,form] of Object.entries(forms))form.addEventListener('submit',event=>saveEditor(section,form,event));
  document.getElementById('product-save-changes').addEventListener('click',event=>saveEditor('productos',forms.productos,event,true));
  document.getElementById('admin-fiscal').addEventListener('submit',async event=>{
    if(event.target.id!=='fiscal-form')return;event.preventDefault();const form=event.target;const submit=form.querySelector('[type=submit]');if(submit.disabled)return;
    const status=document.getElementById('fiscal-status');const issues=adminFormIssues(form);if(!formErrors(form,issues)){status.textContent='Revisa la tarifa, fecha y respaldo normativo.';return;}
    const fields=Object.fromEntries(new FormData(form));const values={tarifaGeneral:Number(fields.tarifaGeneral),inicioVigencia:ecuadorDateTime(fields.inicioVigencia),referenciaNormativa:fields.referenciaNormativa.trim()};
    if(!await confirmAction(`¿Guardar la tarifa general de ${values.tarifaGeneral} % desde ${fields.inicioVigencia.replace('T',' ')} (Ecuador)? Se conservarán los impuestos de pedidos anteriores.`))return;
    const locked=Array.from(form.elements).filter(control=>!control.disabled && control!==submit);for(const control of locked)control.disabled=true;busy(submit,true);status.textContent='';let serverIssues;
    try{await administration.saveFiscal(values);await render();message('Vigencia de IVA guardada. La nueva tarifa se aplicará desde la fecha indicada.',false,true);}
    catch(error){status.textContent=error.message;serverIssues=Object.fromEntries((error.details || []).map(issue=>[issue.field,issue.message]));}
    finally{for(const control of locked)control.disabled=false;busy(submit,false);if(serverIssues)formErrors(form,serverIssues);}
  });
  stateForm.addEventListener('submit',async event=>{
    event.preventDefault();if(!stateOrder || !auth.isAdmin || stateForm.querySelector('[type=submit][aria-busy=true]'))return;
    const estado=stateForm.elements.estado.value;if(!estado)return;
    if(estado==='cancelado' && !await confirmAction('¿Cancelar este pedido y devolver sus unidades al inventario?'))return;
    const submit=stateForm.querySelector('[type=submit]');busy(submit,true);stateForm.elements.estado.disabled=true;stateForm.querySelector('[data-state-close]').disabled=true;
    try{const saved=await administration.changeOrderState(stateOrder.id,estado,stateOrder.updatedAt);stateOrder=saved;stateDialog.close();await render();message('Estado actualizado. El cliente podrá verlo en Mis pedidos.');document.querySelector(`[data-order-state="${CSS.escape(saved.id)}"]`)?.focus();}
    catch(error){document.getElementById('order-state-status').textContent=error.message;}
    finally{busy(submit,false);stateForm.elements.estado.disabled=false;stateForm.querySelector('[data-state-close]').disabled=false;}
  });
  dialog.addEventListener('cancel',event=>{if(!productImage.pending && !promoImage.pending && dialog.querySelector('button[aria-busy=true]'))event.preventDefault();});
  stateDialog.addEventListener('cancel',event=>{if(stateForm.querySelector('[type=submit][aria-busy=true]'))event.preventDefault();});
  for(const button of document.querySelectorAll('[data-state-close]'))button.addEventListener('click',()=>stateDialog.close());
  for(const button of document.querySelectorAll('[data-editor-close]'))button.addEventListener('click',()=>dialog.close());
  // The section has its recovery handlers; a data error must not lock navigation.
  try{
    await render();
    if(requestedRecord&&!['zonas','entregas'].includes(name)){
      const table=name,found=await findCompanionRecord({table,record:requestedRecord,first:page===1?result:null,load:administration.table,allowed:()=>auth.isAdmin&&name===table&&document.getElementById('admin-table')?.isConnected});
      if(!found)throw new Error('El registro ya no está disponible o no pertenece a esta sección.');
      if(page!==found.page){page=found.page;await render({loadedResult:found.result});}
      if(auth.isAdmin&&name===table){const index=result.items.findIndex(row=>row.id===requestedRecord),row=document.querySelectorAll('#admin-table tbody tr')[index];if(row){row.tabIndex=-1;row.dataset.companionRecord=requestedRecord;focusRecord(row,table);}}
    }
  }catch(error){message(error.message,true,true);}
  async function navigate(section){
    if(!auth.isAdmin)throw new Error('Inicia sesión nuevamente como administrador.');
    if(document.querySelector('dialog[open]'))throw new Error('Termina o cierra el formulario abierto antes de cambiar de sección.');
    if(section==='entregas'){location.assign('entregas.html');return;}
    if(![...editableSections,'dashboard','pedidos','usuarios','detalles','fiscal','facturacion','datos','kardex','auditoria'].includes(section))throw new Error('Esa sección no está disponible.');
    name=section;page=1;searchField.value='';history.replaceState(null,'',section==='dashboard'?'admin.html':'admin.html?tabla='+section);await render();
    document.getElementById('contenido').focus();
  }
  async function openEditor(section,values={},record){
    if(section==='entregas'){
      if(!auth.isAdmin)throw new Error('Inicia sesión nuevamente como administrador.');
      const allowed=['nombre','provincia','canton','tarifaCentavos','ivaCategoria','fundamentoIva','activa'];
      const draft=Object.fromEntries(Object.entries(values).filter(([key])=>allowed.includes(key)));
      sessionStorage.setItem(ZONE_FORM_DRAFT,JSON.stringify({values:draft,createdAt:Date.now()}));location.assign('entregas.html#delivery-zone-editor');return;
    }
    if(!editableSections.includes(section))throw new Error('Usa los controles específicos de esa sección.');
    await navigate(section);await open(record);
    const form=forms[section];
    for(const [key,value] of Object.entries(values)){const field=form.elements.namedItem(key);if(!field || value==null)continue;if(field.type==='checkbox')field.checked=Boolean(value);else field.value=String(value);}
    if(section==='lotes' && values.productoId && values.proveedorId===undefined)form.elements.productoId.dispatchEvent(new Event('change'));
    if(section==='lotes'){
      if(values.proveedorId===null)form.elements.proveedorId.value='';
      if(values.costoUnitario!=null){
        priceRequest++;form.elements.costoUnitario.value=String(values.costoUnitario);priceHint.textContent='';showPurchaseTotal();
      }else if(values.proveedorId!==undefined)void loadPurchasePrice();
    }
    if(section==='productos')pharmaceuticalRequired();
    if(section==='promociones')promotionEditorState(form);
    if(section==='movimientos')await loadMovementLots();
    form.querySelector('input:not([type=hidden]),select,textarea')?.focus();
  }
  const refresh=watchUpdates(()=>render({silent:true}),{canRefresh:()=>auth.isAdmin && !document.querySelector('dialog[open]') && !document.querySelector('#admin-area [aria-busy=true]')});
  adminCompanionController({refresh,navigate,openEditor});
  dialog.addEventListener('close',()=>{lotRequest++;priceRequest++;openingId++;forms.usuarios.elements.password.value='';productImage.reset();promoImage.reset();if(!auth.isAdmin || !dialog.isConnected)return;(previousFocus?.isConnected?previousFocus:document.getElementById('admin-create'))?.focus();void refresh();});
  stateDialog.addEventListener('close',()=>{if(!auth.isAdmin || !stateDialog.isConnected)return;if(stateFocus?.isConnected)stateFocus.focus();void refresh();});
  if(new URLSearchParams(location.search).get('crear')==='1' && editableSections.includes(name) && result && auth.isAdmin)await open();
}
