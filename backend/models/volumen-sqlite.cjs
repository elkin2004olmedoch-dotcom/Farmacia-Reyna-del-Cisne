const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const execFile = require('node:util').promisify(require('node:child_process').execFile);
const {uploadsDirectory} = require('../middleware/imagevalidation.cjs');

const BACKUP_ROOT = path.resolve(__dirname, '../backups');
function databaseFile(url = process.env.DATABASE_URL) {
  if (typeof url !== 'string' || !url.startsWith('file:')) throw new Error('Configura una base SQLite para respaldar/restaurar.');
  const file = decodeURIComponent(url.slice(5).split('?')[0]);
  if (!file) throw new Error('Indica el archivo SQLite.');
  return path.resolve(__dirname, '../prisma', file);
}

function protectionRequired(env = process.env) {
  const flag = env.SQLITE_REQUIRE_ENCRYPTED_VOLUME;
  if (flag !== undefined && !['true', 'false'].includes(flag)) throw new Error('SQLITE_REQUIRE_ENCRYPTED_VOLUME debe ser true o false.');
  return flag === 'true' || env.NODE_ENV === 'production';
}

function existingPath(file) {
  let current = path.resolve(file);
  for (;;) {
    try { return fs.realpathSync.native(current); }
    catch (error) {
      if (error.code !== 'ENOENT' || path.dirname(current) === current) throw error;
      // A dangling link has no verifiable destination volume.
      if (fs.lstatSync(current, {throwIfNoEntry:false})?.isSymbolicLink()) throw error;
      current = path.dirname(current);
    }
  }
}

// Only fixed commands reach PowerShell. Paths travel as JSON, outside its command text.
const bitlocker = `
$ErrorActionPreference = 'Stop'
$mounts = @()
foreach ($item in (ConvertFrom-Json $env:FARMACIA_VOLUME_PATHS)) {
  $volume = Get-Volume -FilePath $item
  if (!$volume.DriveLetter -or @($volume).Count -ne 1) { exit 1 }
  $mounts += "$($volume.DriveLetter):"
}
$evidence = @(foreach ($mount in ($mounts | Select-Object -Unique)) {
  $disk = Get-BitLockerVolume -MountPoint $mount
  if (@($disk).Count -ne 1) { exit 1 }
  [pscustomobject]@{protection=[string]$disk.ProtectionStatus; status=[string]$disk.VolumeStatus;
    percentage=$disk.EncryptionPercentage; method=[string]$disk.EncryptionMethod}
})
ConvertTo-Json -InputObject $evidence -Compress
`;

function fullyEncrypted(volumes) {
  return Array.isArray(volumes) && volumes.length > 0 && volumes.every(volume =>
    volume?.protection === 'On' && volume.status === 'FullyEncrypted' && volume.percentage === 100 &&
    ['Aes128','Aes256','XtsAes128','XtsAes256'].includes(volume.method));
}

async function verifyVolumes({database = databaseFile(), backups = BACKUP_ROOT, uploads = uploadsDirectory(), source} = {}) {
  if (process.platform !== 'win32') throw new Error('La comprobación automática de volúmenes SQLite requiere Windows con BitLocker.');
  try {
    const sqliteFiles = ['', '-journal', '-wal', '-shm'].map(suffix => database + suffix);
    const paths = [...sqliteFiles, path.dirname(database), backups, uploads, os.tmpdir(), process.env.TMP, process.env.TEMP, source]
      .filter(Boolean).map(existingPath);
    if (paths.some(file => file.startsWith('\\\\'))) throw new Error();
    const shell = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe');
    const result = await execFile(shell, ['-NoProfile','-NonInteractive','-Command',bitlocker], {
      env: {...process.env, FARMACIA_VOLUME_PATHS:JSON.stringify([...new Set(paths)])},
      encoding:'utf8', timeout:60000, windowsHide:true
    });
    if (!fullyEncrypted(JSON.parse(result.stdout))) throw new Error();
  } catch {
    throw new Error('No se pudo acreditar BitLocker activo y completo para la base, los respaldos y los temporales de SQLite. Revisa los volúmenes y los permisos de consulta.');
  }
}

if (require.main === module) {
  require('dotenv').config({path:path.resolve(__dirname, '../../.env'), quiet:true});
  verifyVolumes().then(() => console.info('BitLocker activo y completo para las rutas SQLite comprobadas.'))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = {BACKUP_ROOT, databaseFile, protectionRequired, verifyVolumes, fullyEncrypted};
