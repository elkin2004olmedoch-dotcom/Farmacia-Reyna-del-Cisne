const db=require('./db.cjs');
module.exports={
 record:data=>db.auditoriaAdmin.create({data}),
 async list({page,pageSize,tipo}){
  const table=tipo==='cambios'?db.cambioTabla:db.auditoriaAdmin;
  const [items,total]=await db.$transaction([table.findMany({orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*pageSize,take:pageSize}),table.count()]);
  if(tipo==='cambios')return {items,total,page,pageSize};
  const actors=await db.usuario.findMany({where:{id:{in:[...new Set(items.map(row=>row.actorId))]}},select:{id:true,nombre:true}});
  return {items:items.map(({actorId,ruta,...row})=>({...row,actor:{nombre:actors.find(user=>user.id===actorId)?.nombre||'Administrador'}})),total,page,pageSize};
 }
};
