import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [{ ignores: ['.next/**', '.next-e2e/**', 'node_modules/**', 'next-env.d.ts', 'src/components/ui/**'] }, ...nextVitals, ...nextTs];
export default config;
