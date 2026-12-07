const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const sharp=require('sharp');
const {Prisma}=require('@prisma/client');
const {MODELS,INITIAL_FISCAL,MigrationError,parseArgs,configFromEnvironment,collectUploads,inspectUploadFiles,migrate,safeError,runCli}=require('../../scripts/migrate-cloud.cjs');
const reference='assets/uploads/12345678-1234-4123-8123-123456789abc.webp';
const anotherReference='assets/uploads/12345678-1234-4123-8123-123456789abd.webp';
const privateHash='$2b$12$contraseña-hash-privado-no-publicable';
const privateEmail='cliente-privado@example.ec';
const privateVerificationHash='c'.repeat(64);
test('la transferencia conserva direcciones, favoritos, reseñas e incidencias y valida sus relaciones',async()=>{
 const snapshot=fixture(),createdAt=new Date('2026-11-03T12:00:00Z');
 snapshot.direccionGuardada=[{id:'direccion-original',userId:'cliente-original',alias:'Casa',provincia:'Pichincha',ciudad:'Puerto Quito',direccion:'Calle principal s/n',codigoPostal:'170950',createdAt,updatedAt:createdAt}];
 snapshot.favorito=[{id:'favorito-original',userId:'cliente-original',productoId:'producto-original',createdAt}];
 snapshot.resenaProducto=[{id:'resena-original',userId:'cliente-original',productoId:'producto-original',detalleId:'detalle-original',puntuacion:4,comentario:'Entrega puntual',createdAt,updatedAt:createdAt}];
 snapshot.entregaIncidencia=[{id:'incidencia-original',entregaId:'entrega-original',actorId:'repartidor-original',tipo:'retraso',descripcion:'Demora por lluvia',resueltaAt:createdAt,createdAt,updatedAt:createdAt}];
 const target=targetClient(),result=await migrate({source:sourceClient(snapshot),target,apply:true});
 for(const model of ['direccionGuardada','favorito','resenaProducto','entregaIncidencia']){assert.equal(result.origen[model],1);assert.deepEqual(target.state[model],snapshot[model]);}
 const invalid={...snapshot,resenaProducto:[{...snapshot.resenaProducto[0],detalleId:'detalle-ajeno'}]};await assert.rejects(migrate({source:sourceClient(invalid),target:targetClient(),apply:true}),e=>e.code==='SOURCE_RELATIONS');
});
function fixture(uploaded=false){
  const createdAt=new Date('2024-01-02T03:04:05.123Z');
  const updatedAt=new Date('2024-02-03T04:05:06.789Z');
  return {
    direccionGuardada:[],favorito:[],resenaProducto:[],entregaIncidencia:[],adminMfa:[],adminMfaRecuperacion:[],auditoriaAdmin:[],cambioTabla:[],passwordReset:[{usuarioId:'cliente-original',tokenHash:'b'.repeat(64)}],sesionWeb:[{id:'web-original',usuarioId:'cliente-original',secretHash:'d'.repeat(64)}],pagoPractica:[],
    registroPendiente:[{usuarioId:'cliente-original',email:privateEmail,secretHash:'e'.repeat(64)}],
    revisionCatalogo:[{id:'catalogo',token:'f'.repeat(32)}],
    usuario:[{id:'cliente-original',nombre:'Cliente privado',email:privateEmail,telefono:'0979275988',passwordHash:privateHash,role:'user',tokenVersion:7,activo:false,emailVerifiedAt:null,emailVerificationRequired:true,createdAt},{id:'repartidor-original',nombre:'Repartidor privado',email:'repartidor@example.ec',telefono:'0979275988',passwordHash:privateHash,role:'repartidor',tokenVersion:1,activo:true,emailVerifiedAt:updatedAt,emailVerificationRequired:false,createdAt}],
    emailVerification:[{usuarioId:'cliente-original',email:privateEmail,tokenHash:privateVerificationHash,createdAt,expiresAt:updatedAt}],
    sesionMovil:[{id:'sesion-movil-original',usuarioId:'repartidor-original',tokenVersion:1,secretHash:'a'.repeat(64),previousSecretHash:null,expiresAt:new Date('2030-01-01T00:00:00Z'),revokedAt:createdAt,createdAt,updatedAt}],
    producto:[{id:'producto-original',proveedorId:'proveedor-original',nombre:'Alcohol',precio:new Prisma.Decimal('12.34567'),stock:9,categoria:'Salud',descripcion:'Descripción',imagen:uploaded?reference:'assets/images/producto-alcohol-antiseptico.svg',alt:'Alcohol',activo:true,createdAt,updatedAt}],
    pedido:[{id:'pedido-original',userId:'cliente-original',total:new Prisma.Decimal('27.19134'),subtotalProductos:new Prisma.Decimal('24.69134'),costoEnvioCentavos:250,envioIvaPorcentaje:15,envioBaseImponible:new Prisma.Decimal('2.17'),envioIvaMonto:new Prisma.Decimal('0.33'),zonaEntregaId:'puerto-quito',latitudEntrega:null,longitudEntrega:null,ubicacionEntregaAceptadaAt:null,estado:'entregado',entrega:'delivery',nombre:'Nombre privado',email:privateEmail,telefono:'0979275988',documento:'••••••0400',provincia:'Pichincha',ciudad:'Puerto Quito',direccion:'Domicilio privado',codigoPostal:'170101',requestKey:'solicitud-original',fingerprint:'huella-privada',createdAt,updatedAt}],
    zonaEntrega:[{id:'puerto-quito',nombre:'Cobertura administrada',provincia:'Pichincha',canton:'Puerto Quito',tarifaCentavos:250,ivaCategoria:'general',fundamentoIva:null,activa:true,version:2,createdAt,updatedAt}],
    zonaEntregaTarifa:[{id:'puerto-quito-inicial',zonaEntregaId:'puerto-quito',version:1,tarifaCentavos:null,ivaCategoria:'general',fundamentoIva:null,actorId:null,createdAt},{id:'tarifa-original',zonaEntregaId:'puerto-quito',version:2,tarifaCentavos:250,ivaCategoria:'general',fundamentoIva:null,actorId:'cliente-original',createdAt:updatedAt}],
    entrega:[{id:'entrega-original',pedidoId:'pedido-original',repartidorId:'repartidor-original',estado:'entregada',version:4,gpsVersion:3,asignadaAt:createdAt,salidaAt:createdAt,llegadaAt:updatedAt,finalizadaAt:updatedAt,latitud:null,longitud:null,precision:null,registradaAt:null,recibidaAt:null,createdAt,updatedAt}],
    pago:[{id:'pago-original',pedidoId:'pedido-original',proveedor:'payphone',entorno:'sandbox',estado:'revision',moneda:'USD',totalCentavos:2719,sinIvaCentavos:2719,baseIvaCentavos:0,ivaCentavos:0,paymentId:null,providerTransactionId:null,urlPago:null,confirmacionIniciadaAt:null,confirmadaAt:null,revisionMotivo:'prueba_sintetica',createdAt,updatedAt}],
    pedidoDetalle:[{id:'detalle-original',pedidoId:'pedido-original',productoId:'producto-original',nombreProducto:'Alcohol anterior',cantidad:2,precioUnitario:new Prisma.Decimal('12.34567'),precioOriginal:new Prisma.Decimal('15.12345'),descuentoPorcentaje:18}],
    promocion:[{id:'promocion-original',titulo:'Promoción',descripcion:'Descripción',etiqueta:'Promo',productoId:'producto-original',activa:true,vistaPrevia:false,descuentoPorcentaje:18,imagen:uploaded?reference:null,alt:null,orden:4,inicio:createdAt,fin:updatedAt,createdAt,updatedAt:new Date('1970-01-01T00:00:00.000Z')}],
    pedidoEstado:[{id:'historial-original',pedidoId:'pedido-original',anterior:'pendiente',estado:'entregado',actorId:'cliente-original',createdAt}],
    semilla:[{id:'catalogo-inicial-v1',createdAt}],
    configuracionFiscal:[{...INITIAL_FISCAL,inicioVigencia:new Date(INITIAL_FISCAL.inicioVigencia),createdAt,updatedAt}],
    proveedor:[{id:'proveedor-original',nombre:'Proveedor privado',ruc:'0102030400001',email:privateEmail,telefono:'+593979275988',direccion:'Domicilio privado',activo:true,createdAt,updatedAt}],
    compraProveedor:[{id:'compra-original',proveedorId:'proveedor-original',fecha:'2026-01-10',comprobante:'REC-001'}],
    lote:[{id:'lote-original',compraId:'compra-original',renglon:1,cantidadRecibida:3,productoId:'producto-original',numero:'LOTE-01',vencimiento:'2035-12-31',stock:2,costoUnitario:new Prisma.Decimal('2.15'),proveedorId:'proveedor-original',createdAt,updatedAt}],
    pedidoDetalleLote:[{id:'asignacion-original',detalleId:'detalle-original',loteId:'lote-original',cantidad:1}],
    movimientoInventario:[{id:'movimiento-original',productoId:'producto-original',actorId:'cliente-original',pedidoId:'pedido-original',tipo:'venta',cantidad:1,motivo:'Reserva original del pedido',createdAt}],
    movimientoLote:[{movimientoId:'movimiento-original',loteId:'lote-original'}],
    configuracionEmisor:[{id:'principal',ruc:'0102030400001',razonSocial:'Farmacia privada',nombreComercial:'Farmacia',direccionMatriz:'Domicilio privado',direccionEstablecimiento:'Domicilio privado',establecimiento:'001',puntoEmision:'001',ambiente:'1',obligadoContabilidad:false,softwarePropio:true,rucProveedorSoftware:null,certificadoCifrado:'v1.material-cifrado-sintetico-no-publicable',certificadoVenceEn:new Date('2035-12-31T05:00:00Z'),certificadoRuc:'0102030400001',createdAt,updatedAt}],
    secuenciaFactura:[{id:'contador-original',emisorRuc:'0102030400001',ambiente:'1',establecimiento:'001',puntoEmision:'001',ultimo:7}],
    facturaPedido:[{id:'factura-original',pedidoId:'pedido-original',estado:'AUTORIZADA',ambiente:'1',emisorRuc:'0102030400001',establecimiento:'001',puntoEmision:'001',secuencial:7,claveAcceso:'1'.repeat(49),fechaEmision:createdAt,snapshot:JSON.stringify({pedidoId:'pedido-original',comprador:{identificacionComprador:'0102030400'}}),xmlBorrador:'<factura/>',xmlFirmado:'<factura-firmada/>',xmlAutorizado:'<factura-firmada/>',numeroAutorizacion:'1'.repeat(49),fechaAutorizacion:createdAt,mensajes:'[]',ultimoError:null,procesandoHasta:null,intentos:1,createdAt,updatedAt}]
  };
}

test('transferir descarta códigos MFA revocados y rechaza un segundo factor activo',async()=>{
 const snapshot=fixture();
 snapshot.adminMfa=[{usuarioId:'cliente-original',enabled:false,secretCipher:'synthetic-private-mfa'}];
 snapshot.adminMfaRecuperacion=[{id:'recovery-one',usuarioId:'cliente-original',hash:'a'.repeat(64)},{id:'recovery-two',usuarioId:'cliente-original',hash:'b'.repeat(64)}];
 const target=targetClient();await migrate({source:sourceClient(snapshot),target,apply:true});
 assert.deepEqual(target.state.adminMfa,[]);assert.deepEqual(target.state.adminMfaRecuperacion,[]);
 assert.doesNotMatch(JSON.stringify(target.state),/synthetic-private-mfa/);
 snapshot.adminMfa[0].enabled=true;
 await assert.rejects(migrate({source:sourceClient(snapshot),target:targetClient(),apply:true}),error=>error.code==='SOURCE_MFA_ACTIVE');
});
function technicalDefaults(){
 const createdAt=new Date('2026-10-28T10:00:00.123Z');
 return {
  configuracionFiscal:[{...INITIAL_FISCAL,inicioVigencia:new Date(INITIAL_FISCAL.inicioVigencia),createdAt,updatedAt:createdAt}],
  zonaEntrega:[{id:'puerto-quito',nombre:'Todo Puerto Quito',provincia:'Pichincha',canton:'Puerto Quito',tarifaCentavos:null,ivaCategoria:'general',fundamentoIva:null,activa:true,version:1,createdAt,updatedAt:createdAt}],
  zonaEntregaTarifa:[{id:'puerto-quito-inicial',zonaEntregaId:'puerto-quito',version:1,tarifaCentavos:null,ivaCategoria:'general',fundamentoIva:null,actorId:null,createdAt}]
 };
}
function sourceClient(snapshot){
  let transactions=0;const reads=[];
  const tx=Object.fromEntries(MODELS.map(model=>[model,{findMany:async options=>{reads.push(model);if(['emailVerification','passwordReset','sesionWeb','adminMfa','adminMfaRecuperacion','registroPendiente','revisionCatalogo'].includes(model)){const select=model==='revisionCatalogo'?{id:true}:{usuarioId:true,...(['sesionWeb','adminMfaRecuperacion'].includes(model)?{id:true}:{}),...(model==='adminMfa'?{enabled:true}:{})};assert.deepEqual(options,{select});return snapshot[model].map(row=>Object.fromEntries(Object.keys(select).map(key=>[key,row[key]])));}return snapshot[model];}}]));
  return {$transaction:async fn=>{transactions++;return fn(tx);},$disconnect:async()=>{},get transactions(){return transactions;},reads};
}
function targetClient({initial={},failOn,beforeTransaction}={}){
  let state=Object.fromEntries(MODELS.map(model=>[model,[...(initial[model] || [])]]));
  let transactions=0;const writes=[];const options=[];
  const target={
    async $transaction(fn,settings){
      transactions++;options.push(settings);beforeTransaction?.(transactions,state);
      const working=Object.fromEntries(MODELS.map(model=>[model,[...state[model]]]));
      const tx=Object.fromEntries(MODELS.map(model=>[model,{
        count:async()=>working[model].length,
        findMany:async()=>[...working[model]],
        deleteMany:async({where})=>{const before=working[model].length;working[model]=working[model].filter(row=>row.id!==where.id);return {count:before-working[model].length};},
        createMany:async({data,skipDuplicates})=>{
          assert.equal(skipDuplicates,undefined);
          writes.push(model);if(model===failOn)throw new Error('PG falló con '+privateEmail+' '+privateHash);
          if(data.some(row=>working[model].some(existing=>existing.id===row.id)))throw new Error('ID duplicado');
          if(model==='zonaEntregaTarifa' && data.some(row=>!working.zonaEntrega.some(zone=>zone.id===row.zonaEntregaId)))throw new Error('Zona ausente');
          working[model].push(...data);return {count:data.length};
        }
      }]));
      tx.$queryRaw=async()=>[]; // Este destino en memoria carece de triggers.
      const result=await fn(tx);state=working;return result;
    },
    $disconnect:async()=>{},
    get state(){return state;},get transactions(){return transactions;},writes,options
  };
  return target;
}
const emptyCounts=()=>Object.fromEntries(MODELS.filter(model=>model!=='revisionCatalogo').map(model=>[model,0]));
test('el importador cubre todos los modelos Prisma y no omite futuras entidades de farmacia',async()=>{
 const schema=await fs.readFile(path.resolve(__dirname,'../../backend/prisma/schema.prisma'),'utf8');
 const names=[...schema.matchAll(/^model (\w+) \{/gm)].map(match=>match[1][0].toLowerCase()+match[1].slice(1));
 // La migración siembra Rol y el alta de Usuario genera UsuarioRol en el destino.
 assert.deepEqual([...MODELS,'rol','usuarioRol'].sort(),names.sort());
 assert.ok(MODELS.indexOf('proveedor')<MODELS.indexOf('producto'));
 assert.ok(MODELS.indexOf('proveedor')<MODELS.indexOf('compraProveedor') && MODELS.indexOf('compraProveedor')<MODELS.indexOf('lote'));
});

test('verificaciones se cuentan sin transferir hashes y los usuarios conservan el bloqueo o su fecha verificada',async()=>{
 const snapshot=fixture(),target=targetClient();const result=await migrate({source:sourceClient(snapshot),target,apply:true});
 assert.deepEqual(target.state.emailVerification,[]);assert.equal(result.origen.emailVerification,1);assert.equal(result.destino.emailVerification,0);assert.equal(result.verificacionesCorreoDescartadas,1);
 assert.equal(target.state.usuario[0].emailVerificationRequired,true);assert.equal(target.state.usuario[0].emailVerifiedAt,null);assert.equal(target.state.usuario[1].emailVerificationRequired,false);assert.equal(target.state.usuario[1].emailVerifiedAt.toISOString(),snapshot.usuario[1].emailVerifiedAt.toISOString());
 assert.deepEqual(snapshot.emailVerification[0].tokenHash,privateVerificationHash);assert.ok(!JSON.stringify(result).includes(privateVerificationHash));assert.ok(!JSON.stringify(result).includes(privateEmail));
 const broken=fixture();broken.emailVerification[0].usuarioId='usuario-inexistente';await assert.rejects(migrate({source:sourceClient(broken),target:targetClient(),apply:true}),error=>error.code==='SOURCE_RELATIONS');
});

test('el importador descarta la continuación de registro y conserva el marcador técnico del destino',async()=>{
 const snapshot=fixture(),marker={id:'catalogo',token:'a'.repeat(32)},target=targetClient({initial:{revisionCatalogo:[marker]}});
 const result=await migrate({source:sourceClient(snapshot),target,apply:true});
 assert.equal(result.origen.registroPendiente,1);
 assert.equal(result.destino.registroPendiente,0);
 assert.deepEqual(target.state.registroPendiente,[]);
 assert.deepEqual(target.state.revisionCatalogo,[marker]);
 assert.equal(Object.hasOwn(result.origen,'revisionCatalogo'),false);
 assert.equal(Object.hasOwn(result.destino,'revisionCatalogo'),false);
 const printed=JSON.stringify(result);
 for(const value of ['e'.repeat(64),'f'.repeat(32),marker.token,privateEmail])assert.equal(printed.includes(value),false);
 const invalid=fixture();invalid.registroPendiente[0].usuarioId='usuario-ausente';
 await assert.rejects(migrate({source:sourceClient(invalid),target:targetClient()}),error=>error.code==='SOURCE_RELATIONS');
});

test('se trasladan sesiones antes de sus entregas y se rechazan referencias incompletas',async()=>{
 const snapshot=fixture();snapshot.entrega[0].sesionSeguimientoId='sesion-movil-original';
 const target=targetClient();await migrate({source:sourceClient(snapshot),target,apply:true});
 assert.deepEqual(target.state.sesionMovil,snapshot.sesionMovil);
 assert(target.writes.indexOf('sesionMovil')<target.writes.indexOf('entrega'));
 for(const alter of [s=>{s.sesionMovil[0].usuarioId='usuario-inexistente';},s=>{s.entrega[0].sesionSeguimientoId='sesion-inexistente';}]){
  const broken=fixture();alter(broken);
  await assert.rejects(migrate({source:sourceClient(broken),target:targetClient(),apply:true}),error=>error.code==='SOURCE_RELATIONS');
 }
});
test('se sustituye sólo la semilla fiscal estándar en la misma transacción preservando historial del origen',async()=>{
 const snapshot=fixture(),defaultRow=technicalDefaults().configuracionFiscal[0],source=sourceClient(snapshot),target=targetClient({initial:{configuracionFiscal:[defaultRow]}});
 snapshot.configuracionFiscal.push({...defaultRow,id:'tarifa-programada',tarifaGeneral:14,inicioVigencia:new Date('2027-01-01T05:00:00Z'),referenciaNormativa:'Norma sintética adicional para verificar traslado',actorId:'cliente-original'});
 const result=await migrate({source,target,apply:true});assert.equal(result.destino.configuracionFiscal,2);assert.deepEqual(target.state.configuracionFiscal,snapshot.configuracionFiscal);
 const printed=JSON.stringify(result);assert.ok(!printed.includes('material-cifrado'));assert.ok(!printed.includes('0102030400'));
});
test('el destino recién migrado admite sus tres defaults técnicos y conserva toda la historia y snapshots de entrega del origen',async()=>{
 const snapshot=fixture(),before=JSON.stringify(snapshot),target=targetClient({initial:technicalDefaults()});
 const result=await migrate({source:sourceClient(snapshot),target,apply:true});
 assert.equal(result.destino.zonaEntrega,1);assert.equal(result.destino.zonaEntregaTarifa,2);assert.equal(result.destino.entrega,1);
 for(const model of ['zonaEntrega','zonaEntregaTarifa','entrega','pedido'])assert.deepEqual(target.state[model],snapshot[model]);
 assert.equal(target.state.zonaEntregaTarifa[1].actorId,'cliente-original');assert.equal(target.state.zonaEntregaTarifa[1].createdAt.toISOString(),'2024-02-03T04:05:06.789Z');
 assert.equal(JSON.stringify(snapshot),before);
});
test('el nuevo default nacional se acepta intacto y se rechaza si tiene cambios comerciales',async()=>{
 const initial=technicalDefaults(),at=new Date('2026-11-03T10:00:00Z');
 initial.zonaEntrega.push({...initial.zonaEntrega[0],id:'ecuador-nacional',nombre:'Envíos a todo Ecuador',provincia:'Ecuador',canton:'Todo el país',alcance:'nacional',tarifaCentavos:0,createdAt:at,updatedAt:at});
 initial.zonaEntregaTarifa.push({...initial.zonaEntregaTarifa[0],id:'ecuador-nacional-inicial',zonaEntregaId:'ecuador-nacional',alcance:'nacional',tarifaCentavos:0,createdAt:at});
 const target=targetClient({initial});await migrate({source:sourceClient(fixture()),target,apply:true});assert.equal(target.state.zonaEntrega.length,1);
 initial.zonaEntrega[1]={...initial.zonaEntrega[1],tarifaCentavos:100};
 await assert.rejects(migrate({source:sourceClient(fixture()),target:targetClient({initial}),apply:true}),error=>error.code==='TARGET_NOT_EMPTY');
});
test('zonas o tarifas técnicas editadas, incompletas o adicionales bloquean el destino sin alterar sus datos',async()=>{
 const edits=[
  s=>{s.zonaEntrega[0].nombre='Cobertura propia';},s=>{s.zonaEntrega[0].provincia='Otra provincia';},s=>{s.zonaEntrega[0].canton='Otro cantón';},
  s=>{s.zonaEntrega[0].tarifaCentavos=0;},s=>{s.zonaEntrega[0].activa=false;},s=>{s.zonaEntrega[0].version=2;},
  s=>{s.zonaEntrega[0].fundamentoIva='Fundamento propio';},s=>{s.zonaEntrega[0].ivaCategoria='cero';},s=>{s.zonaEntrega[0].updatedAt=new Date('2027-01-01T00:00:00Z');},
  s=>{s.zonaEntrega.push({...s.zonaEntrega[0],id:'zona-propia'});},s=>{s.zonaEntregaTarifa[0].id='historia-propia';},
  s=>{s.zonaEntregaTarifa[0].actorId='actor-propio';},s=>{s.zonaEntregaTarifa[0].tarifaCentavos=100;},s=>{s.zonaEntregaTarifa[0].version=2;},
  s=>{s.zonaEntregaTarifa[0].zonaEntregaId='zona-propia';},s=>{s.zonaEntregaTarifa[0].ivaCategoria='cero';},s=>{s.zonaEntregaTarifa[0].fundamentoIva='Fundamento propio';},
  s=>{s.zonaEntregaTarifa[0].createdAt=new Date('2027-01-01T00:00:00Z');},s=>{s.zonaEntregaTarifa.push({...s.zonaEntregaTarifa[0],id:'historia-propia',version:2});},
  s=>{s.zonaEntrega=[];},s=>{s.zonaEntregaTarifa=[];}
 ];
 for(const edit of edits){
  const initial=technicalDefaults();edit(initial);const target=targetClient({initial});
  await assert.rejects(migrate({source:sourceClient(fixture()),target,apply:true}),error=>error.code==='TARGET_NOT_EMPTY');
  assert.deepEqual(target.state.zonaEntrega,initial.zonaEntrega);assert.deepEqual(target.state.zonaEntregaTarifa,initial.zonaEntregaTarifa);assert.deepEqual(target.writes,[]);
 }
});
test('se conservan defaults técnicos sin datos correspondientes en origen y el resumen muestra sus cantidades reales',async()=>{
 const initial=technicalDefaults(),snapshot=fixture();snapshot.configuracionFiscal=[];snapshot.zonaEntrega=[];snapshot.zonaEntregaTarifa=[];snapshot.pedido[0].zonaEntregaId=null;
 const target=targetClient({initial}),result=await migrate({source:sourceClient(snapshot),target,apply:true});
 for(const model of ['configuracionFiscal','zonaEntrega','zonaEntregaTarifa']){assert.deepEqual(target.state[model],initial[model]);assert.equal(result.destino[model],1);}
});
test('un fallo posterior revierte el reemplazo de todos los defaults técnicos y conserva el snapshot local',async()=>{
 const initial=technicalDefaults(),snapshot=fixture(),before=JSON.stringify(snapshot),target=targetClient({initial,failOn:'entrega'});
 await assert.rejects(migrate({source:sourceClient(snapshot),target,apply:true}),error=>error.code==='DATABASE_TRANSFER');
 for(const model of MODELS)assert.deepEqual(target.state[model],initial[model] || []);
 assert.equal(JSON.stringify(snapshot),before);
});
test('las referencias de zona, historial y reparto se verifican antes de consultar el destino; repartidor nulo es válido',async()=>{
 const edits=[s=>{s.pedido[0].zonaEntregaId='ausente';},s=>{s.zonaEntregaTarifa[0].zonaEntregaId='ausente';},s=>{s.zonaEntregaTarifa[1].actorId='ausente';},s=>{s.entrega[0].pedidoId='ausente';},s=>{s.entrega[0].repartidorId='ausente';}];
 for(const edit of edits){const snapshot=fixture(),target=targetClient();edit(snapshot);await assert.rejects(migrate({source:sourceClient(snapshot),target,apply:true}),error=>error.code==='SOURCE_RELATIONS');assert.equal(target.transactions,0);}
 const snapshot=fixture(),target=targetClient();snapshot.entrega[0].repartidorId=null;await migrate({source:sourceClient(snapshot),target,apply:true});assert.deepEqual(target.state.entrega,snapshot.entrega);
});
test('se rechaza una edición concurrente del default de reparto antes de reemplazarlo',async()=>{
 const target=targetClient({initial:technicalDefaults(),beforeTransaction:(number,state)=>{if(number===2){state.zonaEntrega[0]={...state.zonaEntrega[0],version:2,tarifaCentavos:100};}}});
 await assert.rejects(migrate({source:sourceClient(fixture()),target,apply:true}),error=>error.code==='TARGET_NOT_EMPTY');
 assert.deepEqual(target.writes,[]);assert.equal(target.state.zonaEntrega[0].tarifaCentavos,100);
});
test('una semilla fiscal modificada o una segunda fila en destino bloquean importación sin sobrescribir',async()=>{
 for(const rows of [[{...technicalDefaults().configuracionFiscal[0],tarifaGeneral:14}],[{...technicalDefaults().configuracionFiscal[0],actorId:'usuario-del-destino'}],[{...technicalDefaults().configuracionFiscal[0],updatedAt:new Date('2027-01-01T00:00:00Z')}],[technicalDefaults().configuracionFiscal[0],{...technicalDefaults().configuracionFiscal[0],id:'dato-negocio'}]]) {
  const target=targetClient({initial:{configuracionFiscal:rows}});await assert.rejects(migrate({source:sourceClient(fixture()),target,apply:true}),error=>error.code==='TARGET_NOT_EMPTY');assert.deepEqual(target.state.configuracionFiscal,rows);assert.deepEqual(target.writes,[]);
 }
});
test('fallo tardío conserva la semilla fiscal permitida y no deja negocio importado parcialmente',async()=>{
 const initial=technicalDefaults().configuracionFiscal[0],target=targetClient({initial:{configuracionFiscal:[initial]},failOn:'facturaPedido'});
 await assert.rejects(migrate({source:sourceClient(fixture()),target,apply:true}),error=>error.code==='DATABASE_TRANSFER');
 assert.deepEqual(target.state.configuracionFiscal,[initial]);for(const model of MODELS.filter(model=>model!=='configuracionFiscal'))assert.deepEqual(target.state[model],[]);
});
test('proveedor, lotes, asignaciones, movimientos y numeración fiscal incompletos impiden transferir',async()=>{
 const changes=[s=>{s.lote[0].proveedorId='ausente';},s=>{s.pedidoDetalleLote[0].detalleId='ausente';},s=>{s.movimientoInventario[0].actorId='ausente';},s=>{s.facturaPedido[0].pedidoId='ausente';},s=>{s.secuenciaFactura[0].ultimo=6;},s=>{s.configuracionFiscal[0].actorId='ausente';}];
 for(const change of changes){const source=fixture(),target=targetClient();change(source);await assert.rejects(migrate({source:sourceClient(source),target,apply:true}),error=>error.code==='SOURCE_RELATIONS');assert.equal(target.transactions,0);}
});
test('la simulación consulta un snapshot único y muestra solo cantidades sin escribir ni subir imágenes',async()=>{
  const snapshot=fixture(true),source=sourceClient(snapshot),target=targetClient();let inspected=0;let cloudCalls=0;
  const result=await migrate({source,target,inspectImages:async()=>{inspected++;throw new Error();},storage:{uploadCloudImage:async()=>{cloudCalls++;}}});
  assert.equal(result.modo,'simulacion');assert.equal(result.imagenes,1);assert.equal(source.transactions,1);assert.deepEqual(source.reads,MODELS);
  assert.equal(target.transactions,1);assert.deepEqual(target.writes,[]);assert.deepEqual(result.destino,emptyCounts());assert.equal(inspected,0);assert.equal(cloudCalls,0);
  const printed=JSON.stringify(result);for(const privateValue of [privateHash,privateEmail,'cliente-original','Domicilio privado','huella-privada'])assert.ok(!printed.includes(privateValue));
});
test('la transferencia conserva datos de negocio y usuarios e invalida enlaces transitorios de correo',async()=>{
  const snapshot=fixture(),source=sourceClient(snapshot),target=targetClient();
  const result=await migrate({source,target,apply:true});
  const ephemeral=['emailVerification','passwordReset','sesionWeb','adminMfa','adminMfaRecuperacion','registroPendiente','revisionCatalogo'];
  assert.equal(result.modo,'aplicar');assert.deepEqual(target.writes,MODELS.filter(model=>!ephemeral.includes(model)&&snapshot[model].length));assert.equal(target.transactions,2);
  for(const model of MODELS)assert.deepEqual(target.state[model],ephemeral.includes(model)?[]:snapshot[model]);
  assert.equal(target.state.usuario[0].passwordHash,privateHash);assert.equal(target.state.usuario[0].tokenVersion,7);
  assert.strictEqual(target.state.producto[0].precio,snapshot.producto[0].precio);assert.equal(target.state.producto[0].precio.toString(),'12.34567');
  assert.strictEqual(target.state.pedido[0].createdAt,snapshot.pedido[0].createdAt);assert.equal(target.state.pedido[0].updatedAt.toISOString(),'2024-02-03T04:05:06.789Z');
  assert.equal(target.state.promocion[0].updatedAt.toISOString(),'1970-01-01T00:00:00.000Z');
  assert.ok(target.options.every(options=>options.isolationLevel==='Serializable'));
  assert.equal(target.state.configuracionEmisor[0].certificadoCifrado,snapshot.configuracionEmisor[0].certificadoCifrado);
  assert.equal(target.state.facturaPedido[0].snapshot,snapshot.facturaPedido[0].snapshot);
});
test('una sola fila existente en cualquier entidad, incluida Semilla, bloquea la importación sin borrados',async()=>{
  for(const model of MODELS.filter(model=>model!=='revisionCatalogo')){
    const existing={id:'registro-existente'};const target=targetClient({initial:{[model]:[existing]}});let uploads=0;
    await assert.rejects(migrate({source:sourceClient(fixture(true)),target,apply:true,storage:{isCloudStorage:()=>true,uploadCloudImage:async()=>{uploads++;}}}),error=>error instanceof MigrationError && error.code==='TARGET_NOT_EMPTY');
    assert.equal(target.state[model][0],existing);assert.deepEqual(target.writes,[]);assert.equal(uploads,0);
  }
});
test('un fallo tardío revierte todas las entidades en lugar de conservar una copia parcial',async()=>{
  for(const model of ['pedidoDetalle','semilla']){
    const target=targetClient({failOn:model});
    await assert.rejects(migrate({source:sourceClient(fixture()),target,apply:true}),error=>error.code==='DATABASE_TRANSFER' && !safeError(error).includes(privateHash) && !safeError(error).includes(privateEmail));
    for(const key of MODELS)assert.deepEqual(target.state[key],[]);
  }
});
test('se rechazan referencias incompletas y rutas de imágenes fuera del directorio canónico',async()=>{
  const broken=fixture();broken.pedido[0].userId='ausente';const target=targetClient();
  await assert.rejects(migrate({source:sourceClient(broken),target,apply:true}),error=>error.code==='SOURCE_RELATIONS');assert.equal(target.transactions,0);
  for(const bad of ['assets/uploads/../../backend/prisma/farmacia.db','assets/uploads/imagen.webp','https://example.ec/imagen.webp','assets/uploads/12345678-1234-1123-8123-123456789abc.webp']){
    const snapshot=fixture();snapshot.producto[0].imagen=bad;assert.throws(()=>collectUploads(snapshot),error=>error.code==='SOURCE_IMAGES');
  }
});
test('se comprueba cada UUID antes de subir y se rechazan colisiones sin sobrescribir',async()=>{
  const snapshot=fixture(true);snapshot.promocion[0].imagen=anotherReference;
  const calls=[];const target=targetClient();
  const storage={isCloudStorage:()=>true,cloudImageExists:async ref=>{calls.push(['exists',ref]);return ref===anotherReference;},uploadCloudImage:async ref=>{calls.push(['upload',ref]);}};
  await assert.rejects(migrate({source:sourceClient(snapshot),target,apply:true,storage,inspectImages:async refs=>refs.map(reference=>({reference,buffer:Buffer.from('WebP verificado')}))}),error=>error.code==='IMAGE_COLLISION');
  assert.deepEqual(calls,[['exists',reference],['exists',anotherReference]]);assert.deepEqual(target.writes,[]);
});
test('imágenes deduplicadas conservan referencia y bytes antes de insertar la base',async()=>{
  const bytes=Buffer.from('bytes-originales');const target=targetClient();const calls=[];
  const storage={isCloudStorage:()=>true,cloudImageExists:async ref=>{calls.push('exists');return false;},uploadCloudImage:async(ref,buffer)=>{assert.equal(ref,reference);assert.strictEqual(buffer,bytes);assert.deepEqual(target.writes,[]);calls.push('upload');}};
  await migrate({source:sourceClient(fixture(true)),target,apply:true,storage,inspectImages:async refs=>{assert.deepEqual(refs,[reference]);return [{reference,buffer:bytes}];}});
  assert.deepEqual(calls,['exists','upload']);assert.equal(target.state.producto[0].imagen,reference);assert.equal(target.state.promocion[0].imagen,reference);
});
test('un fallo de almacenamiento deja PostgreSQL vacío y oculta detalles privados del proveedor',async()=>{
  const snapshot=fixture(true);snapshot.promocion[0].imagen=anotherReference;const target=targetClient();let uploaded=0;
  const storage={isCloudStorage:()=>true,cloudImageExists:async()=>false,uploadCloudImage:async()=>{if(++uploaded===2)throw new Error('Token secreto '+privateEmail);}};
  await assert.rejects(migrate({source:sourceClient(snapshot),target,apply:true,storage,inspectImages:async refs=>refs.map(reference=>({reference,buffer:Buffer.alloc(1)}))}),error=>error.code==='IMAGE_TRANSFER' && !safeError(error).includes(privateEmail));
  assert.equal(uploaded,2);assert.deepEqual(target.writes,[]);for(const model of MODELS)assert.deepEqual(target.state[model],[]);
});
test('se vuelve a comprobar el destino dentro de la transacción para proteger un seed concurrente',async()=>{
  const target=targetClient({beforeTransaction:(number,state)=>{if(number===2)state.semilla.push({id:'seed-concurrente'});}});
  await assert.rejects(migrate({source:sourceClient(fixture()),target,apply:true}),error=>error.code==='TARGET_NOT_EMPTY');
  assert.deepEqual(target.writes,[]);assert.deepEqual(target.state.semilla,[{id:'seed-concurrente'}]);
});
test('se validan los bytes WebP locales sin modificar archivos y se rechazan metadatos privados',async t=>{
  const frontendRoot=await fs.mkdtemp(path.join(os.tmpdir(),'farmacia-migration-images-'));t.after(()=>fs.rm(frontendRoot,{recursive:true,force:true}));
  const directory=path.join(frontendRoot,'assets/uploads');await fs.mkdir(directory,{recursive:true});const file=path.join(directory,path.basename(reference));
  const bytes=await sharp({create:{width:4,height:3,channels:3,background:'#eedfcc'}}).webp().toBuffer();await fs.writeFile(file,bytes);
  const images=await inspectUploadFiles([reference],{frontendRoot});assert.equal(images[0].reference,reference);assert.deepEqual(images[0].buffer,bytes);assert.deepEqual(await fs.readFile(file),bytes);
  await fs.writeFile(file,await sharp(bytes).withExif({IFD0:{Copyright:privateEmail}}).webp().toBuffer());
  await assert.rejects(inspectUploadFiles([reference],{frontendRoot}),error=>error.code==='SOURCE_IMAGES' && !error.message.includes(privateEmail));
  await fs.writeFile(file,Buffer.from('RIFFxxxxWEBPincorrecto'));await assert.rejects(inspectUploadFiles([reference],{frontendRoot}),error=>error.code==='SOURCE_IMAGES');
});
test('el CLI exige conexiones por entorno y una base SQLite existente; nunca acepta secretos como argumentos',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'farmacia-migration-cli-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const file=path.join(root,'source.db');const url='file:'+file.replaceAll('\\','/');const env={SOURCE_DATABASE_URL:url,TARGET_DATABASE_URL:'postgresql://usuario:secreto@localhost:5432/farmacia'};
  await assert.rejects(configFromEnvironment(env,root),error=>error.code==='SOURCE_FILE');
  await fs.writeFile(file,Buffer.from('SQLite format 3\0'));await assert.rejects(configFromEnvironment({...env,TARGET_DATABASE_URL:'file:./destino.db'},root),error=>error.code==='TARGET_CONFIG');
  assert.throws(()=>parseArgs(['--target',env.TARGET_DATABASE_URL]),error=>error.code==='ARGUMENTS');assert.deepEqual(parseArgs([]),{apply:false,help:false});
  const source=sourceClient(fixture()),target=targetClient();let disconnected=0;source.$disconnect=async()=>{disconnected++;};target.$disconnect=async()=>{disconnected++;};const logs=[];
  const result=await runCli({root,env,log:message=>logs.push(message),createClients:async config=>{assert.equal(config.sourceUrl,url);assert.equal(config.targetUrl,env.TARGET_DATABASE_URL);return {source,target};},argv:[]});
  assert.equal(result.modo,'simulacion');assert.equal(disconnected,2);assert.equal(logs.length,1);for(const privateValue of ['secreto',privateHash,privateEmail,file])assert.ok(!logs.join('').includes(privateValue));
  assert.ok(!safeError(new Error(env.TARGET_DATABASE_URL+' '+privateHash)).includes('secreto'));
});

test('importación en bases temporales conserva versiones antiguas y los triggers del catálogo',async t=>{
 const fixture=require('./email-api-fixture.cjs').createFixture();
 const {PrismaClient}=require('@prisma/client');
 const {execFileSync}=require('node:child_process');
 const root=path.resolve(__dirname,'../..'),directory=path.join(fixture.directory,'import-target');
 let target;
 t.after(async()=>{if(target)await target.$disconnect();await fixture.close();});
 await fs.mkdir(directory);
 const schema=path.join(directory,'schema.prisma');
 await fs.copyFile(path.join(root,'backend/prisma/schema.prisma'),schema);
 await fs.cp(path.join(root,'backend/prisma/migrations'),path.join(directory,'migrations'),{recursive:true});
 const url='file:'+path.join(directory,'target.db').replaceAll('\\','/');
 execFileSync(process.execPath,[path.join(root,'node_modules/prisma/build/index.js'),'migrate','deploy','--schema',schema],{cwd:directory,env:{...process.env,DATABASE_URL:url},stdio:'pipe',windowsHide:true});
 target=new PrismaClient({datasources:{db:{url}}});
 const product=await fixture.db.producto.findFirst({where:{activo:true}});
 const original=await fixture.db.promocion.create({data:{titulo:'Promoción histórica',descripcion:'Registro anterior a la versión API',etiqueta:'Prueba',productoId:product.id,activa:false,updatedAt:new Date('1970-01-01T00:00:00.000Z')}});
 const user=await fixture.db.usuario.findFirst();
 await fixture.db.registroPendiente.create({data:{usuarioId:user.id,email:user.email,secretHash:'e'.repeat(64),tokenVersion:user.tokenVersion,expiresAt:new Date(Date.now()+3600000)}});
 await fixture.db.revisionCatalogo.update({where:{id:'catalogo'},data:{token:'f'.repeat(32)}});
 const history=await fixture.db.cambioTabla.count();
 const result=await migrate({source:fixture.db,target,apply:true,targetProvider:'sqlite'});
 assert.equal(await target.cambioTabla.count(),history);
 assert.equal(result.origen.registroPendiente,1);
 assert.equal(await target.registroPendiente.count(),0);
 assert.equal(await fixture.db.registroPendiente.count(),1);
 assert.equal((await target.promocion.findUnique({where:{id:original.id}})).updatedAt.toISOString(),'1970-01-01T00:00:00.000Z');
 assert.equal(await target.revisionCatalogo.count(),1);
 const importedMarker=await target.revisionCatalogo.findUnique({where:{id:'catalogo'}});
 assert.notEqual(importedMarker.token,'f'.repeat(32));
 await target.producto.update({where:{id:product.id},data:{nombre:'Producto importado actualizado'}});
 assert.ok(await target.cambioTabla.count()>history);
 assert.notEqual((await target.revisionCatalogo.findUnique({where:{id:'catalogo'}})).token,importedMarker.token);
 assert.equal(Object.hasOwn(result.destino,'revisionCatalogo'),false);
});
