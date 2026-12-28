/*!
 * 앱 전시회 — 빌드 설정
 * © 2026 티쳐무 · 모든 권리 보유.
 */
import fs from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const BANNER = `/*!
 * 앱 전시회 — © 2026 티쳐무 · 모든 권리 보유. 전시한 작품의 권리는 만든 학생에게 있습니다.
 * 학교 수업 목적으로만 이용해 주세요. 무단 배포 및 상업적 이용을 금합니다.
 */`;
const ALL = 'works/works.all.json'; // 선생님 컴퓨터에만 있는 파일

export default defineConfig(({ command, mode }) => {
  // 선생님용: npm start(개발 서버)와 npm run build:teacher. 그 밖의 빌드는 언제나 공개용이다.
  const teacher = mode === 'teacher' || (command === 'serve' && mode !== 'public' && fs.existsSync(ALL));
  return {
    base: './',
    publicDir: teacher ? 'works/site' : 'public',
    server: { host: '127.0.0.1', port: 5546 }, // 동의 전 작품이 보이므로 다른 컴퓨터에서는 열리지 않게 한다
    plugins: [
      {
        name: 'works',
        resolveId: id => (id === 'virtual:works' ? '\0works' : null),
        load: id => (id === '\0works' ? `export default { teacher: ${teacher}, works: ${fs.readFileSync(teacher ? ALL : 'src/data/works.public.json', 'utf8')} };` : null),
      },
      viteSingleFile(),
    ],
    build: {
      outDir: teacher ? '선생님-미리보기' : 'dist',
      assetsInlineLimit: (file) => !/\.webp$/.test(file), // 작품 그림은 shots/ 폴더에 따로 둔다
      cssCodeSplit: false,
      // ⚠ Vite 8 에서는 banner 가 압축에서 지워진다 → postBanner. 확인은 배너의 둘째 줄로 한다
      rollupOptions: { output: { postBanner: BANNER } },
    },
    esbuild: { legalComments: 'inline' },
  };
});
