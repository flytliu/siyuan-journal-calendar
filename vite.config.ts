import {fileURLToPath,URL} from 'node:url';
import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';
import AutoImport from 'unplugin-auto-import/vite';
export default defineConfig({
  plugins:[vue(),AutoImport({imports:['vue'],dts:false})],
  resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},
  define:{'process.env.NODE_ENV':JSON.stringify('production')},
  build:{lib:{entry:'src/index.ts',formats:['cjs'],fileName:()=> 'index.js'},
    rollupOptions:{external:['siyuan'],output:{exports:'default',assetFileNames:'index.[ext]'}}}
});
