import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    theme: 'src/theme.ts',
  },
  format: ['esm', 'cjs'],
  outDir: 'lib',
  dts: true,
  sourcemap: true,
  clean: false,
  treeshake: true,
  target: 'es2020',
  external: ['react', 'react-dom', 'antd'],
  outExtension({ format }) {
    return { js: format === 'cjs' ? '.cjs' : '.js' };
  },
  esbuildOptions(options) {
    options.jsx = 'automatic';
  },
});
