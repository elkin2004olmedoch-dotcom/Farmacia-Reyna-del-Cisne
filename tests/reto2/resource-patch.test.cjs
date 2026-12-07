'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fixture=require('./email-api-fixture.cjs').createFixture();
const {db}=fixture,api=fixture.api(false);
const supplierInput={nombre:'Proveedor sintético',ruc:'0102030400001',email:'proveedor-patch@example.ec',telefono:'0979275988',direccion:'Calle de prueba 123 frente al parque',activo:true};
let admin,user,product;
const authorize=(request,session=admin)=>request.set('Authorization','Bearer '+session.token);
const supplier=()=>db.proveedor.upsert({where:{ruc:supplierInput.ruc},create:{...supplierInput,telefono:'+593979275988'},update:{activo:true}});
async function promotion(values={}){
 return (await authorize(api.post('/api/promociones')).send({titulo:'Campaña sintética',descripcion:'Campaña para pruebas aisladas',etiqueta:'Prueba',productoId:product.id,activa:false,vistaPrevia:false,orden:1,inicio:'2030-01-01T00:00:00.000Z',fin:'2030-02-01T00:00:00.000Z',...values}).expect(201)).body.data;
}
before(async()=>{
 admin=(await api.post('/api/auth/login').send({email:'email-admin@example.ec',password:'SyntheticEmailAdmin2026!'}).expect(200)).body.data;
 user=(await api.post('/api/auth/register').send({nombre:'Cliente Sintético',email:'cliente-patch@example.ec',telefono:'0979275988',cedula:'0102030400',password:'ClientePatch2026!'}).expect(201)).body.data;
 product=(await authorize(api.post('/api/productos')).send({nombre:'Producto para campañas',precio:11.40,stock:3,categoria:'cuidado',descripcion:'Producto de prueba aislada',imagen:'assets/images/producto-vitaminas.jpg',alt:'Envase de prueba'}).expect(201)).body.data;
});
after(()=>fixture.close());

test('una compra agrupa renglones por proveedor, revierte errores y recibe una sola vez cada lote',async()=>{
 const vendor=await supplier(),url='/api/admin/compras';
 const item=await db.producto.create({data:{nombre:'Recepción con renglones',precio:2,stock:0,categoria:'cuidado',descripcion:'Artículo sintético independiente',imagen:'assets/images/producto-vitaminas.jpg',alt:'Envase de prueba'}});
 const header={claveSolicitud:randomUUID(),proveedorId:vendor.id,fecha:'2026-01-10',comprobante:'REM-001'};
 const line={productoId:item.id,vencimiento:'2090-01-01',cantidad:3,costoUnitario:1.15};
 const detalles=[line,{...line,cantidad:2,costoUnitario:0.29}];
 const purchase={...header,detalles};
 const post=body=>authorize(api.post(url)).send(body);
 const stock=async()=>(await db.producto.findUniqueOrThrow({where:{id:item.id}})).stock;
 const initial=await stock();
 await authorize(api.post(url),user).send(purchase).expect(403);
 await post({...purchase,detalles:[line,{...line,productoId:'producto-ausente'}]}).expect(404);
 assert.equal(await stock(),initial);
 const first=(await post(purchase).expect(201)).body.data;
 assert.equal(first.totalCentavos,403);
 assert.equal((await authorize(api.get('/api/admin/lotes/precio-compra')).query({productoId:item.id,proveedorId:vendor.id}).expect(200)).body.data.costoUnitario,'0.29');
 assert.deepEqual(first.detalles.map(row=>row.costoTotalCentavos),[345,58]);
 assert.ok(first.detalles.every(row=>row.compraId===first.id && row.proveedorId===vendor.id));
 assert.equal((await post(purchase).expect(200)).body.data.id,first.id);
 await post({...purchase,detalles:[line]}).expect(409);
 await post({...purchase,claveSolicitud:randomUUID()}).expect(409);
 assert.equal(await stock(),initial+5);
 for(const lot of first.detalles){
  const result=(await authorize(api.get('/api/admin/kardex')).query({tipo:'referencia',codigo:lot.numero}).expect(200)).body.data;
  assert.deepEqual([result[0].entradas,result[0].saldo],[lot.cantidadRecibida,lot.cantidadRecibida]);
 }
 const ledger=(await authorize(api.get('/api/admin/kardex/'+item.id)).expect(200)).body.data;
 assert.equal(ledger.items.filter(row=>row.compraId===first.id).length,2);
 assert.equal(ledger.items[0].saldo,initial+5);
});

test('precio automático por producto y proveedor toma la última recepción y respeta un costo cero',async()=>{
 const vendor=await supplier(),pair={productoId:product.id,proveedorId:vendor.id};
 const endpoint='/api/admin/lotes/precio-compra';
 await api.get(endpoint).query(pair).expect(401);
 await authorize(api.get(endpoint),user).query(pair).expect(403);
 const price=async query=>(await authorize(api.get(endpoint)).query(query).expect(200)).body.data;
 const nasal={productoId:'catalogo-bizare-solucion-nasal-isotonica-125-ml-c5b6ed40'};
 assert.deepEqual(await price(nasal),{costoUnitario:3.95,origen:'estimado'});
 assert.deepEqual(await price({...nasal,proveedorId:vendor.id}),{costoUnitario:3.95,origen:'estimado'});
 assert.deepEqual(await price({productoId:'solar'}),{costoUnitario:6.4,origen:'estimado'});
 assert.equal((await price(pair)).costoUnitario,null);
 for(const [index,cost] of [3.25,0].entries()){
  await authorize(api.post('/api/admin/lotes')).send({...pair,numero:'precio-'+index,cantidad:1,vencimiento:'2090-01-01',costoUnitario:cost}).expect(201);
  assert.deepEqual(await price(pair),{costoUnitario:String(cost),origen:'ultima-compra'});
 }
 assert.equal((await price({...pair,proveedorId:randomUUID()})).costoUnitario,null);
 assert.equal((await price({...pair,productoId:randomUUID()})).costoUnitario,null);
});

test('asignar proveedor a una compra ya recibida conserva el saldo y es idempotente',async()=>{
 const vendor=await supplier();
 const item=(await authorize(api.post('/api/productos')).send({nombre:'Artículo de recepción',precio:5,stock:0,categoria:'cuidado',descripcion:'Producto de inventario para prueba',imagen:'assets/images/producto-vitaminas.jpg',alt:'Envase de prueba'}).expect(201)).body.data;
 const lot=(await authorize(api.post('/api/admin/lotes')).send({productoId:item.id,cantidad:3,vencimiento:'2090-01-01',costoUnitario:3.95}).expect(201)).body.data;
 await authorize(api.post('/api/admin/inventario/ajustes')).send({productoId:item.id,loteId:lot.id,tipo:'salida',cantidad:1,motivo:'Salida para control del saldo'}).expect(201);
 const path='/api/admin/lotes/'+lot.id+'/proveedor',body={proveedorId:vendor.id};
 await authorize(api.put(path),user).send(body).expect(403);
 await authorize(api.put(path)).send({...body,stock:3}).expect(422);
 await authorize(api.put(path)).send({proveedorId:randomUUID()}).expect(422);
 for(let i=0;i<2;i++)await authorize(api.put(path)).send(body).expect(204);
 await authorize(api.put(path)).send({proveedorId:randomUUID()}).expect(409);
 assert.deepEqual(await db.producto.findUnique({where:{id:item.id},select:{stock:true,proveedorId:true}}),{stock:2,...body});
 assert.equal(await db.lote.count({where:{productoId:item.id}}),1);
 assert.equal(await db.movimientoInventario.count({where:{productoId:item.id}}),2);
 const rows=(await authorize(api.get('/api/admin/kardex')).query({tipo:'referencia',codigo:lot.numero}).expect(200)).body.data;
 assert.deepEqual(rows,[{id:item.id,nombre:item.nombre,entradas:3,salidas:1,saldo:2}]);
 assert.equal((await authorize(api.get('/api/admin/lotes/precio-compra')).query({productoId:item.id,...body}).expect(200)).body.data.origen,'ultima-compra');
});

test('el producto conserva su proveedor habitual en administración y lo omite en el catálogo público',async()=>{
 const saved=await supplier();
 const values={nombre:'Artículo abastecido',precio:2,stock:3,categoria:'cuidado',descripcion:'Artículo para control de abastecimiento',imagen:'assets/images/producto-vitaminas.jpg',alt:'Envase de prueba'};
 await authorize(api.post('/api/productos')).send({...values,proveedorId:randomUUID()}).expect(422);
 const created=(await authorize(api.post('/api/productos')).send({...values,proveedorId:saved.id}).expect(201)).body.data;
 const read=async()=>(await authorize(api.get('/api/admin/tablas/productos/'+created.id)).expect(200)).body.data.item;
 assert.equal((await read()).proveedorNombre,saved.nombre);
 assert.equal(Object.hasOwn((await api.get('/api/productos/'+created.id).expect(200)).body.data,'proveedorId'),false);
 await db.proveedor.update({where:{id:saved.id},data:{activo:false}});
 await authorize(api.post('/api/productos')).send({...values,proveedorId:saved.id}).expect(422);
 const url='/api/productos/'+created.id;
 await authorize(api.put(url)).send({...values,proveedorId:saved.id,esperadoUpdatedAt:created.updatedAt}).expect(200);
 const current=await read();assert.equal(current.proveedorId,saved.id);
 await authorize(api.patch(url)).send({proveedorId:null,esperadoUpdatedAt:current.updatedAt}).expect(200);
 assert.equal((await read()).proveedorId,null);
});

test('la ficha privada del proveedor exige administrador y devuelve 404 para un id ausente',async()=>{
 const saved=await supplier(),url='/api/admin/proveedores/'+saved.id;
 await api.get(url).expect(401);
 await authorize(api.get(url),user).expect(403);
 const response=await authorize(api.get(url)).expect(200);
 assert.equal(response.body.data.ruc,supplierInput.ruc);
 await authorize(api.get('/api/admin/proveedores/'+randomUUID())).expect(404);
});

test('PATCH proveedor conserva campos omitidos, normaliza entradas y detecta la versión anterior',async()=>{
 const saved=await supplier(),url='/api/admin/proveedores/'+saved.id;
 const response=await authorize(api.patch(url)).send({nombre:'  Proveedor actualizado  ',esperadoUpdatedAt:saved.updatedAt.toISOString()}).expect(200);
 assert.equal(response.body.data.nombre,'Proveedor actualizado');
 assert.equal(response.body.data.ruc,saved.ruc);
 assert.equal(response.body.data.email,saved.email);
 assert.notEqual(response.body.data.updatedAt,saved.updatedAt.toISOString());
 await authorize(api.patch(url)).send({nombre:'Edición obsoleta',esperadoUpdatedAt:saved.updatedAt.toISOString()}).expect(409);
 assert.equal((await db.proveedor.findUnique({where:{id:saved.id}})).nombre,'Proveedor actualizado');
});

test('PATCH proveedor rechaza escritura anónima, rol de cliente, campos ajenos y cuerpos incompletos',async()=>{
 const saved=await supplier(),url='/api/admin/proveedores/'+saved.id,version=saved.updatedAt.toISOString();
 await api.patch(url).send({activo:false,esperadoUpdatedAt:version}).expect(401);
 await authorize(api.patch(url),user).send({activo:false,esperadoUpdatedAt:version}).expect(403);
 for(const body of [{activo:false},{esperadoUpdatedAt:version},{nombre:null,esperadoUpdatedAt:version},{activo:'false',esperadoUpdatedAt:version},{ruc:'123',esperadoUpdatedAt:version},{role:'admin',esperadoUpdatedAt:version},{nombre:'Nuevo proveedor',esperadoUpdatedAt:'2030-01-01'}])await authorize(api.patch(url)).send(body).expect(422);
 assert.equal((await db.proveedor.findUnique({where:{id:saved.id}})).activo,true);
});

test('baja lógica de proveedor exige versión y conserva lotes asociados',async()=>{
 const saved=await supplier(),url='/api/admin/proveedores/'+saved.id;
 const lot=await db.lote.create({data:{productoId:product.id,numero:randomUUID(),vencimiento:'2035-01-01',stock:0,costoUnitario:1,proveedorId:saved.id}});
 await authorize(api.delete(url)).send({}).expect(422);
 await authorize(api.delete(url)).send({esperadoUpdatedAt:'2000-01-01T00:00:00.000Z'}).expect(409);
 await authorize(api.delete(url)).send({esperadoUpdatedAt:saved.updatedAt.toISOString()}).expect(204);
 await authorize(api.delete(url)).send({esperadoUpdatedAt:saved.updatedAt.toISOString()}).expect(204);
 assert.equal((await db.proveedor.findUnique({where:{id:saved.id}})).activo,false);
 assert.equal((await db.lote.findUnique({where:{id:lot.id}})).proveedorId,saved.id);
});

test('PUT proveedor conserva el contrato existente y acepta control de versión opcional',async()=>{
 const saved=await supplier(),url='/api/admin/proveedores/'+saved.id;
 const updated=(await authorize(api.put(url)).send({...supplierInput,nombre:'Proveedor PUT',esperadoUpdatedAt:saved.updatedAt.toISOString()}).expect(200)).body.data;
 await authorize(api.put(url)).send({...supplierInput,nombre:'Sobrescritura obsoleta',esperadoUpdatedAt:saved.updatedAt.toISOString()}).expect(409);
 await authorize(api.put(url)).send({...supplierInput,nombre:'Cliente existente sin versión'}).expect(200);
 assert.notEqual(updated.updatedAt,saved.updatedAt.toISOString());
});

test('la ficha administrativa de promoción permite consultar borradores sin publicarlos',async()=>{
 const saved=await promotion(),url='/api/admin/promociones/'+saved.id;
 await api.get(url).expect(401);
 await authorize(api.get(url),user).expect(403);
 const response=await authorize(api.get(url)).expect(200);
 assert.equal(response.body.data.id,saved.id);
 assert.equal(response.body.data.activa,false);
 assert.ok(response.body.data.updatedAt);
 assert.equal((await api.get('/api/promociones').expect(200)).body.data.some(row=>row.id===saved.id),false);
 await authorize(api.get('/api/admin/promociones/'+randomUUID())).expect(404);
});

test('PATCH promoción conserva fechas omitidas y valida el intervalo contra el registro guardado',async()=>{
 const saved=await promotion(),url='/api/promociones/'+saved.id;
 const updated=(await authorize(api.patch(url)).send({titulo:'Campaña editada',esperadoUpdatedAt:saved.updatedAt}).expect(200)).body.data;
 assert.equal(updated.inicio,saved.inicio);
 assert.equal(updated.fin,saved.fin);
 assert.equal(updated.productoId,saved.productoId);
 await authorize(api.patch(url)).send({fin:'2029-12-01T00:00:00.000Z',esperadoUpdatedAt:updated.updatedAt}).expect(422);
 await authorize(api.patch(url)).send({titulo:'Versión anterior',esperadoUpdatedAt:saved.updatedAt}).expect(409);
 const cleared=(await authorize(api.patch(url)).send({inicio:null,fin:null,esperadoUpdatedAt:updated.updatedAt}).expect(200)).body.data;
 assert.equal(cleared.inicio,null);
 assert.equal(cleared.fin,null);
});

test('PATCH promoción verifica roles, versión, campos permitidos y restricciones del producto',async()=>{
 const saved=await promotion(),url='/api/promociones/'+saved.id;
 await api.patch(url).send({activa:true,esperadoUpdatedAt:saved.updatedAt}).expect(401);
 await authorize(api.patch(url),user).send({activa:true,esperadoUpdatedAt:saved.updatedAt}).expect(403);
 for(const body of [{activa:true},{esperadoUpdatedAt:saved.updatedAt},{createdAt:'2030-01-01',esperadoUpdatedAt:saved.updatedAt},{descuentoPorcentaje:86,esperadoUpdatedAt:saved.updatedAt}])await authorize(api.patch(url)).send(body).expect(422);
 const restricted=await db.producto.create({data:{nombre:'Producto restringido',precio:1,stock:0,categoria:'cuidado',descripcion:'Producto restringido sintético',imagen:'assets/images/producto-vitaminas.jpg',alt:'Envase sintético',controlado:true}});
 await authorize(api.patch(url)).send({productoId:restricted.id,esperadoUpdatedAt:saved.updatedAt}).expect(422);
 assert.equal((await db.promocion.findUnique({where:{id:saved.id}})).productoId,product.id);
});

test('PUT promoción admite versión opcional y conserva compatibilidad sin versión',async()=>{
 const saved=await promotion(),url='/api/promociones/'+saved.id;
 const values={titulo:saved.titulo,descripcion:saved.descripcion,etiqueta:saved.etiqueta,productoId:saved.productoId,activa:saved.activa,vistaPrevia:saved.vistaPrevia,orden:saved.orden,inicio:saved.inicio,fin:saved.fin};
 await authorize(api.put(url)).send({...values,titulo:'Edición con versión',esperadoUpdatedAt:saved.updatedAt}).expect(200);
 await authorize(api.put(url)).send({...values,titulo:'Edición obsoleta',esperadoUpdatedAt:saved.updatedAt}).expect(409);
 const {inicio,fin,...withoutDates}=values;
 const legacy=(await authorize(api.put(url)).send({...withoutDates,titulo:'Edición compatible'}).expect(200)).body.data;
 assert.equal(legacy.inicio,null);
 assert.equal(legacy.fin,null);
});

test('dos ediciones concurrentes sólo guardan una versión de proveedor y promoción',async()=>{
 const savedSupplier=await supplier(),savedPromotion=await promotion();
 const resources=[
  {url:'/api/admin/proveedores/'+savedSupplier.id,version:savedSupplier.updatedAt.toISOString(),changes:[{nombre:'Proveedor concurrente uno'},{nombre:'Proveedor concurrente dos'}]},
  {url:'/api/promociones/'+savedPromotion.id,version:savedPromotion.updatedAt,changes:[{titulo:'Campaña concurrente uno'},{titulo:'Campaña concurrente dos'}]},
 ];
 for(const resource of resources){
  const responses=await Promise.all(resource.changes.map(values=>authorize(api.patch(resource.url)).send({...values,esperadoUpdatedAt:resource.version})));
  assert.deepEqual(responses.map(response=>response.status).sort(),[200,409]);
  const winner=responses.find(response=>response.status===200).body.data;
  const persisted=resource===resources[0]?await db.proveedor.findUnique({where:{id:savedSupplier.id}}):await db.promocion.findUnique({where:{id:savedPromotion.id}});
  assert.equal(persisted.updatedAt.toISOString(),winner.updatedAt);
  assert.equal(persisted.nombre??persisted.titulo,winner.nombre??winner.titulo);
 }
});

test('PATCH con cookie exige origen y cabecera web y valida los identificadores antes de consultar',async()=>{
 const saved=await supplier(),url='/api/admin/proveedores/'+saved.id,body={nombre:'Cambio con sesión web',esperadoUpdatedAt:saved.updatedAt.toISOString()};
 const login=await api.post('/api/auth/login').set('Origin','http://localhost:3300').set('X-Farmacia-Web','1').send({email:'email-admin@example.ec',password:'SyntheticEmailAdmin2026!'}).expect(200);
 const cookies=login.headers['set-cookie'];
 await api.patch(url).set('Cookie',cookies).send(body).expect(403);
 await api.patch(url).set('Cookie',cookies).set('X-Farmacia-Web','1').send(body).expect(403);
 await api.patch(url).set('Cookie',cookies).set('X-Farmacia-Web','1').set('Origin','http://localhost:3300').send(body).expect(200);
 for(const path of ['/api/admin/proveedores/INVALID_ID','/api/promociones/INVALID_ID'])await authorize(api.patch(path)).send({nombre:'Cambio inválido',esperadoUpdatedAt:saved.updatedAt.toISOString()}).expect(422);
 await authorize(api.patch('/api/admin/proveedores/'+randomUUID())).send({nombre:'Proveedor ausente',esperadoUpdatedAt:saved.updatedAt.toISOString()}).expect(404);
});

test('favoritos usa IVA vigente y coincide con el desglose del catálogo',async()=>{
 await db.configuracionFiscal.create({data:{tarifaGeneral:14,inicioVigencia:new Date(Date.now()-1000),referenciaNormativa:'Tarifa sintética para comprobar favoritos'}});
 await authorize(api.put('/api/cuenta/favoritos/'+product.id),user).send({}).expect(200);
 const favorite=(await authorize(api.get('/api/cuenta/favoritos'),user).expect(200)).body.data.find(row=>row.productoId===product.id).producto;
 assert.equal(favorite.ivaPorcentaje,14);
 assert.equal(Number(favorite.baseImponible),10);
 assert.equal(Number(favorite.ivaMonto),1.40);
 const catalog=(await api.get('/api/productos/'+product.id).expect(200)).body.data;
 assert.equal(favorite.baseImponible,catalog.baseImponible);
 assert.equal(favorite.ivaMonto,catalog.ivaMonto);
});
