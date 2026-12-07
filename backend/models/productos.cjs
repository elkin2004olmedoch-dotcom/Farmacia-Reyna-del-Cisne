const db = require('./db.cjs');
const {Prisma}=require('./prisma-client.cjs');
const {AppError}=require('../middleware/errors.cjs');
const {discountWhere,effectivePrice,priceLots}=require('./prices.cjs');
const fiscal=require('./fiscal.cjs');
const {trackedStock,serializable}=require('./inventario.cjs');
const {allowsPromotion}=require('../../src/models/pharmacy-policy.js');
const {sections}=require('../../src/models/catalog-sections.js');
const search=require('./catalog-search.cjs');
const recommended=[{createdAt:'asc'},{id:'asc'}];
async function publicProducts(ids,now,tax){
  if(!ids.length)return [];
  const products=await db.producto.findMany({where:{activo:true,id:{in:ids}},include:{lotes:priceLots(now),promociones:{where:discountWhere(now)}}});
  const byId=new Map(products.map(product=>[product.id,effectivePrice(product,product.promociones,now,tax.tarifaGeneral)]));
  return ids.map(id=>byId.get(id)).filter(Boolean);
}
function validatePvp(product,requireSalePrice=true) {
  if(!allowsPromotion(product) && Number(product.descuentoPorcentaje)>0)throw new AppError(422,'PHARMACY_PROMOTION_RESTRICTED','Este producto no admite publicidad ni descuentos promocionales en su estado actual.');
  if(requireSalePrice && !product.soloConsulta && Number(product.precio)<=0)throw new AppError(422,'COMMERCIAL_PRICE_REQUIRED','Registra un precio mayor que cero antes de habilitar la venta.');
  if(!product.soloConsulta && product.tipoProducto==='medicamento' && (!product.pvpMaximo || !product.registroSanitario || !product.laboratorio || !product.presentacion))throw new AppError(422,'MEDICATION_METADATA','El medicamento requiere PVP impreso, registro sanitario, laboratorio y presentación.');
  if(product.pvpMaximo!=null && new Prisma.Decimal(product.precio).gt(product.pvpMaximo))throw new AppError(422,'PRICE_EXCEEDS_PVP','El precio no puede superar el PVP máximo impreso.');
}
async function validateSupplier(tx,id){
  if(id && !await tx.proveedor.findFirst({where:{id,activo:true},select:{id:true}}))
    throw new AppError(422,'SUPPLIER_UNAVAILABLE','Selecciona un proveedor activo.',[{field:'proveedorId',message:'El proveedor ya no está disponible.'}]);
}
module.exports = {
  revision:()=>db.revisionCatalogo.findUnique({where:{id:'catalogo'},select:{token:true}}),
  async list({page=1,pageSize=50,sort='recommended',...filters}) {
    const now=new Date();
    // Keep the common unfiltered catalog on Prisma's paginated query.
    if(sort==='recommended' && !filters.q && !filters.laboratorio && !filters.presentacion){
      const where={activo:true,...(filters.categoria?{categoria:filters.categoria}:{})};
      const [items,total,tax]=await db.$transaction([db.producto.findMany({where,include:{lotes:priceLots(now),promociones:{where:discountWhere(now)}},orderBy:recommended,skip:(page-1)*pageSize,take:pageSize}),db.producto.count({where}),db.configuracionFiscal.findFirst({where:{inicioVigencia:{lte:now}},orderBy:{inicioVigencia:'desc'}})]);
      return {items:items.map(product=>effectivePrice(product,product.promociones,now,tax?.tarifaGeneral || 15)),total,page,pageSize};
    }
    const where=search.where(filters),tax=await fiscal.current(db,now);
    let ids,total;
    if(sort==='recommended'){
      const [rows,count]=await db.$transaction([db.$queryRaw`SELECT "id" FROM "Producto" WHERE ${where} ORDER BY "createdAt" ASC,"id" ASC LIMIT ${pageSize} OFFSET ${(page-1)*pageSize}`,db.$queryRaw`SELECT count(*) AS total FROM "Producto" WHERE ${where}`]);
      ids=rows.map(row=>row.id);total=Number(count[0].total);
    }else{
      // Only price inputs are materialized for matches; full public DTOs and lots
      // are loaded once for the selected page. Price policy remains centralized.
      const rows=await db.$queryRaw`SELECT "id","precio","stock","activo","soloConsulta","descuentoPorcentaje","requiereReceta","controlado","biologico","ivaCategoria" FROM "Producto" WHERE ${where} ORDER BY "createdAt" ASC,"id" ASC`;
      const promotions=rows.length?await db.promocion.findMany({where:discountWhere(now),select:{id:true,productoId:true,activa:true,vistaPrevia:true,descuentoPorcentaje:true,orden:true,inicio:true,fin:true}}):[];
      const campaigns=new Map();
      for(const promotion of promotions){if(!campaigns.has(promotion.productoId))campaigns.set(promotion.productoId,[]);campaigns.get(promotion.productoId).push(promotion);}
      const prices=rows.map((row,index)=>({id:row.id,index,soloConsulta:Boolean(row.soloConsulta),price:Number(effectivePrice(row,campaigns.get(row.id) || [],now,tax.tarifaGeneral).precio)}));
      prices.sort((a,b)=>{
        const consultationOrder=Number(a.soloConsulta)-Number(b.soloConsulta);
        if(consultationOrder)return consultationOrder;
        if(a.soloConsulta)return a.index-b.index;
        return (sort==='low'?a.price-b.price:b.price-a.price) || a.index-b.index;
      });
      total=prices.length;ids=prices.slice((page-1)*pageSize,page*pageSize).map(row=>row.id);
    }
    return {items:await publicProducts(ids,now,tax),total,page,pageSize};
  },
  async suggestions(filters){
    const now=new Date(),where=search.where(filters),tax=await fiscal.current(db,now);
    let rows=await db.$queryRaw`SELECT "id" FROM "Producto" WHERE ${where} ORDER BY "createdAt" ASC,"id" ASC LIMIT 6`;
    let aproximadas=false;
    const query=search.normalize(filters.q);
    // Never guess dosages, codes, short names or multiword medical queries.
    if(!rows.length && /^[a-z]{5,40}$/.test(query)){
      // Best effort: cap candidate transfer and edit comparisons on this public
      // endpoint. Exact search always covers the complete matching catalog.
      const candidates=await db.$queryRaw`SELECT "id","nombre","principioActivo" FROM "Producto" WHERE ${search.where({...filters,q:undefined})} AND ${search.candidatePrefix(query)} ORDER BY "createdAt" ASC,"id" ASC LIMIT 200`;
      rows=candidates.filter(product=>search.normalize(product.nombre+' '+(product.principioActivo || '')).split(/[^a-z]+/).some(word=>search.nearWord(query,word))).slice(0,6);
      aproximadas=rows.length>0;
    }
    return {items:await publicProducts(rows.map(row=>row.id),now,tax),aproximadas};
  },
  async variants(product,variant){
    if(!product.principioActivo)return [];
    const rows=await db.$queryRaw`SELECT "id" FROM "Producto" WHERE ${search.variantWhere(product.principioActivo,variant)} ORDER BY "nombre","id" LIMIT 3`;
    const now=new Date();
    return rows.length?publicProducts(rows.map(row=>row.id),now,await fiscal.current(db,now)):[];
  },
  async filters(){
    const [labs,presentations,categories]=await db.$transaction([db.producto.groupBy({by:['laboratorio'],where:{activo:true,laboratorio:{not:null}}}),db.producto.groupBy({by:['presentacion'],where:{activo:true,presentacion:{not:null}}}),db.producto.groupBy({by:['categoria'],where:{activo:true},_count:{_all:true}})]);
    const values=(rows,field)=>[...new Set(rows.map(row=>row[field].trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
    const counts=new Map(categories.map(row=>[row.categoria,row._count._all]));
    return {laboratorios:values(labs,'laboratorio'),presentaciones:values(presentations,'presentacion'),categorias:sections.map(section=>({...section,total:counts.get(section.id)||0}))};
  },
  async find(id) {const now=new Date();const [product,tax]=await Promise.all([db.producto.findFirst({where:{id,activo:true},include:{lotes:priceLots(now),promociones:{where:discountWhere(now)}}}),fiscal.current(db,now)]);return product?effectivePrice(product,product.promociones,now,tax.tarifaGeneral):null;},
  async create(data,actorId){validatePvp(data);return db.$transaction(async tx=>{await validateSupplier(tx,data.proveedorId);const product=await tx.producto.create({data});if(product.stock>0)await tx.movimientoInventario.create({data:{productoId:product.id,actorId,tipo:'entrada',cantidad:product.stock,motivo:'Stock inicial registrado en el catálogo'}});return product;},serializable);},
  async update(id,data,expectedUpdatedAt,actorId) {
    return db.$transaction(async tx=> {
      const current=await tx.producto.findFirst({where:{id,activo:true},include:{lotes:true}});
      if(!current)throw new AppError(404,'NOT_FOUND','El producto no está disponible.');
      if(data.proveedorId!==current.proveedorId)await validateSupplier(tx,data.proveedorId);
      const merged={...current,...data};
      if(merged.stock<trackedStock(current))throw new AppError(409,'TRACKED_STOCK','El stock no puede bajar de las unidades registradas por lote. Usa un ajuste de inventario.');
      validatePvp(merged,current.soloConsulta || Number(merged.precio)!==Number(current.precio));
      if(merged.ivaCategoria==='cero' && (!merged.fundamentoIva || merged.fundamentoIva.trim().length<8))throw new AppError(422,'IVA_JUSTIFICATION','Registra el fundamento legal de la tarifa de IVA 0 %.');
      const updatedAt=new Date(Math.max(Date.now(),current.updatedAt.getTime()+1));
      const updated=await tx.producto.updateMany({where:{id,activo:true,...(expectedUpdatedAt?{updatedAt:new Date(expectedUpdatedAt)}:{updatedAt:current.updatedAt})},data:{...data,updatedAt}});
      if(updated.count!==1)throw new AppError(409,'PRODUCT_CHANGED','El producto cambió mientras lo editabas. Cierra y vuelve a abrir la edición para cargar el stock actual antes de guardar.');
      const delta=merged.stock-current.stock;
      if(delta)await tx.movimientoInventario.create({data:{productoId:id,actorId,tipo:delta>0?'entrada':'salida',cantidad:Math.abs(delta),motivo:'Ajuste del saldo sin lote desde la edición del producto'}});
      return tx.producto.findUnique({where:{id}});
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  },
  remove:id=>db.producto.update({where:{id},data:{activo:false}}),
};
