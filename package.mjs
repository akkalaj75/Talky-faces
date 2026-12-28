// Builds store-package.zip containing only what Chrome Web Store needs.
import AdmZip from 'adm-zip';
import { execSync } from 'node:child_process';

execSync('node build.mjs', { stdio: 'inherit' });
const zip = new AdmZip();
zip.addLocalFile('manifest.json');
zip.addLocalFolder('dist', 'dist');
zip.addLocalFolder('icons', 'icons');
zip.writeZip('store-package.zip');
console.log('Wrote store-package.zip');
