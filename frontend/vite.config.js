import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import electron from 'vite-plugin-electron';
import renderer from 'vite-plugin-electron-renderer';
import path from 'path';

export default defineConfig({
  esbuild: {
    jsx: 'automatic'
  },
  plugins: [
    tailwindcss(),
    vue(),
    electron([
      {
        entry: 'electron/main.js',
        vite: {
          build: {
            rollupOptions: {
              external: ['@nut-tree/nut-js', 'jimp']
            }
          }
        }
      },
      {
        entry: 'electron/preload.mjs',
        onstart(options) {
          options.reload();
        }
      }
    ]),
    renderer()
  ],
  base: './',
  build: {
    outDir: 'dist',
    // 兼顾平板与安卓旧版浏览器内核（Chrome 87+ / Safari 14+），彻底杜绝新语法解析白屏
    target: ['es2020', 'chrome87', 'safari14', 'firefox78'],
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        xhs: path.resolve(__dirname, 'xhs.html')
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('vue') || id.includes('vue-router') || id.includes('@vueuse')) {
              return 'vendor-vue-core';
            }
            if (id.includes('react') || id.includes('react-dom') || id.includes('@ui-sdk') || id.includes('scheduler')) {
              return 'vendor-react-glass';
            }
            if (id.includes('socket.io-client')) {
              return 'vendor-socket';
            }
            if (id.includes('trtc-js-sdk')) {
              return 'vendor-trtc';
            }
            if (id.includes('three')) {
              return 'vendor-three';
            }
            if (id.includes('html5-qrcode') || id.includes('qrcode.vue') || id.includes('jsqr')) {
              return 'vendor-qrcode';
            }
            if (id.includes('hls.js')) {
              return 'vendor-hls';
            }
            if (id.includes('pdfjs-dist')) {
              return 'vendor-pdf';
            }
            if (id.includes('pptx-preview') || id.includes('echarts') || id.includes('zrender') || id.includes('jszip') || id.includes('lodash')) {
              return 'vendor-pptx';
            }
            return 'vendor-libs';
          }
        }
      }
    }
  }
});
