'use strict';
// Downloads rclone.exe and winfsp.msi into vendor/ (gitignored binaries needed to build).
const https = require('https');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const VENDOR = path.join(ROOT, 'vendor');
const RCLONE_VER = '1.76.1';
const WINFSP_MSI = 'winfsp-2.2.26323.msi';
const RCLONE_URL = `https://github.com/rclone/rclone/releases/download/v${RCLONE_VER}/rclone-v${RCLONE_VER}-windows-amd64.zip`;
const WINFSP_URL = `https://github.com/winfsp/winfsp/releases/download/v2.2/${WINFSP_MSI}`;

function get(url, dest) {
  return new Promise((resolve, reject) => {
    const tmp = dest + '.part';
    const go = (u) => {
      https.get(u, { headers: { 'User-Agent': 'Tele2Drive-zh-build' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return go(res.headers.location);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`${u} -> ${res.statusCode}`));
        }
        const f = fs.createWriteStream(tmp);
        res.pipe(f);
        f.on('finish', () => f.close((err) => {
          if (err) return reject(err);
          fs.renameSync(tmp, dest);
          resolve();
        }));
        f.on('error', reject);
      }).on('error', reject);
    };
    go(url);
  });
}

(async () => {
  fs.mkdirSync(VENDOR, { recursive: true });
  const rcloneExe = path.join(VENDOR, 'rclone.exe');
  if (!fs.existsSync(rcloneExe)) {
    const zip = path.join(VENDOR, 'rclone.zip');
    console.log('downloading rclone', RCLONE_VER);
    await get(RCLONE_URL, zip);
    const extract = path.join(VENDOR, '_rclone');
    fs.rmSync(extract, { recursive: true, force: true });
    fs.mkdirSync(extract, { recursive: true });
    execFileSync('tar.exe', ['-xf', zip, '-C', extract], { stdio: 'inherit' });
    const findExe = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isFile() && e.name.toLowerCase() === 'rclone.exe') return p;
        if (e.isDirectory()) { const f = findExe(p); if (f) return f; }
      }
      return null;
    };
    const inner = findExe(extract);
    if (!inner) throw new Error('rclone.exe not found inside zip');
    fs.copyFileSync(inner, rcloneExe);
    fs.rmSync(extract, { recursive: true, force: true });
    fs.unlinkSync(zip);
  } else {
    console.log('rclone.exe already present');
  }

  const msi = path.join(VENDOR, 'winfsp.msi');
  if (!fs.existsSync(msi)) {
    console.log('downloading', WINFSP_MSI);
    await get(WINFSP_URL, msi);
  } else {
    console.log('winfsp.msi already present');
  }
  console.log('vendor ready');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
