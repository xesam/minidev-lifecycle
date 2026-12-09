import {writeFileSync} from 'node:fs';
import {defineConfig} from 'tsdown';

export default defineConfig([
    {
        entry: {index: 'src/index.ts'},
        format: ['cjs'],
        target: 'es2015',
        outDir: 'dist/cjs',
        outExtensions: () => ({js: '.js'}),
        dts: true,
        clean: false,
        onSuccess: async () => {
            writeFileSync('dist/cjs/package.json', JSON.stringify({type: 'commonjs'}, null, 2) + '\n');
        }
    },
    {
        entry: {index: 'src/index.ts'},
        format: ['esm'],
        target: 'es2015',
        outDir: 'dist/esm',
        outExtensions: () => ({js: '.js'}),
        dts: true,
        clean: false,
        onSuccess: async () => {
            writeFileSync('dist/esm/package.json', JSON.stringify({type: 'module'}, null, 2) + '\n');
        }
    }
]);
