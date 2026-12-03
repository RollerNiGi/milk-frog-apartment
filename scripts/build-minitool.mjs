import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'dist-minitool');
const assetsDir = path.join(outDir, 'assets');
const postersOutDir = path.join(outDir, 'posters');
const zipPath = path.join(rootDir, 'milk-frog-apartment.zip');

// 清理输出目录
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });
fs.mkdirSync(postersOutDir, { recursive: true });

// 1. 构建核心主包（经典 IIFE 脚本，目标 ES2017 / Chrome 61，零 ES Module / 零 import()）
await esbuild.build({
  entryPoints: [path.join(rootDir, 'src/main.js')],
  outfile: path.join(assetsDir, 'app.js'),
  bundle: true,
  format: 'iife',
  target: ['es2017', 'chrome61'],
  minify: true,
  sourcemap: false,
  define: {
    __MINITOOL_CLASSIC__: 'true',
  },
});

// 2. 分区域独立构建为按需加载的经典 IIFE 脚本（共享主包 THREE 与 toonFactory，避免重复打入）
const sharedRuntimePlugin = {
  name: 'milkfrog-shared-runtime',
  setup(build) {
    build.onResolve({ filter: /^three$/ }, () => ({
      path: 'three',
      namespace: 'milkfrog-global',
    }));
    build.onResolve({ filter: /toonFactory\.js$/ }, () => ({
      path: 'toonFactory',
      namespace: 'milkfrog-global',
    }));
    build.onLoad({ filter: /.*/, namespace: 'milkfrog-global' }, (args) => {
      if (args.path === 'three') {
        return { contents: 'module.exports = window.__MILKFROG_RUNTIME__.THREE;' };
      }
      if (args.path === 'toonFactory') {
        return { contents: 'module.exports = window.__MILKFROG_RUNTIME__.toonFactory;' };
      }
      return null;
    });
  },
};

const zones = [
  { id: 'hallway', entry: 'src/zones/HallwayZone.js', out: 'zone-hallway.js' },
  { id: 'myRoom', entry: 'src/zones/MyRoomZone.js', out: 'zone-myRoom.js' },
  { id: 'room202', entry: 'src/zones/Room202Zone.js', out: 'zone-room202.js' },
  { id: 'room203', entry: 'src/zones/Room203Zone.js', out: 'zone-room203.js' },
  { id: 'room206', entry: 'src/zones/Room206Zone.js', out: 'zone-room206.js' },
  { id: 'room208', entry: 'src/zones/Room208Zone.js', out: 'zone-room208.js' },
  { id: 'balcony', entry: 'src/zones/BalconyZone.js', out: 'zone-balcony.js' },
  { id: 'lobby1F', entry: 'src/zones/Lobby1FZone.js', out: 'zone-lobby1F.js' },
  { id: 'outdoor', entry: 'src/zones/OutdoorBeachZone.js', out: 'zone-outdoor.js' },
  { id: 'room101', entry: 'src/zones/Room101Zone.js', out: 'zone-room101.js' },
  { id: 'balcony101', entry: 'src/zones/Balcony101Zone.js', out: 'zone-balcony101.js' },
  { id: 'gym1F', entry: 'src/zones/Gym1FZone.js', out: 'zone-gym1F.js' },
  { id: 'security1F', entry: 'src/zones/Security1FZone.js', out: 'zone-security1F.js' },
  { id: 'basementB1', entry: 'src/zones/BasementB1Zone.js', out: 'zone-basementB1.js' },
  { id: 'hallway3F', entry: 'src/zones/Hallway3FZone.js', out: 'zone-hallway3F.js' },
  { id: 'room301', entry: 'src/zones/Room301Zone.js', out: 'zone-room301.js' },
  { id: 'room302', entry: 'src/zones/Room302Zone.js', out: 'zone-room302.js' },
  { id: 'room303', entry: 'src/zones/Room303Zone.js', out: 'zone-room303.js' },
  { id: 'room304', entry: 'src/zones/Room304Zone.js', out: 'zone-room304.js' },
  { id: 'closet304', entry: 'src/zones/Closet304Zone.js', out: 'zone-closet304.js' },
  { id: 'room305', entry: 'src/zones/Room305Zone.js', out: 'zone-room305.js' },
  { id: 'balcony305', entry: 'src/zones/Balcony305Zone.js', out: 'zone-balcony305.js' },
  { id: 'room306', entry: 'src/zones/Room306Zone.js', out: 'zone-room306.js' },
  { id: 'hallway4F', entry: 'src/zones/Hallway4FZone.js', out: 'zone-hallway4F.js' },
  { id: 'room402', entry: 'src/zones/Room402Zone.js', out: 'zone-room402.js' },
  { id: 'room404', entry: 'src/zones/Room404Zone.js', out: 'zone-room404.js' },
  { id: 'room405', entry: 'src/zones/Room405Zone.js', out: 'zone-room405.js' },
  { id: 'room406', entry: 'src/zones/Room406Zone.js', out: 'zone-room406.js' },
  { id: 'vacant3F', entry: 'src/zones/VacantRoom3FZone.js', out: 'zone-vacant3F.js' },
];

for (const zone of zones) {
  await esbuild.build({
    entryPoints: [path.join(rootDir, zone.entry)],
    outfile: path.join(assetsDir, zone.out),
    bundle: true,
    format: 'iife',
    globalName: '__MF_ZONE_EXPORT__',
    footer: {
      js: `window.__MILKFROG_ZONES__=window.__MILKFROG_ZONES__||{};window.__MILKFROG_ZONES__[${JSON.stringify(zone.id)}]=__MF_ZONE_EXPORT__.default;`,
    },
    target: ['es2017', 'chrome61'],
    minify: true,
    sourcemap: false,
    plugins: [sharedRuntimePlugin],
  });
}

// 3. 构建 CSS（保持 Chrome 61 兼容，不把兼容写法合并为不兼容现代语法）
await esbuild.build({
  entryPoints: [path.join(rootDir, 'src/style.css')],
  outfile: path.join(assetsDir, 'style.css'),
  bundle: true,
  minify: true,
  sourcemap: false,
  target: ['chrome61'],
});

// 4. 复制静态海报图片（排除隐藏文件）
const postersSrcDir = path.join(rootDir, 'public/posters');
for (const file of fs.readdirSync(postersSrcDir)) {
  if (file.startsWith('.')) continue;
  fs.copyFileSync(path.join(postersSrcDir, file), path.join(postersOutDir, file));
}

// 5. 生成离线小工具入口 index.html（全部相对路径 + 经典 defer 脚本）
let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
html = html.replace(
  /<link\s+rel="stylesheet"\s+href="\/src\/style\.css"\s*\/>/,
  '<link rel="stylesheet" href="./assets/style.css" />'
);
html = html.replace(
  /<script\s+type="module"\s+src="\/src\/main\.js"><\/script>/,
  '<script defer src="./assets/app.js"></script>'
);
fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');

// 6. 进入 dist-minitool 根目录打包内容（确保 index.html 直接位于 zip 根）
fs.rmSync(zipPath, { force: true });
execFileSync('zip', ['-r', '-q', zipPath, '.', '-x', '*.DS_Store', '*__MACOSX*'], {
  cwd: outDir,
  stdio: 'inherit',
});

const stat = fs.statSync(zipPath);
console.log(`Built minitool zip: ${zipPath} (${(stat.size / 1024).toFixed(1)} KiB)`);
