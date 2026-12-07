const db=require('./db.cjs');
const {randomUUID}=require('node:crypto');
const {Prisma}=require('./prisma-client.cjs');
const {AppError}=require('../middleware/errors.cjs');
const relation={producto:{select:{id:true,nombre:true}},proveedor:{select:{id:true,nombre:true}}};
const movementSelect={id:true,productoId:true,actorId:true,pedidoId:true,tipo:true,cantidad:true,motivo:true,createdAt:true,producto:{select:{id:true,nombre:true}},movimientoLote:{select:{loteId:true,lote:{select:{id:true,numero:true}}}},actor:{select:{nombre:true,email:true}}};
function movementDto({movimientoLote,...row}){return {...row,loteId:movimientoLote?.loteId??null,lote:movimientoLote?.lote??null};}
function movementData({loteId,...row}){return {...row,...(loteId?{movimientoLote:{create:{loteId}}}:{})};}
const serializable={isolationLevel:Prisma.TransactionIsolationLevel.Serializable,maxWait:10000,timeout:15000};
function ecuadorDay(now=new Date()){return new Date(now.getTime()-5*60*60*1000).toISOString().slice(0,10);}
function sellableStock(product,now=new Date()) {return Math.max(0,product.stock-(product.lotes || []).filter(lot=>lot.vencimiento<ecuadorDay(now)).reduce((sum,lot)=>sum+lot.stock,0));}
const trackedStock=product=>(product.lotes || []).reduce((sum,lot)=>sum+lot.stock,0);
function lastPurchasePrice(productoId,proveedorId){
 return db.lote.findFirst({where:{productoId,proveedorId},orderBy:[{createdAt:'desc'},{compraId:'desc'},{renglon:'desc'},{id:'desc'}],select:{costoUnitario:true}});
}
function lastManufacturerLot(productoId){
 return db.lote.findFirst({where:{productoId,loteFabricante:{not:null},vencimiento:{gte:ecuadorDay()}},
  orderBy:[{createdAt:'desc'},{id:'desc'}],select:{loteFabricante:true,vencimiento:true}});
}
async function lotLedger({codigo,tipo}){
 const filtro=tipo==='referencia'?Prisma.sql`"numero"=${codigo}`:Prisma.sql`"loteFabricante"=${codigo}`;
 // Sumar el saldo de cada recepción una sola vez, aunque tenga varias ventas o ajustes.
 const rows=await db.$queryRaw`WITH lotes AS (
   SELECT "id","productoId","stock" FROM "Lote" WHERE ${filtro}
 ), saldos AS (
   SELECT "productoId",SUM("stock") AS saldo FROM lotes GROUP BY "productoId"
 ), movimientos AS (
   SELECT l."productoId",
     SUM(CASE WHEN m."tipo" IN ('entrada','devolucion') THEN m."cantidad" ELSE 0 END) AS entradas,
     SUM(CASE WHEN m."tipo" IN ('salida','venta') THEN m."cantidad" ELSE 0 END) AS salidas
   FROM lotes l JOIN "MovimientoLote" ml ON ml."loteId"=l."id"
   JOIN "MovimientoInventario" m ON m."id"=ml."movimientoId" AND m."productoId"=l."productoId"
   GROUP BY l."productoId"
 ) SELECT p."nombre",p."id",s.saldo,COALESCE(m.entradas,0) AS entradas,COALESCE(m.salidas,0) AS salidas
 FROM saldos s JOIN "Producto" p ON p."id"=s."productoId" LEFT JOIN movimientos m ON m."productoId"=s."productoId"
 ORDER BY p."nombre",p."id"`;
 return rows.map(({id,nombre,entradas,salidas,saldo})=>({id,nombre,entradas:Number(entradas),salidas:Number(salidas),saldo:Number(saldo)}));
}
function purchaseDetails(lot,cantidadRecibida){
 const costoTotalCentavos=cantidadRecibida==null?null:lot.costoUnitario.mul(100).round().mul(cantidadRecibida).toNumber();
 return {...lot,cantidadRecibida,costoTotalCentavos};
}
async function listLots({page,pageSize,productoId}) {
 const where=productoId?{productoId}:{};
 const [items,total]=await db.$transaction([db.lote.findMany({where,include:{...relation,compra:{select:{fecha:true,comprobante:true}}},orderBy:[{vencimiento:'asc'},{id:'asc'}],skip:(page-1)*pageSize,take:pageSize}),db.lote.count({where})]);
 // El ingreso original conserva la cantidad comprada después de ventas y ajustes.
 const historic=items.filter(lot=>lot.cantidadRecibida==null);
 const receipts=historic.length?await db.$queryRaw`SELECT ml."loteId", MIN(m."cantidad") AS cantidad
   FROM "MovimientoLote" ml JOIN "MovimientoInventario" m ON m."id"=ml."movimientoId"
   JOIN "Lote" l ON l."id"=ml."loteId" AND l."productoId"=m."productoId"
   WHERE ml."loteId" IN (${Prisma.join(historic.map(lot=>lot.id))})
     AND m."tipo"='entrada' AND m."motivo"=('Ingreso de lote ' || l."numero")
   GROUP BY ml."loteId" HAVING COUNT(*)=1`:[];
 const quantities=new Map(receipts.map(row=>[row.loteId,Number(row.cantidad)]));
 return {items:items.map(lot=>purchaseDetails(lot,lot.cantidadRecibida??quantities.get(lot.id)??null)),total,page,pageSize};
}
async function listMovements({page,pageSize,productoId}) {
 const where=productoId?{productoId}:{};
 const [items,total]=await db.$transaction([db.movimientoInventario.findMany({where,select:movementSelect,orderBy:[{createdAt:'desc'},{id:'asc'}],skip:(page-1)*pageSize,take:pageSize}),db.movimientoInventario.count({where})]);
 return {items:items.map(movementDto),total,page,pageSize};
}
async function kardex({id,page,pageSize}){
 return db.$transaction(async tx=>{
  const producto=await tx.producto.findUnique({where:{id},select:{id:true,nombre:true,stock:true}});
  if(!producto)throw new AppError(404,'NOT_FOUND','No se encontró el producto.');
  // Cada pedido aparece una vez por producto, aunque sus unidades procedan de varios lotes.
  const detalle=Prisma.sql`COALESCE(l."loteFabricante", 'Sin registrar') || ' (' || m."cantidad" || ' u.)'`;
  const fabricantes=/^postgres(?:ql)?:/.test(process.env.DATABASE_URL || '')?Prisma.sql`STRING_AGG(${detalle}, ', ')`:Prisma.sql`GROUP_CONCAT(${detalle}, ', ')`;
  const agrupados=Prisma.sql`WITH movimientos AS (
    SELECT CASE WHEN m."pedidoId" IS NOT NULL AND m."tipo" IN ('venta','devolucion')
      THEN m."tipo" || ':' || m."pedidoId" ELSE 'movimiento:' || m."id" END AS clave,
      MIN(m."id") AS "id", MAX(m."createdAt") AS "createdAt", m."tipo",
      CASE WHEN m."pedidoId" IS NOT NULL AND m."tipo" IN ('venta','devolucion')
        THEN CASE WHEN m."tipo"='venta' THEN 'Venta del pedido' ELSE 'Devolución del pedido' END
        ELSE MIN(m."motivo") END AS "motivo",
      ${fabricantes} AS "loteFabricante",
      CASE WHEN COUNT(l."compraId")=COUNT(*) AND MIN(l."compraId")=MAX(l."compraId")
        THEN MIN(l."compraId") END AS "compraId",
      CASE WHEN COUNT(DISTINCT l."numero")>1 OR (COUNT(l."numero")>0 AND COUNT(l."numero")<COUNT(*))
        THEN 'Varios lotes' ELSE MIN(l."numero") END AS "loteNumero",
      SUM(CASE WHEN m."tipo" IN ('entrada','devolucion') THEN m."cantidad" ELSE 0 END) AS entradas,
      SUM(CASE WHEN m."tipo" IN ('salida','venta') THEN m."cantidad" ELSE 0 END) AS salidas
    FROM "MovimientoInventario" m LEFT JOIN "MovimientoLote" ml ON ml."movimientoId"=m."id"
    LEFT JOIN "Lote" l ON l."id"=ml."loteId" WHERE m."productoId"=${id}
    GROUP BY clave,m."tipo",m."pedidoId"
  )`;
  const [summary]=await tx.$queryRaw`${agrupados} SELECT COUNT(*) AS total,
    COALESCE(SUM(entradas-salidas),0) AS variacion FROM movimientos`;
  const saldoInicial=producto.stock-Number(summary.variacion);
  const rows=await tx.$queryRaw`${agrupados}
    SELECT *, SUM(entradas-salidas) OVER (ORDER BY "createdAt","id" ROWS UNBOUNDED PRECEDING) AS acumulado
    FROM movimientos ORDER BY "createdAt" DESC,"id" DESC LIMIT ${pageSize} OFFSET ${(page-1)*pageSize}`;
  const items=rows.map(({clave,acumulado,entradas,salidas,...row})=>({...row,createdAt:typeof row.createdAt==='bigint'?new Date(Number(row.createdAt)):row.createdAt,entradas:Number(entradas),salidas:Number(salidas),saldo:saldoInicial+Number(acumulado)}));
  return {producto,saldoInicial,items,total:Number(summary.total),page,pageSize};
 },serializable);
}
async function findProduct(tx,id){const product=await tx.producto.findFirst({where:{id,activo:true},include:{lotes:true}});if(!product)throw new AppError(404,'NOT_FOUND','El producto no está disponible.');return product;}
async function receiveLot(tx,{productoId,numero,loteFabricante,vencimiento,cantidad,costoUnitario},actorId,proveedorId,compraId=null,renglon=null) {
 numero=numero || 'INTERNO-'+randomUUID();
  if(vencimiento<ecuadorDay())throw new AppError(422,'LOT_EXPIRED','No puedes ingresar un lote vencido.');
  const changed=await tx.producto.updateMany({where:{id:productoId,activo:true,stock:{lte:100000-cantidad}},data:{stock:{increment:cantidad},...(proveedorId?{proveedorId}:{})}});
  if(changed.count!==1){
   if(!await tx.producto.count({where:{id:productoId,activo:true}}))throw new AppError(404,'NOT_FOUND','El producto no está disponible.');
   throw new AppError(409,'STOCK_LIMIT','El stock máximo permitido por producto es 100000 unidades.');
  }
  const lot=await tx.lote.create({data:{productoId,numero,loteFabricante,vencimiento,stock:cantidad,cantidadRecibida:cantidad,costoUnitario,proveedorId:proveedorId || null,compraId,renglon},include:relation});
  await tx.movimientoInventario.create({data:movementData({productoId,loteId:lot.id,actorId,tipo:'entrada',cantidad,motivo:'Ingreso de lote '+numero})});
  return purchaseDetails(lot,cantidad);
}
const purchaseInclude={detalles:{include:relation,orderBy:{renglon:'asc'}}};
function purchaseResult(header,repetida){
 const detalles=header.detalles.map(lot=>purchaseDetails(lot,lot.cantidadRecibida));
 return {repetida,data:{...header,detalles,totalCentavos:detalles.reduce((sum,lot)=>sum+lot.costoTotalCentavos,0)}};
}
function replayPurchase(header,{proveedorId,fecha,comprobante,detalles}){
 const matches=header.proveedorId===proveedorId && header.fecha===fecha && header.comprobante===(comprobante??null) && detalles.length===header.detalles.length &&
  detalles.every((line,i)=>{
   const lot=header.detalles[i];
   return line.productoId===lot.productoId && line.vencimiento===lot.vencimiento && line.cantidad===lot.cantidadRecibida && lot.costoUnitario.eq(line.costoUnitario) &&
    (line.loteFabricante??null)===lot.loteFabricante && (!line.numero || line.numero===lot.numero);
  });
 if(!matches)throw new AppError(409,'PURCHASE_CHANGED','La solicitud ya se registró con otros datos. Revisa la compra.');
 return purchaseResult(header,true);
}
async function createPurchase(input,actorId){
 const {claveSolicitud:id,proveedorId,fecha,comprobante,detalles}=input;
 const find=tx=>tx.compraProveedor.findUnique({where:{id},include:purchaseInclude});
 try{
  return await db.$transaction(async tx=>{
   const existing=await find(tx);
   if(existing)return replayPurchase(existing,input);
   if(!await tx.proveedor.count({where:{id:proveedorId,activo:true}}))throw new AppError(422,'SUPPLIER_UNAVAILABLE','Selecciona un proveedor activo.');
   const header=await tx.compraProveedor.create({data:{id,proveedorId,fecha,comprobante}});
   const lots=[];
   for(const [i,line] of detalles.entries())lots.push(await receiveLot(tx,line,actorId,proveedorId,id,i+1));
   return purchaseResult({...header,detalles:lots},false);
  },serializable);
 }catch(error){
  if(['P2002','P2034','P2028','P1008'].includes(error.code)){
   const existing=await find(db);
   if(existing)return replayPurchase(existing,input);
  }
  throw error;
 }
}
async function createLot(input,actorId){
 if(!input.proveedorId)return db.$transaction(tx=>receiveLot(tx,input,actorId,null),serializable);
 const purchase=await createPurchase({claveSolicitud:randomUUID(),fecha:ecuadorDay(),proveedorId:input.proveedorId,detalles:[input]},actorId);
 return purchase.data.detalles[0];
}
async function assignLotSupplier({id,proveedorId}){
 return db.$transaction(async tx=>{
  const lot=await tx.lote.findUnique({where:{id},select:{productoId:true,proveedorId:true}});
  if(!lot)throw new AppError(404,'NOT_FOUND','No se encontró la compra.');
  if(lot.proveedorId===proveedorId)return;
  if(lot.proveedorId)throw new AppError(409,'SUPPLIER_ASSIGNED','Esta compra ya tiene proveedor.');
  if(!await tx.proveedor.findFirst({where:{id:proveedorId,activo:true},select:{id:true}}))throw new AppError(422,'SUPPLIER_UNAVAILABLE','Selecciona un proveedor activo.');
  const changed=await tx.lote.updateMany({where:{id,proveedorId:null},data:{proveedorId}});
  if(!changed.count)throw new AppError(409,'SUPPLIER_ASSIGNED','Actualiza la compra para consultar su proveedor.');
  await tx.producto.updateMany({where:{id:lot.productoId,proveedorId:null},data:{proveedorId}});
 },serializable);
}
async function adjust({productoId,loteId,tipo,cantidad,motivo},actorId) {
 return db.$transaction(async tx=> {
  const product=await findProduct(tx,productoId);
  const lot=loteId?product.lotes.find(value=>value.id===loteId):null;
  if(loteId && !lot)throw new AppError(422,'LOT_PRODUCT_MISMATCH','El lote seleccionado no pertenece al producto.');
  const available=lot?lot.stock:product.stock-trackedStock(product);
  if(tipo==='salida' && available<cantidad)throw new AppError(409,'INSUFFICIENT_STOCK','No hay suficientes unidades en ese saldo de inventario.');
  if(tipo==='entrada' && lot && lot.vencimiento<ecuadorDay())throw new AppError(422,'LOT_EXPIRED','No puedes añadir unidades a un lote vencido.');
  if(tipo==='entrada' && (product.stock+cantidad>100000 || lot && lot.stock+cantidad>100000))throw new AppError(409,'STOCK_LIMIT','El stock máximo permitido es 100000 unidades.');
  const delta=tipo==='entrada'?cantidad:-cantidad;
  if(tipo==='entrada')await tx.producto.update({where:{id:productoId},data:{stock:{increment:delta}}});
  if(lot)await tx.lote.update({where:{id:loteId},data:{stock:{increment:delta}}});
  if(tipo==='salida')await tx.producto.update({where:{id:productoId},data:{stock:{increment:delta}}});
  return movementDto(await tx.movimientoInventario.create({data:movementData({productoId,loteId,actorId,tipo,cantidad,motivo}),include:{movimientoLote:true}}));
 },serializable);
}
async function reserve(tx,product,quantity,now) {
 if(sellableStock(product,now)<quantity)throw new AppError(409,'INSUFFICIENT_STOCK',`No hay suficientes unidades vigentes de ${product.nombre}.`);
 let remaining=quantity;const allocations=[];
 for(const lot of [...(product.lotes || [])].filter(lot=>lot.vencimiento>=ecuadorDay(now) && lot.stock>0).sort((a,b)=>a.vencimiento.localeCompare(b.vencimiento) || a.id.localeCompare(b.id))) {
  if(!remaining)break;
  const units=Math.min(remaining,lot.stock);
  const updated=await tx.lote.updateMany({where:{id:lot.id,stock:{gte:units}},data:{stock:{decrement:units}}});
  if(updated.count!==1)throw new AppError(409,'INSUFFICIENT_STOCK','La disponibilidad del lote cambió. Revisa el carrito.');
  allocations.push({loteId:lot.id,cantidad:units});remaining-=units;
 }
 const changed=await tx.producto.updateMany({where:{id:product.id,activo:true,stock:{gte:quantity}},data:{stock:{decrement:quantity}}});
 if(changed.count!==1)throw new AppError(409,'INSUFFICIENT_STOCK',`No hay suficientes unidades de ${product.nombre}.`);
 return {allocations,untracked:remaining};
}
async function saleMovements(tx,details,pedidoId,actorId) {
 for(const line of details) {
  let remaining=line.cantidad;
  for(const allocation of line.lotes || []) {remaining-=allocation.cantidad;await tx.movimientoInventario.create({data:movementData({productoId:line.productoId,loteId:allocation.loteId,pedidoId,actorId,tipo:'venta',cantidad:allocation.cantidad,motivo:'Reserva de unidades del pedido'})});}
  if(remaining>0)await tx.movimientoInventario.create({data:{productoId:line.productoId,pedidoId,actorId,tipo:'venta',cantidad:remaining,motivo:'Reserva de unidades sin lote del pedido'}});
 }
}
async function restore(tx,details,pedidoId,actorId) {
 for(const line of details) {
  const current=await tx.producto.findUnique({where:{id:line.productoId},select:{stock:true}});
  if(current.stock+line.cantidad>100000)throw new AppError(409,'STOCK_LIMIT','La devolución supera el stock máximo. Revisa el inventario antes de cancelar.');
  await tx.producto.update({where:{id:line.productoId},data:{stock:{increment:line.cantidad}}});
  let remaining=line.cantidad;
  for(const allocation of line.lotes || []) {
   remaining-=allocation.cantidad;
   await tx.lote.update({where:{id:allocation.loteId},data:{stock:{increment:allocation.cantidad}}});
   await tx.movimientoInventario.create({data:movementData({productoId:line.productoId,loteId:allocation.loteId,pedidoId,actorId,tipo:'devolucion',cantidad:allocation.cantidad,motivo:'Devolución por cancelación del pedido'})});
  }
  if(remaining>0)await tx.movimientoInventario.create({data:{productoId:line.productoId,pedidoId,actorId,tipo:'devolucion',cantidad:remaining,motivo:'Devolución sin lote por cancelación del pedido'}});
 }
}
module.exports={ecuadorDay,sellableStock,trackedStock,lastPurchasePrice,lastManufacturerLot,lotLedger,listLots,listMovements,kardex,createLot,createPurchase,assignLotSupplier,adjust,reserve,saleMovements,restore,serializable,movementSelect,movementDto};
