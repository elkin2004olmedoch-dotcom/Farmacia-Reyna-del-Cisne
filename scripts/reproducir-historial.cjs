// Sólo para reproducir un respaldo dentro de la transacción de importación o del fixture.
// Los demás triggers (roles, inventario, integridad y catálogo) siguen activos.
const quote=name=>'"'+name.replaceAll('"','""')+'"';
async function reproducirHistorial(tx,provider,restore,{reemplazarFixture=false}={}){
 if(provider==='sqlite'){
  const triggers=await tx.$queryRaw`SELECT name,sql FROM sqlite_schema WHERE type='trigger' AND
    (name GLOB 'audit_cambio_*' OR (name='conservar_historial_delete' AND ${reemplazarFixture ? 1 : 0}=1))`;
  for(const trigger of triggers)await tx.$executeRawUnsafe('DROP TRIGGER '+quote(trigger.name));
  const result=await restore();
  for(const trigger of triggers)await tx.$executeRawUnsafe(trigger.sql);
  return result;
 }
 if(provider!=='postgresql' || reemplazarFixture)throw new Error('Destino no admitido para reproducir el historial.');
 const tables=await tx.$queryRaw`SELECT c.relname::text AS tabla FROM pg_catalog.pg_trigger t
  JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND t.tgname='audit_cambio_fila' AND t.tgfoid='public.farmacia_registrar_cambio()'::regprocedure
  ORDER BY c.relname`;
 for(const {tabla} of tables)await tx.$executeRawUnsafe('ALTER TABLE public.'+quote(tabla)+' DISABLE TRIGGER audit_cambio_fila');
 const result=await restore();
 for(const {tabla} of tables)await tx.$executeRawUnsafe('ALTER TABLE public.'+quote(tabla)+' ENABLE TRIGGER audit_cambio_fila');
 return result;
}
module.exports={reproducirHistorial};
