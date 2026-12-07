const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
module.exports=async function checkTableChanges(db,provider){
 const {Prisma}=require('../../backend/models/prisma-client.cjs');
 const models=Prisma.dmmf.datamodel.models.map(model=>model.name).filter(name=>name!=='CambioTabla').sort();
 const triggers=provider==='sqlite'
  ?await db.$queryRaw`SELECT tbl_name AS tabla FROM sqlite_master WHERE type='trigger' AND name LIKE 'audit_cambio_%' GROUP BY tbl_name HAVING COUNT(*)=3`
  :await db.$queryRaw`SELECT c.relname::text AS tabla FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND t.tgname IN ('audit_cambio_fila','audit_cambio_truncate') GROUP BY c.relname HAVING COUNT(*)=2`;
 assert.deepEqual(triggers.map(row=>row.tabla).sort(),models);
 const ids=[randomUUID(),randomUUID()],where={id:{in:ids}},tabla='Semilla';
 const before=await db.cambioTabla.count({where:{tabla}});
 await db.semilla.createMany({data:ids.map(id=>({id}))});
 await assert.rejects(db.$transaction(async tx=>{await tx.semilla.updateMany({where,data:{createdAt:new Date()}});throw Error('Revertir');}),/Revertir/);
 assert.equal(await db.cambioTabla.count({where:{tabla}}),before+2);
 await db.semilla.updateMany({where,data:{createdAt:new Date()}});await db.semilla.deleteMany({where});
 assert.equal(await db.cambioTabla.count({where:{tabla}}),before+6);
 const events=await db.cambioTabla.findMany({where:{tabla},orderBy:[{createdAt:'desc'},{id:'desc'}],take:6});
 assert.deepEqual(events.map(row=>row.operacion).sort(),['DELETE','DELETE','INSERT','INSERT','UPDATE','UPDATE']);
 const id=events[0].id;
 await assert.rejects(db.cambioTabla.update({where:{id},data:{tabla:'otro'}}));
 await assert.rejects(db.cambioTabla.delete({where:{id}}));assert.equal(await db.cambioTabla.count({where:{id}}),1);
 if(provider==='postgresql'){
  await assert.rejects(db.$transaction(async tx=>{
   await tx.$executeRaw`TRUNCATE TABLE "Semilla"`;
   assert.equal(await tx.cambioTabla.count({where:{tabla,operacion:'TRUNCATE'}}),1);
   throw Error('Revertir');
  }),/Revertir/);
  await assert.rejects(db.$executeRaw`TRUNCATE TABLE "CambioTabla"`);
 }
 const {reproducirHistorial}=require('../../scripts/reproducir-historial.cjs'),seed={id:randomUUID()};
 await db.$transaction(tx=>reproducirHistorial(tx,provider,()=>tx.semilla.create({data:seed})));
 assert.equal(await db.cambioTabla.count({where:{tabla}}),before+6);
 await db.semilla.delete({where:seed});
 assert.equal(await db.cambioTabla.count({where:{tabla}}),before+7);
};
