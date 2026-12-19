import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const work = mkdtempSync(join(tmpdir(), 'digua-ui-compatibility-'));
const matrix = [
  {
    id: 'minimum',
    react: '18.0.0',
    reactDom: '18.0.0',
    antd: '5.10.0',
    typesReact: '18',
    typesReactDom: '18',
  },
  {
    id: 'react18-antd5-latest',
    react: '18',
    reactDom: '18',
    antd: '5',
    typesReact: '18',
    typesReactDom: '18',
  },
  {
    id: 'react19-antd5-latest',
    react: '19',
    reactDom: '19',
    antd: '5',
    typesReact: '19',
    typesReactDom: '19',
  },
  {
    id: 'react19-antd6-latest',
    react: '19',
    reactDom: '19',
    antd: '6',
    typesReact: '19',
    typesReactDom: '19',
  },
];

const smokeTsx = `import React from 'react';
import {
  Button,
  DataGrid,
  DiguaProvider,
  Flex,
  type DataGridProps,
  type SliderProps,
} from 'digua-ui';
import { diguaLightTheme } from 'digua-ui/theme';
import tokens from 'digua-ui/tokens.json';
import 'digua-ui/styles.css';

interface Row {
  id: string;
  name: string;
  usage: number;
}

const columns: NonNullable<DataGridProps<Row>['columns']> = [
  { title: '集群', dataIndex: 'name', key: 'name' },
  { title: '利用率', dataIndex: 'usage', key: 'usage' },
];

const sliderProps: SliderProps = { range: true, defaultValue: [20, 80] };
void tokens;
void diguaLightTheme;
void sliderProps;

export const screen = (
  <DiguaProvider defaultMode="light" syncRoot={false}>
    <Flex gap={12}>
      <Button variant="solid">创建集群</Button>
      <DataGrid<Row>
        rowKey="id"
        ariaLabel="集群列表"
        columns={columns}
        dataSource={[{ id: 'rdk', name: 'RDK', usage: 82 }]}
        pagination={false}
      />
    </Flex>
  </DiguaProvider>
);
`;

const smokeMjs = `import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as dg from 'digua-ui';
import { diguaLightTheme } from 'digua-ui/theme';

const require = createRequire(import.meta.url);
for (const name of ['DiguaProvider', 'Button', 'DataGrid', 'Flex']) {
  if (!dg[name]) throw new Error('ESM 缺少导出 ' + name);
}
if (!diguaLightTheme.token) throw new Error('ESM 主题入口无效');

const packagePath = require.resolve('digua-ui/package.json');
const packageJson = require('digua-ui/package.json');
const tokens = require('digua-ui/tokens.json');
const cssPath = require.resolve('digua-ui/styles.css');
const typesPath = join(dirname(packagePath), 'lib/index.d.ts');
if (packageJson.name !== 'digua-ui') throw new Error('包清单入口无效');
if (!tokens.color || statSync(cssPath).size === 0 || statSync(typesPath).size === 0) {
  throw new Error('令牌、CSS 或类型入口无效');
}
if (!readFileSync(cssPath, 'utf8').includes('--dg-color-primary')) {
  throw new Error('CSS 缺少品牌令牌');
}

const consoleErrors = [];
const originalConsoleError = console.error;
console.error = (...args) => consoleErrors.push(args.map(String).join(' '));
let html;
try {
  html = renderToStaticMarkup(
  React.createElement(
    dg.DiguaProvider,
    { defaultMode: 'light', syncRoot: false },
    React.createElement(
      dg.Flex,
      { gap: 12 },
      React.createElement(dg.Button, { variant: 'solid' }, '创建集群'),
      React.createElement(dg.DataGrid, {
        rowKey: 'id',
        ariaLabel: '集群列表',
        columns: [
          { title: '集群', dataIndex: 'name', key: 'name' },
          { title: '利用率', dataIndex: 'usage', key: 'usage' },
        ],
        dataSource: [{ id: 'rdk', name: 'RDK', usage: 82 }],
        pagination: false,
      }),
    ),
  ),
  );
} finally {
  console.error = originalConsoleError;
}
if (consoleErrors.length > 0) throw new Error('ESM 渲染控制台警告：' + consoleErrors.join('\\n'));
if (/autoInsertSpace/i.test(html)) throw new Error('ESM Button 配置属性泄漏到 DOM');
if (!html.includes('创建集群') || !html.includes('RDK') || !html.includes('82')) {
  throw new Error('ESM 静态渲染内容不完整');
}
console.log(JSON.stringify({ format: 'ESM', renderedBytes: html.length, tokens: Object.keys(tokens).length }));
`;

const smokeCjs = `const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const dg = require('digua-ui');
const { diguaDarkTheme } = require('digua-ui/theme');

for (const name of ['DiguaProvider', 'Button', 'DataGrid', 'Flex']) {
  if (!dg[name]) throw new Error('CJS 缺少导出 ' + name);
}
if (!diguaDarkTheme.token) throw new Error('CJS 主题入口无效');
const consoleErrors = [];
const originalConsoleError = console.error;
console.error = (...args) => consoleErrors.push(args.map(String).join(' '));
let html;
try {
  html = renderToStaticMarkup(
  React.createElement(
    dg.DiguaProvider,
    { defaultMode: 'dark', syncRoot: false },
    React.createElement(dg.Button, { variant: 'solid' }, '创建集群'),
  ),
  );
} finally {
  console.error = originalConsoleError;
}
if (consoleErrors.length > 0) throw new Error('CJS 渲染控制台警告：' + consoleErrors.join('\\n'));
if (/autoInsertSpace/i.test(html)) throw new Error('CJS Button 配置属性泄漏到 DOM');
if (!html.includes('创建集群')) throw new Error('CJS 静态渲染内容不完整');
console.log(JSON.stringify({ format: 'CJS', renderedBytes: html.length }));
`;

const tsconfig = {
  compilerOptions: {
    target: 'ES2020',
    module: 'ESNext',
    moduleResolution: 'Bundler',
    jsx: 'react-jsx',
    strict: true,
    esModuleInterop: true,
    resolveJsonModule: true,
    skipLibCheck: true,
    noEmit: true,
    lib: ['ES2020', 'DOM'],
  },
  include: ['smoke.tsx'],
};

function run(command, args, cwd, quiet = true) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, npm_config_audit: 'false', npm_config_fund: 'false' },
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error([
      `命令失败：${command} ${args.join(' ')}`,
      result.stdout,
      result.stderr,
    ].filter(Boolean).join('\n'));
  }
  if (!quiet && result.stdout) process.stdout.write(result.stdout);
  return result.stdout.trim();
}

function installedVersion(caseDir, name) {
  return JSON.parse(readFileSync(join(caseDir, 'node_modules', name, 'package.json'), 'utf8')).version;
}

mkdirSync(dist, { recursive: true });
const packOutput = run(npm, ['pack', '--json', '--pack-destination', work], root);
const packed = JSON.parse(packOutput)[0];
const tarball = join(work, packed.filename);
const report = {
  package: `digua-ui@${packed.version}`,
  node: process.version,
  npm: run(npm, ['--version'], root),
  generatedAt: new Date().toISOString(),
  policy: '正常 npm peer 解析；不使用 --force 或 --legacy-peer-deps',
  typescript: 'strict + skipLibCheck；显式使用 Digua UI 组件、DataGrid 泛型与 SliderProps，跳过 antd/rc 依赖自身声明检查',
  results: [],
};

console.log(`兼容性验证：${report.package} / Node.js ${report.node} / npm ${report.npm}`);
for (const testCase of matrix) {
  const caseDir = join(work, testCase.id);
  mkdirSync(caseDir, { recursive: true });
  const startedAt = Date.now();
  try {
    writeFileSync(join(caseDir, 'package.json'), JSON.stringify({
      name: `digua-ui-consumer-${testCase.id}`,
      version: '1.0.0',
      private: true,
      type: 'module',
    }, null, 2));
    writeFileSync(join(caseDir, 'smoke.tsx'), smokeTsx);
    writeFileSync(join(caseDir, 'smoke.mjs'), smokeMjs);
    writeFileSync(join(caseDir, 'smoke.cjs'), smokeCjs);
    writeFileSync(join(caseDir, 'tsconfig.json'), JSON.stringify(tsconfig, null, 2));

    run(npm, [
      'install',
      '--no-audit',
      '--no-fund',
      tarball,
      `react@${testCase.react}`,
      `react-dom@${testCase.reactDom}`,
      `antd@${testCase.antd}`,
      `@types/react@${testCase.typesReact}`,
      `@types/react-dom@${testCase.typesReactDom}`,
      'typescript@5.8.3',
      'esbuild@0.25.0',
    ], caseDir);
    const esmOutput = run(process.execPath, ['smoke.mjs'], caseDir);
    const cjsOutput = run(process.execPath, ['smoke.cjs'], caseDir);
    run(process.execPath, [join(caseDir, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.json'], caseDir);
    run(join(caseDir, `node_modules/esbuild/bin/esbuild${process.platform === 'win32' ? '.exe' : ''}`), [
      'smoke.tsx', '--bundle', '--outfile=smoke.js', '--loader:.css=css',
      '--jsx=automatic', '--platform=browser', '--log-level=warning',
    ], caseDir);
    const bundledCss = readFileSync(join(caseDir, 'smoke.css'), 'utf8');
    if (statSync(join(caseDir, 'smoke.js')).size === 0 || !bundledCss.includes('--dg-color-primary')) {
      throw new Error('浏览器构建产物或 CSS 产物无效');
    }

    const result = {
      id: testCase.id,
      status: 'passed',
      react: installedVersion(caseDir, 'react'),
      reactDom: installedVersion(caseDir, 'react-dom'),
      antd: installedVersion(caseDir, 'antd'),
      typesReact: installedVersion(caseDir, '@types/react'),
      checks: ['install', 'esm-ssr', 'cjs-ssr', 'no-console-warnings', 'no-dom-prop-leak', 'typescript', 'browser-bundle', 'css', 'tokens'],
      esm: JSON.parse(esmOutput.split('\n').at(-1)),
      cjs: JSON.parse(cjsOutput.split('\n').at(-1)),
      durationMs: Date.now() - startedAt,
    };
    report.results.push(result);
    console.log(`PASS ${testCase.id}: React ${result.react} + antd ${result.antd}，安装 / ESM / CJS / 类型 / 构建 / SSR 均通过`);
  } catch (error) {
    report.results.push({
      id: testCase.id,
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - startedAt,
    });
    console.error(`FAIL ${testCase.id}: ${error instanceof Error ? error.message : error}`);
  }
}

const reportPath = join(dist, 'compatibility-report.json');
const nodeReportPath = join(dist, `compatibility-report-node${process.versions.node.split('.')[0]}.json`);
const reportJson = `${JSON.stringify(report, null, 2)}\n`;
writeFileSync(reportPath, reportJson);
writeFileSync(nodeReportPath, reportJson);
const failures = report.results.filter((result) => result.status === 'failed');
if (failures.length > 0) {
  console.error(`兼容性报告：${reportPath}；失败消费项目保留在 ${work}`);
  process.exitCode = 1;
} else {
  rmSync(work, { recursive: true, force: true });
  console.log(`兼容性报告：${reportPath}`);
}
