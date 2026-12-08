const fs = require('node:fs');
const path = require('node:path');

async function verifyPermissions(db) {
  const {Prisma} = require('../node_modules/.prisma-farmacia-postgresql');
  const tables = [...Prisma.dmmf.datamodel.models.map(model => model.dbName || model.name),'_prisma_migrations'];
  const roles = ['public','anon','authenticated'];
  const sql = fs.readFileSync(path.join(__dirname,'verificar-permisos-postgres.sql'),'utf8');
  const rows = await db.$queryRawUnsafe(sql);
  for (const table of tables) {
    const matches = rows.filter(row => row.tabla === table);
    if (!roles.every(role => matches.some(row => row.rol === role && row.rls === true &&
      row.tiene_politicas === false && row.tiene_privilegios === false && row.puede_ejecutar_funcion_historial === false))) {
      throw new Error('La base no acredita todos los controles de permisos de la farmacia.');
    }
  }
  return {tables:tables.length,roles:roles.length};
}

if (require.main === module) {
  const db = require('../backend/models/db.cjs');
  verifyPermissions(db).then(result => console.info(JSON.stringify(result)))
    .catch(() => { console.error('No se pudieron verificar los permisos PostgreSQL.'); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}
module.exports = {verifyPermissions};
