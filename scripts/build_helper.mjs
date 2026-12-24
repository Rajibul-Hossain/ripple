import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

if (process.platform !== 'win32') {
  console.log('Skipping Windows native helper build on', process.platform);
  process.exit(0);
}

const force = process.argv.includes('--force');
const root = process.cwd();
const src_path = path.join(root, 'native', 'ripple_helper.cs');
const out_dir = path.join(root, 'build', 'win32');
const out_exe = path.join(out_dir, 'ripple_helper.exe');

if (!fs.existsSync(src_path)) {
  console.error(`Missing helper source: ${src_path}`);
  process.exit(1);
}

if (!force && fs.existsSync(out_exe)) {
  const src_mtime = fs.statSync(src_path).mtimeMs;
  const out_mtime = fs.statSync(out_exe).mtimeMs;
  if (out_mtime >= src_mtime) {
    console.log('ripple_helper.exe is up to date');
    process.exit(0);
  }
}

const fx_dir = path.join(
  process.env.WINDIR || 'C:\\Windows',
  'Microsoft.NET',
  'Framework64',
  'v4.0.30319',
);
const csc_path = path.join(fx_dir, 'csc.exe');

if (!fs.existsSync(csc_path)) {
  console.error(`C# compiler not found at ${csc_path}`);
  process.exit(1);
}

const winmd_dir = path.join(
  process.env.WINDIR || 'C:\\Windows',
  'System32',
  'WinMetadata',
);
const wpf_dir = path.join(fx_dir, 'WPF');

const required_refs = [
  path.join(fx_dir, 'System.Runtime.WindowsRuntime.dll'),
  path.join(fx_dir, 'System.Windows.Forms.dll'),
  path.join(fx_dir, 'System.Drawing.dll'),
  path.join(wpf_dir, 'WindowsBase.dll'),
  path.join(wpf_dir, 'UIAutomationClient.dll'),
  path.join(wpf_dir, 'UIAutomationTypes.dll'),
  path.join(winmd_dir, 'Windows.Foundation.winmd'),
  path.join(winmd_dir, 'Windows.Globalization.winmd'),
  path.join(winmd_dir, 'Windows.Graphics.winmd'),
  path.join(winmd_dir, 'Windows.Media.winmd'),
  path.join(winmd_dir, 'Windows.Storage.winmd'),
];

for (const ref_path of required_refs) {
  if (!fs.existsSync(ref_path)) {
    console.error(`Missing required .NET/WinRT reference: ${ref_path}`);
    process.exit(1);
  }
}

const facade_names = [
  'System.Runtime.dll',
  'System.Runtime.InteropServices.WindowsRuntime.dll',
  'System.Collections.dll',
  'System.Threading.Tasks.dll',
];

const facade_refs = [];
for (const name of facade_names) {
  const direct = path.join(fx_dir, name);
  const nested = path.join(fx_dir, 'Facades', name);
  if (fs.existsSync(nested)) {
    facade_refs.push(nested);
  } else if (fs.existsSync(direct)) {
    facade_refs.push(direct);
  }
}

fs.mkdirSync(out_dir, { recursive: true });

const csc_args = [
  '/nologo',
  '/optimize+',
  '/platform:x64',
  '/target:exe',
  `/out:${out_exe}`,
  ...required_refs.map((r) => `/r:${r}`),
  ...facade_refs.map((r) => `/r:${r}`),
  src_path,
];

try {
  execFileSync(csc_path, csc_args, { stdio: 'inherit' });
  console.log(`Built ${path.relative(root, out_exe)}`);
} catch {
  console.error('Failed to compile ripple_helper.exe');
  process.exit(1);
}
