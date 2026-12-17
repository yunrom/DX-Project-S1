/* 콜라주 장식 레이어 — 화면별로 일러스트 오브젝트를 콘텐츠 '아래'에 깐다.
 * 순수 장식: alt="" · aria-hidden · pointer-events:none · lazy loading · width/height 지정.
 * 기능 코드(app.js / pass.js)는 건드리지 않고 #app 의 DOM 변화만 지켜본다.
 *
 * 규칙 형식: { route, sel, items: [{ img, w, x, y, rot, side, mobile }] }
 *  - route : 해시 첫 단어 ("" = 홈). "*" 는 모든 화면.
 *  - sel   : 장식을 붙일 요소(그 요소 기준으로 배치). 없으면 건너뜀.
 *  - x / y : CSS left·right·top·bottom 값 객체.
 *  - side  : true 면 좌우 여백(gutter)에 놓이는 것 → 여백이 충분한 넓은 화면(≥1360px)에서만.
 *  - mobile: ≤768px 에서 쓸 축소 위치. 없으면 모바일에서 숨김.
 */
(function () {
  "use strict";
  const DIR = "img/decor/";
  const S = { // 원본 비율 (width/height)
    "folder-plant": [800, 700], "frame-empty": [800, 1000], "paper-crumpled": [600, 600],
    "ceramic-cup": [500, 500], "whisk": [700, 300], "flower-sprig": [400, 800], "pencil": [900, 150],
    "tape": [300, 100], "paperclip": [200, 300],
  };

  const RULES = [
    // ---------- 홈 ----------
    { route: "", sel: ".hero", items: [
      { img: "pencil", w: 260, x: { left: "0" }, y: { top: "-4px" }, rot: -3, mobile: { w: 170, x: { right: "8px" }, y: { top: "-14px" }, rot: -2 } },
    ] },
    { route: "", sel: "#app > section.section.container:nth-of-type(2)", items: [
      { img: "ceramic-cup", w: 86, x: { right: "-108px" }, y: { top: "40px" }, rot: 5, side: true },
    ] },
    { route: "", sel: "#app section.section.container:has(.quiz-banner) .section-head", items: [   // 포인트 2: 식물이 자란 폴더
      { img: "folder-plant", w: 150, x: { left: "380px" }, y: { top: "-48px" }, rot: 3, mobile: { w: 104, x: { right: "0" }, y: { top: "-60px" }, rot: 3 } },
    ] },
    { route: "", sel: "#app section.section.container:has(.chips)", items: [
      { img: "whisk", w: 220, x: { right: "-20px" }, y: { top: "28px" }, rot: -7 },
    ] },

    // ---------- 목록 ----------
    { route: "classes", sel: ".list-top", items: [
      { img: "paperclip", w: 40, x: { left: "-46px" }, y: { top: "-6px" }, rot: 8, side: true },
    ] },
    { route: "classes", sel: ".list-layout", items: [
      { img: "pencil", w: 220, x: { right: "-170px" }, y: { top: "120px" }, rot: 80, side: true },
    ] },

    // ---------- 상세 ----------
    { route: "class", sel: ".detail-layout", items: [
      { img: "paper-crumpled", w: 110, x: { left: "-128px" }, y: { top: "520px" }, rot: -5, side: true },
    ] },

    // ---------- 결제 · 완료 ----------
    { route: "checkout", sel: ".checkout-layout", items: [
      { img: "paperclip", w: 44, x: { right: "-58px" }, y: { top: "-10px" }, rot: -10, side: true },
    ] },
    { route: "done", sel: ".done", items: [
      { img: "flower-sprig", w: 90, x: { left: "-150px" }, y: { top: "0" }, rot: -6, side: true },
      { img: "frame-empty", w: 130, x: { right: "-170px" }, y: { top: "40px" }, rot: 5, side: true },
    ] },

    // ---------- 마이페이지 ----------
    { route: "my", sel: "#app > .container", items: [
      { img: "ceramic-cup", w: 86, x: { right: "-104px" }, y: { top: "30px" }, rot: 6, side: true },
      { img: "paperclip", w: 36, x: { left: "-60px" }, y: { top: "34px" }, rot: -8, side: true },
    ] },

    // ---------- 패스 ----------
    { route: "pass", sel: ".pass-hero", items: [   // 포인트: 식물이 자란 폴더
      { img: "folder-plant", w: 130, x: { left: "380px" }, y: { bottom: "18px" }, rot: -3, mobile: { w: 120, x: { right: "6px" }, y: { top: "-50px" }, rot: 3 } },
      { img: "pencil", w: 240, x: { right: "-150px" }, y: { top: "60px" }, rot: 76, side: true },
    ] },
    { route: "pass-checkout", sel: ".checkout-layout", items: [
      { img: "paperclip", w: 44, x: { right: "-58px" }, y: { top: "-10px" }, rot: -10, side: true },
    ] },

    // ---------- 취미유형 검사 ----------
    { route: "quiz", sel: ".quiz-card", items: [
      { img: "tape", w: 110, x: { left: "50%" }, y: { top: "-20px" }, rot: -3, mobile: { w: 80, x: { left: "44%" }, y: { top: "-16px" }, rot: -3 } },
    ] },

    // ---------- 관리자: 데이터 화면이라 최소한만 ----------
    { route: "admin", sel: ".admin-head", items: [
      { img: "paperclip", w: 36, x: { left: "-56px" }, y: { top: "-10px" }, rot: 12, side: true },
      { img: "tape", w: 100, x: { right: "-10px" }, y: { top: "-34px" }, rot: 4 },
    ] },
  ];

  const route = () => ((location.hash.replace(/^#\/?/, "").split(/[/?]/)[0]) || "");
  const mq = q => window.matchMedia(q).matches;

  function place(host, it) {
    const mobile = mq("(max-width: 768px)");
    let spec = it;
    if (mobile) { if (!it.mobile) return; spec = { ...it, ...it.mobile }; }
    else if (it.side && !mq("(min-width: 1360px)")) return;
    const [ow, oh] = S[it.img];
    const w = spec.w, h = Math.round(w * oh / ow);
    const im = new Image(w, h);
    im.src = DIR + it.img + ".svg";
    im.alt = ""; im.loading = "lazy"; im.decoding = "async";
    im.className = "decor";
    im.setAttribute("aria-hidden", "true");
    im.draggable = false;
    Object.assign(im.style, spec.x, spec.y, { width: w + "px", height: h + "px", transform: `rotate(${spec.rot || 0}deg)` });
    host.querySelector(":scope > .decor-layer").appendChild(im);
    const show = () => requestAnimationFrame(() => im.classList.add("in"));   // 불러온 뒤 천천히 나타남
    if (im.complete && im.naturalWidth) show(); else im.addEventListener("load", show, { once: true });
  }

  function apply() {
    document.querySelectorAll(".decor-layer").forEach(l => { l.parentElement.classList.remove("decor-host"); l.remove(); });
    const r = route();
    RULES.filter(x => x.route === r || x.route === "*").forEach(rule => {
      let host; try { host = document.querySelector(rule.sel); } catch { return; }
      if (!host) return;
      if (!host.querySelector(":scope > .decor-layer")) {
        host.classList.add("decor-host");
        const layer = document.createElement("div");
        layer.className = "decor-layer"; layer.setAttribute("aria-hidden", "true");
        host.prepend(layer);
      }
      rule.items.forEach(it => place(host, it));
    });
  }

  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(apply); };
  document.addEventListener("DOMContentLoaded", () => {
    const app = document.getElementById("app");
    // 화면을 새로 그릴 때(#app 의 자식이 바뀔 때)만 다시 붙인다
    new MutationObserver(muts => { if (muts.some(m => m.target === app)) schedule(); }).observe(app, { childList: true });
    schedule();
  });
  // 창 크기가 바뀌어도 화면 구간(모바일 / 보통 / 넓은 화면)이 달라질 때만 다시 배치한다
  const tier = () => mq("(max-width: 768px)") ? "m" : mq("(min-width: 1360px)") ? "w" : "d";
  let lastTier = tier(), rt = 0;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => { const t = tier(); if (t !== lastTier) { lastTier = t; schedule(); } }, 250);
  });
})();
