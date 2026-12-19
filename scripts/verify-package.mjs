import { createRequire } from 'node:module';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const requiredFiles = [
  'lib/index.js',
  'lib/index.cjs',
  'lib/index.d.ts',
  'lib/index.css',
  'lib/theme.js',
  'lib/theme.cjs',
  'lib/theme.d.ts',
];

for (const file of requiredFiles) {
  const info = await stat(new URL(file, root));
  if (info.size === 0) throw new Error(`${file} 是空文件`);
}

const esm = await import(new URL('lib/index.js', root).href);
const require = createRequire(import.meta.url);
const cjs = require(fileURLToPath(new URL('lib/index.cjs', root)));
const requiredExports = [
  'DiguaProvider',
  'Button',
  'Input',
  'Select',
  'DataGrid',
  'MetricCard',
  'Sparkline',
  'Form',
  'Modal',
  'diguaLightTheme',
  'diguaDarkTheme',
];
for (const name of requiredExports) {
  if (!esm[name]) throw new Error(`ESM 缺少导出 ${name}`);
  if (!cjs[name]) throw new Error(`CJS 缺少导出 ${name}`);
}

const css = await readFile(new URL('lib/index.css', root), 'utf8');
if (!css.includes('--dg-color-primary')) throw new Error('CSS 未包含品牌语义令牌');
if (!css.includes('prefers-reduced-motion')) throw new Error('CSS 未包含 reduced-motion 降级');

const types = await readFile(new URL('lib/index.d.ts', root), 'utf8');
if (types.includes('__DIGUA_PACKAGE_BASE64__')) throw new Error('类型产物包含未替换占位符');

console.log(`Package verified: ${requiredFiles.length} files, ${requiredExports.length} required exports, ESM + CJS + CSS + types.`);
