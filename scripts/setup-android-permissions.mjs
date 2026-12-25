import fs from 'fs';
import path from 'path';

const manifestPath = path.resolve('android', 'app', 'src', 'main', 'AndroidManifest.xml');

if (!fs.existsSync(manifestPath)) {
  console.error(`AndroidManifest.xml tidak ditemukan di ${manifestPath}`);
  process.exit(1);
}

let manifest = fs.readFileSync(manifestPath, 'utf8');

const permissions = [
  '<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
  '<uses-permission android:name="android.permission.CAMERA" />',
  '<uses-feature android:name="android.hardware.camera" android:required="false" />',
  '<uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />',
];

const missing = permissions.filter((entry) => {
  const nameMatch = entry.match(/android:name="([^"]+)"/);
  return nameMatch ? !manifest.includes(nameMatch[1]) : false;
});

if (missing.length > 0) {
  manifest = manifest.replace(
    /<application\b/,
    `${missing.join('\n    ')}\n\n    <application`,
  );
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log(`Menambahkan ${missing.length} izin Android untuk kamera QR & jaringan.`);
} else {
  console.log('Semua izin Android sudah terdaftar.');
}
