const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function swapProtection(mountId, mountInfo, readSwaps) {
  const row = mountInfo.split('\n').find(line => line.split(' ', 1)[0] === mountId);
  if (!row) return null;
  const [mount, filesystem] = row.split(' - ');
  const [type, , options] = (filesystem || '').split(' ');
  if (type !== 'tmpfs') return null;
  if ([mount.split(' ')[5],options].join(',').split(',').includes('noswap')) return 'noswap';
  return /^Filename\s+Type\s+Size\s+Used\s+Priority$/.test(readSwaps().trim()) ? 'inactivo' : null;
}

function checkMount(directory) {
  const fd = fs.openSync(directory, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
  try {
    if (fs.statfsSync('/proc/self/fd/' + fd).type !== 0x01021994) return null;
    const info = fs.readFileSync('/proc/self/fdinfo/' + fd,'utf8');
    const id = /^mnt_id:\s*(\d+)$/m.exec(info)?.[1];
    return swapProtection(id, fs.readFileSync('/proc/self/mountinfo','utf8'), () => fs.readFileSync('/proc/swaps','utf8'));
  } finally { fs.closeSync(fd); }
}

function classroomStorage() {
  if (process.platform !== 'linux') {
    return {directory:fs.mkdtempSync(path.join(os.tmpdir(),'farmacia-aula-'))};
  }
  for (const candidate of new Set(['/dev/shm',os.tmpdir()])) {
    let directory;
    try {
      const base = fs.realpathSync(candidate);
      if (!checkMount(base)) continue;
      directory = fs.mkdtempSync(path.join(base,'farmacia-aula-'));
      const swap = checkMount(directory);
      if (swap && (fs.statSync(directory).mode & 0o777) === 0o700) return {directory,swap};
    } catch {
      // Try the other temporary mount if this one is unavailable to the service.
    }
    if (directory) fs.rmdirSync(directory);
  }
  throw new Error('El aula requiere un tmpfs privado verificable con noswap o intercambio inactivo antes de abrir SQLite.');
}

module.exports = {classroomStorage, swapProtection};
