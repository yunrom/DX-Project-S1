// site/class202_site.html 이 불러오는 CSS·JS를 전부 안에 넣어 HTML 파일 하나로 만든다.
// 받은 사람이 파일 하나만 열어도 사이트가 동작한다. (사진은 Unsplash 주소라 인터넷 연결 필요)
// 실행: node tools/build_single.js  → 프로젝트 폴더에 더클래스202_사이트.html 생성
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const siteDir = path.join(root, 'site');
const entry = path.join(siteDir, 'class202_site.html');
const out = path.join(root, '더클래스202_사이트.html');

const read = (rel) => fs.readFileSync(path.join(siteDir, rel), 'utf8');

let html = fs.readFileSync(entry, 'utf8');

// 웹폰트(https://...) 링크는 그대로 두고, 사이트 안의 CSS만 넣는다
html = html.replace(/<link rel="stylesheet" href="(?!https?:)([^"]+)">/g, (_, href) =>
  `<style>\n${read(href).replace(/<\/style/gi, '<\\/style')}\n</style>`);

// 콜라주 장식(js/decor.js)이 불러오는 img/decor/*.svg 도 data: 주소로 넣는다
const decorDir = path.join(siteDir, 'img', 'decor');
const decorMap = {};
if (fs.existsSync(decorDir)) {
  for (const f of fs.readdirSync(decorDir).filter(f => f.endsWith('.svg'))) {
    decorMap[f.replace(/\.svg$/, '')] = 'data:image/svg+xml;base64,' +
      fs.readFileSync(path.join(decorDir, f)).toString('base64');
  }
}
const readScript = (src) => {
  let js = read(src);
  if (src === 'js/decor.js') {
    const from = 'DIR + it.img + ".svg"';
    if (!js.includes(from)) throw new Error('decor.js 에서 그림 주소 부분을 찾지 못했습니다');
    js = `window.__DECOR_SVG__ = ${JSON.stringify(decorMap)};\n` +
      js.replace(from, 'window.__DECOR_SVG__[it.img]');
  }
  return js;
};

html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) =>
  `<script>\n${readScript(src).replace(/<\/script/gi, '<\\/script')}\n</script>`);

const left = html.match(/(?:src|href)="(?!https?:|#|data:)[^"]+\.(?:js|css)"/g);
if (left) throw new Error('합치지 못한 파일: ' + left.join(', '));

fs.writeFileSync(out, html);
console.log(`완료: ${out} (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);
