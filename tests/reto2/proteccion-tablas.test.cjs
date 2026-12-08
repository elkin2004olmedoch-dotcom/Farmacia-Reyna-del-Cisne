const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {randomUUID} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {protectionRequired, databaseFile, fullyEncrypted} = require('../../backend/models/volumen-sqlite.cjs');
const root = path.resolve(__dirname, '../..');
const {classroomStorage, swapProtection} = require('../../scripts/almacenamiento-aula.cjs');

test('el aula comprueba el tmpfs exacto y el intercambio antes de crear SQLite', () => {
  const entry = '180 21 0:42 / /dev/shm rw,nosuid - tmpfs tmpfs rw';
  const header = 'Filename\tType\tSize\tUsed\tPriority\n';
  assert.equal(swapProtection('180',entry,() => header), 'inactivo');
  assert.equal(swapProtection('180',entry,() => header + '/dev/x partition 1000 0 -2\n'), null);
  assert.equal(swapProtection('180',entry,() => ''), null);
  assert.equal(swapProtection('180',entry + ',noswap',() => { throw Error(); }), 'noswap');
  assert.equal(swapProtection('181',entry,() => header), null);
  assert.equal(swapProtection('180',entry.replace(' - tmpfs',' - ext4'),() => header), null);
});

test('el aula materializa SQLite en el montaje Linux comprobado o rechaza un montaje con swap', {
  skip:process.platform !== 'linux' || !process.env.PHARMACY_TEST_CLASSROOM_TMPFS
}, () => {
  const expected = process.env.PHARMACY_TEST_CLASSROOM_TMPFS;
  if (expected === 'rechazar') return assert.throws(classroomStorage, /tmpfs privado verificable/);
  assert(['noswap','inactivo'].includes(expected));
  const {directory,swap} = classroomStorage();
  const file = path.join(directory,'prueba.db');
  try {
    assert.equal(swap, expected);
    assert.equal(fs.statSync(directory).mode & 0o777, 0o700);
    const {DatabaseSync} = require('node:sqlite');
    const db = new DatabaseSync(file);
    try {
      db.exec('PRAGMA journal_mode=WAL; CREATE TABLE prueba(id INTEGER); INSERT INTO prueba VALUES(1)');
      for (const suffix of ['','-wal','-shm']) assert.equal(fs.statfsSync(file + suffix).type, 0x01021994);
      assert.equal(db.prepare('SELECT count(*) AS n FROM prueba').get().n, 1);
    } finally { db.close(); }
  } finally {
    for (const suffix of ['','-wal','-shm']) fs.rmSync(file + suffix,{force:true});
    fs.rmdirSync(directory);
  }
});

test('SQLite exige verificación física en producción y cuando el operador la habilita', () => {
  assert.equal(protectionRequired({NODE_ENV:'test'}), false);
  assert.equal(protectionRequired({SQLITE_REQUIRE_ENCRYPTED_VOLUME:'true'}), true);
  assert.equal(protectionRequired({NODE_ENV:'production', SQLITE_REQUIRE_ENCRYPTED_VOLUME:'false'}), true);
  assert.throws(() => protectionRequired({SQLITE_REQUIRE_ENCRYPTED_VOLUME:'tru'}));
  assert.equal(databaseFile('file:./farmacia.db?connection_limit=1'), path.join(root,'backend/prisma/farmacia.db'));
  assert.throws(() => databaseFile('postgresql://localhost/farmacia_test'));
});

test('BitLocker exige evidencia completa de cada volumen y rechaza la protección suspendida', () => {
  const protectedVolume = {protection:'On', status:'FullyEncrypted', percentage:100, method:'XtsAes256'};
  assert(fullyEncrypted([protectedVolume]));
  assert.equal(fullyEncrypted([]), false);
  for (const partial of [{protection:'Off'}, {status:'EncryptionInProgress'}, {percentage:99}, {method:'None'}]) {
    assert.equal(fullyEncrypted([protectedVolume, {...protectedVolume,...partial}]), false);
  }
});

test('PostgreSQL temporal protege cada modelo, el historial Prisma y detecta nuevos permisos', {
  skip:!process.env.PHARMACY_TEST_DATABASE_URL, timeout:120000
}, async t => {
  const url = new URL(process.env.PHARMACY_TEST_DATABASE_URL);
  const meta = JSON.parse(fs.readFileSync(process.env.PHARMACY_TEST_POSTGRES_META, 'utf8'));
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.port, String(meta.port));
  assert.equal(url.username, 'farmacia_test');
  assert.equal(url.password, '');
  assert.equal(url.pathname, '/farmacia_test');
  const {PrismaClient} = require('../../node_modules/.prisma-farmacia-postgresql');
  const control = new PrismaClient({datasources:{db:{url:url.href}}});
  t.after(() => control.$disconnect());
  const name = 'farmacia_test_proteccion_' + randomUUID().replaceAll('-','');
  await control.$executeRawUnsafe('CREATE DATABASE "' + name + '"');
  url.pathname = '/' + name;
  const db = new PrismaClient({datasources:{db:{url:url.href}}});
  t.after(() => db.$disconnect());
  for (const role of ['anon','authenticated']) {
    await db.$executeRawUnsafe(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO "${role}"`);
    await db.$executeRawUnsafe(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO "${role}"`);
  }
  const schema = path.join(root, 'backend/prisma/postgresql/schema.prisma');
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(),'farmacia-proteccion-schema-'));
  const migration = '202612070027_privilegios_tablas';
  fs.cpSync(path.dirname(schema), temporary, {recursive:true, filter:entry => !/^\d{12}_/.test(path.basename(entry)) || path.basename(entry) < migration});
  const migrate = () => execFileSync(process.execPath, [path.join(root,'node_modules/prisma/build/index.js'),'migrate','deploy','--schema',path.join(temporary,'schema.prisma')], {
    cwd:temporary, env:{...process.env,DATABASE_URL:url.href}, stdio:'pipe', windowsHide:true
  });
  migrate();
  await db.$executeRawUnsafe('CREATE TABLE public.ajena (id integer)');
  await db.$executeRawUnsafe('GRANT SELECT ("nombre") ON public."Usuario" TO authenticated');
  fs.cpSync(path.join(path.dirname(schema),'migrations'), path.join(temporary,'migrations'), {recursive:true});
  migrate();
  const models = [...fs.readFileSync(schema,'utf8').matchAll(/^model (\w+) \{/gm)].map(item => item[1]);
  const expected = [...models,'_prisma_migrations'].sort();
  const {verifyPermissions} = require('../../scripts/verificar-permisos-postgres.cjs');
  assert.deepEqual(await verifyPermissions(db),{tables:expected.length,roles:3});
  const sql = fs.readFileSync(path.join(root,'scripts/verificar-permisos-postgres.sql'), 'utf8');
  const rows = await db.$queryRawUnsafe(sql);
  for (const role of ['public','anon','authenticated']) {
    const owned = rows.filter(row => row.rol === role && row.tabla !== 'ajena');
    assert.deepEqual(owned.map(row => row.tabla).sort(), expected);
    assert(owned.every(row => row.rls && !row.tiene_politicas && !row.tiene_privilegios && !row.puede_ejecutar_funcion_historial));
  }
  assert(rows.find(row => row.rol === 'anon' && row.tabla === 'ajena').tiene_privilegios);
  await db.$executeRawUnsafe('GRANT SELECT ("nombre") ON public."Usuario" TO authenticated');
  await assert.rejects(verifyPermissions(db), /permisos/);
  assert((await db.$queryRawUnsafe(sql)).find(row => row.tabla === 'Usuario' && row.rol === 'authenticated').tiene_privilegios);
  await db.$executeRawUnsafe('GRANT EXECUTE ON FUNCTION public.farmacia_conservar_historial() TO anon');
  assert((await db.$queryRawUnsafe(sql)).find(row => row.tabla === 'CambioTabla' && row.rol === 'anon').puede_ejecutar_funcion_historial);
});
