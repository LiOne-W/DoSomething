// node tests/build-local.mjs — compile the game page, without Taro CLI, network or a server.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join, posix } from 'node:path'

const root = dirname(import.meta.dirname)
const src = join(root, 'mojuan-xiuxian', 'src')
const output = join(root, '本地试玩', '墨卷修仙录.html')
const read = path => readFileSync(path, 'utf8')
const require = createRequire(join(src, 'app.ts'))
const installed = join(homedir(), 'AppData/Local/Programs/aura-client/next')
const ts = require(require.resolve('typescript', { paths: [src, import.meta.dirname, installed] }))

// Prefer the project's own React 18 UMD pair. For this offline workstation, a local
// MIT React + ReactDOM + scheduler production bundle is also available. Never fetch it.
function reactRuntime() {
  try {
    const umd = name => join(dirname(require.resolve(name)), 'umd', name + '.production.min.js')
    return read(umd('react')) + '\n' + read(umd('react-dom'))
  } catch (error) {
    if (!['ENOENT', 'MODULE_NOT_FOUND'].includes(error.code)) throw error
  }
  const bundle = read(process.env.MOJUAN_REACT_BUNDLE || join(installed, 'public/vendor/react-bundle.js'))
  const digest = createHash('sha256').update(bundle).digest('hex')
  if (digest !== 'f162c4533adee2c73d1efb2a4ae6e5d79ea14652478beb4a363d0d525c6ae48a')
    throw new Error('可选 React 19.2.4 运行库版本不匹配，请改用项目的 React 18 和 ReactDOM 18。')
  return bundle + '\nwindow.React=window.__perfReact.React; window.ReactDOM=window.__perfReact;'
}

// The last art review uses the summit animation sheets, cloud courtyard, painted
// deck portraits and v4 manual icons. Fail closed on a new, unmapped asset.
const art = {
  'c93e1df5dbb1': '山海绢本/silk-valley',
  '653293e1cb2e': '叠牌选道/半厚涂设色/ink-sword',
  '3549d89122b8': '叠牌选道/半厚涂设色/ink-poison',
  '3bb25db2a41d': '叠牌选道/半厚涂设色/ink-corpse',
  '3e0816141e76': '山海异兽/shanhai-base',
  'f6edb6749248': '山海异兽/shanhai-portraits',
  '10003529d988': '山海卷轴/mountain-leaf',
  'f00c75a88298': '山海舆图/map-paper',
  '382058275794': '山海舆图/map-landmarks',
  '7632705580b6': '山海异兽/shanhai-beasts',
  'f1b271ec213a': '凌空斗法/游戏素材/mist',
  '5c9ebbab7dc2': '凌空斗法/游戏素材/nether',
  'b73b76e7141b': '剑锋与法宝/treasure',
  '140843d3aaa3': 'UI半厚涂设色/manuals-v4',
  'a84913ba9941': '山门斗法/summit-sword',
  '238b60301b4d': '山门斗法/summit-poison',
  '42c5a498b87d': '山门斗法/summit-corpse',
}

const styles = new Map()
const fonts = {c393f6fa6750: 'mojuan-title', c4b78eeb8540: 'mojuan-script'}
function addStyles(id) {
  // SDK/Tailwind utilities used on this page are provided by local-preview.css.
  const css = read(join(src, id)).replace(/^@import "(?:weapp-tailwindcss|@open-dy\/vibecoding-sdk-taro\/ui\/tailwind.css)";\s*/gm, '')
  const local = css.replace(/https:\/\/[^"'\s]+\/([a-f0-9]{12})\.woff2/g, (_, key) => {
    if (!fonts[key]) throw new Error('未处理的字体 ' + key)
    const bytes = readFileSync(join(root, '墨卷修仙录-美术与验收', '山海卷轴', fonts[key] + '.woff2'))
    return 'data:font/woff2;base64,' + bytes.toString('base64')
  })
  if (/@import|https?:\/\//.test(local)) throw new Error('未处理的外部样式 ' + id)
  styles.set(id, local.replaceAll('@media (min-aspect-ratio:', '@container game (min-aspect-ratio:'))
}
addStyles('app.css')

const modules = new Map()
const runtimeModules = ['react', '@tarojs/components', '@tarojs/taro']
function compile(id) {
  if (modules.has(id)) return
  if (id.startsWith('../')) throw new Error('预览仅允许 src 内的页面依赖')
  const file = [id, id + '.tsx', id + '.ts', id + '/index.ts'].find(x => /\.tsx?$/.test(x) && existsSync(join(src, x)))
  if (!file) throw new Error('未找到页面依赖 ' + id)
  modules.set(id, null)
  const result = ts.transpileModule(read(join(src, file)), {
    fileName: file, reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.React, removeComments: true,
    },
  })
  if (result.diagnostics.length) {
    throw new Error(file + '\n' + result.diagnostics.map(x => ts.flattenDiagnosticMessageText(x.messageText, '\n')).join('\n'))
  }
  const code = result.outputText.replace(/require\(["']([^"']+)["']\)/g, (call, spec) => {
    if (runtimeModules.includes(spec)) return call
    if (!spec.startsWith('.') && !spec.startsWith('@/')) throw new Error('未支持的依赖 ' + spec)
    const dep = spec.startsWith('@/') ? spec.slice(2) : posix.join(posix.dirname(id), spec)
    if (dep.endsWith('.css')) {
      addStyles(dep)
      return 'void 0'
    }
    compile(dep)
    return 'require(' + JSON.stringify(dep) + ')'
  }).replace(/https:\/\/[^"'\s]+\/([a-f0-9]{12})\.webp/g, (_, key) => {
    if (!art[key]) throw new Error('缺少离线素材 ' + key)
    const bytes = readFileSync(join(root, '墨卷修仙录-美术与验收', art[key] + '.webp'))
    return 'data:image/webp;base64,' + bytes.toString('base64')
  })
  if (/https?:\/\//.test(code)) throw new Error('页面存在未处理的外部链接 ' + file)
  modules.set(id, JSON.stringify(id) + ': function(exports, require) {\n' + code + '\n}')
}
compile('pages/index/index')

const css = [read(join(import.meta.dirname, 'local-preview.css')), ...styles.values()].join('\n')
const licenses = ['OFL-MaShanZheng.txt', 'OFL-WenKai.txt'].map(file => read(join(src, '..', file))).join('\n')
const js = `(() => {
${read(join(import.meta.dirname, 'local-preview.js'))}
const modules = {
${[...modules.values()].join(',\n')}
}
const cache = { react: React, '@tarojs/components': components, '@tarojs/taro': taro }
function require(id) {
  if (!(id in cache)) modules[id](cache[id] = {}, require)
  return cache[id]
}
ReactDOM.createRoot(document.getElementById('game')).render(React.createElement(require('pages/index/index').default))
})()`

const script = code => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>'
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>墨卷修仙录 · 本地试玩</title>
<style>${css}</style>
</head>
<body>
<main id="game" aria-label="墨卷修仙录"></main>
<noscript>请在支持 JavaScript 的浏览器中打开本地试玩。</noscript>
<!--
React, ReactDOM and scheduler
MIT License
Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
${licenses}
-->
${script(reactRuntime())}
${script(js)}
</body></html>`
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, html)
console.log(`已生成 ${output}，${modules.size} 个源码模块，${styles.size} 份样式，${(Buffer.byteLength(html) / 1048576).toFixed(2)} MiB。`)
