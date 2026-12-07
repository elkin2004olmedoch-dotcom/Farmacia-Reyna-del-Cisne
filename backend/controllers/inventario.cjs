const inventory=require('../models/inventario.cjs');
const suppliers=require('../models/proveedores.cjs');
const {AppError}=require('../middleware/errors.cjs');
const costosDeReferencia=new Map(Object.entries(require('../../data/tarifario-referencia.json')));
module.exports={
 async assignLotSupplier(req,res){await inventory.assignLotSupplier(req.input);res.sendStatus(204);},
 async lastManufacturerLot(req,res){res.json({ok:true,data:await inventory.lastManufacturerLot(req.input.id)});},
 async lotLedger(req,res){res.json({ok:true,data:await inventory.lotLedger(req.input)});},
 async suppliers(req,res){res.json({ok:true,data:await suppliers.list(req.input)});},
 async findSupplier(req,res){const data=await suppliers.find(req.input.id);if(!data)throw new AppError(404,'NOT_FOUND','No se encontró el proveedor.');res.json({ok:true,data});},
 async createSupplier(req,res){res.status(201).json({ok:true,data:await suppliers.create(req.input)});},
 async updateSupplier(req,res){const {id,esperadoUpdatedAt,...data}=req.input;res.json({ok:true,data:await suppliers.update(id,data,esperadoUpdatedAt??req.resourceVersion)});},
 async removeSupplier(req,res){await suppliers.remove(req.input.id,req.input.esperadoUpdatedAt);res.status(204).end();},
 async lots(req,res){res.json({ok:true,data:await inventory.listLots(req.input)});},
 async purchasePrice(req,res){
  const {productoId,proveedorId}=req.input;
  const lot=await inventory.lastPurchasePrice(productoId,proveedorId??null);
  const initial=costosDeReferencia.get(productoId);
  res.json({ok:true,data:lot?{costoUnitario:lot.costoUnitario,origen:'ultima-compra'}:
   {costoUnitario:initial??null,origen:initial!=null?'estimado':null}});
 },
 async createLot(req,res){res.status(201).json({ok:true,data:await inventory.createLot(req.input,req.user.id)});},
 async createPurchase(req,res){
  const {repetida,data}=await inventory.createPurchase(req.input,req.user.id);
  res.status(repetida?200:201).json({ok:true,data});
 },
 async movements(req,res){res.json({ok:true,data:await inventory.listMovements(req.input)});},
 async kardex(req,res){res.json({ok:true,data:await inventory.kardex(req.input)});},
 async adjust(req,res){res.status(201).json({ok:true,data:await inventory.adjust(req.input,req.user.id)});},
};
