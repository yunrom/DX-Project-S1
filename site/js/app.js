/* 더클래스202 프로토타입 — 해시 라우팅 기반 단일 페이지 앱
 * 화면: 홈(#/) · 클래스 목록(#/classes) · 상세(#/class/:id) · 결제(#/checkout) · 완료(#/done/:id) · 마이페이지(#/my)
 * 2단계(카테고리 패스 등) 기능은 ROUTES 에 화면을 추가하고 Store 를 확장하는 방식으로 붙인다.
 */
(function () {
  "use strict";

  // ===================== 데이터 =====================
  const META = window.T202_META;
  const CLASSES = window.T202_CLASSES;
  const SESSIONS = window.T202_SESSIONS;   // { classId: [{id,d,w,t,cap,bk,wait}] }
  const REVIEWS = window.T202_REVIEWS;     // { classId: [{d,r,u,t}] }
  const TODAY = META.today;
  const BY_ID = Object.fromEntries(CLASSES.map(c => [c.id, c]));

  const PHOTOS = window.T202_PHOTOS;       // { 유형: [{u,a}] }
  // ph: 카테고리 대표 사진으로 쓸 클래스 유형
  const CATS = {
    "베이킹_디저트":   { label: "베이킹·디저트",   ph: "레터링케이크" },
    "쿠킹_음료":       { label: "쿠킹·음료",       ph: "파스타" },
    "공예_DIY":        { label: "공예·DIY",        ph: "도자기 물레" },
    "플라워_가드닝":   { label: "플라워·가드닝",   ph: "꽃다발" },
    "드로잉_미술":     { label: "드로잉·미술",     ph: "수채화" },
    "뷰티_퍼스널컬러": { label: "뷰티·퍼스널컬러", ph: "메이크업 원포인트" },
    "음악_댄스":       { label: "음악·댄스",       ph: "드럼 체험" },
    "액티비티_스포츠": { label: "액티비티·스포츠", ph: "서핑" },
  };
  const BANNERS = [
    { ph: ["레터링케이크", 1], kicker: "연말 시즌 추천", title: "올해 마지막 케이크는<br>직접 만들어 볼까요?", desc: "레터링·디저트 클래스 모아보기", href: "#/classes?cat=베이킹_디저트" },
    { ph: ["도자기 물레", 1], kicker: "공예·DIY", title: "흙을 만지는 두 시간,<br>나만의 그릇 하나", desc: "도자기·가죽·캔들 원데이", href: "#/classes?cat=공예_DIY" },
    { ph: ["_hero", 0], kicker: "이번 주 바로 예약", title: "주말이 비어 있다면<br>지금 남은 자리부터", desc: "예약 가능한 회차만 모아 보기", href: "#/classes?avail=1&sort=soon" },
  ];
  const REGIONS = {
    "서울_성수": "서울 성수", "서울_강남": "서울 강남", "서울_홍대": "서울 홍대", "서울_기타": "서울 기타",
    "경기_인천": "경기·인천", "부산": "부산", "제주": "제주", "기타지방": "기타 지방",
  };
  const STEPS = {
    "베이킹_디저트": ["재료와 도구 소개, 오늘의 레시피 설명", "반죽·필링 만들기 실습", "굽기 · 장식으로 나만의 디저트 완성", "예쁘게 포장해서 가져가기"],
    "쿠킹_음료": ["재료 손질과 기본 노하우", "선생님 시연 보며 함께 만들기", "완성된 요리·음료 시식", "레시피 카드 받아 집에서도 복습"],
    "공예_DIY": ["재료 고르기와 디자인 정하기", "기본 기법 배우며 만들기", "마감·디테일 작업", "완성품 포장해서 가져가기"],
    "플라워_가드닝": ["오늘의 꽃·식물 소개와 컨디셔닝", "구도 잡기와 기본 테크닉", "나만의 작품 완성", "관리 방법 안내 후 포장"],
    "드로잉_미술": ["재료와 기본 표현법 익히기", "선생님과 함께 스케치", "채색·완성", "작품 촬영과 피드백"],
    "뷰티_퍼스널컬러": ["사전 설문과 상담", "진단·실습 진행", "1:1 맞춤 피드백", "결과 리포트 제공"],
    "음악_댄스": ["워밍업과 기본기", "파트별 연습", "한 곡 완성해 보기", "영상 촬영으로 마무리"],
    "액티비티_스포츠": ["안전 교육과 장비 착용", "기본 동작 익히기", "실전 체험", "기념 사진 촬영"],
  };

  // 클래스 소개 두 번째 문단: 결과물을 가져가는 종류와 체험형을 나눠 쓴다
  const PREP = {
    "베이킹_디저트": "재료와 도구는 모두 준비되어 있으니 몸만 오시면 됩니다. 완성한 디저트는 포장해서 가져가실 수 있어요.",
    "공예_DIY": "재료와 도구는 모두 준비되어 있으니 몸만 오시면 됩니다. 완성한 작품은 포장해서 가져가실 수 있어요.",
    "플라워_가드닝": "꽃과 도구는 모두 준비되어 있으니 몸만 오시면 됩니다. 완성한 작품은 포장해서 가져가실 수 있어요.",
    "드로잉_미술": "재료와 도구는 모두 준비되어 있으니 몸만 오시면 됩니다. 완성한 그림은 그대로 가져가실 수 있어요.",
    "쿠킹_음료": "재료와 도구는 모두 준비되어 있으니 몸만 오시면 됩니다. 완성한 요리는 함께 맛보고, 남은 건 포장해 드려요.",
    "뷰티_퍼스널컬러": "진단 도구는 모두 준비되어 있어요. 화장을 가볍게 하고 오시면 더 정확해요. 결과는 리포트로 받아 가실 수 있어요.",
    "음악_댄스": "악기와 장비는 모두 준비되어 있으니 편한 복장으로 오세요. 마지막에 영상으로 남겨 드려요.",
    "액티비티_스포츠": "장비는 모두 준비되어 있으니 움직이기 편한 복장으로 오세요. 시작 전에 안전 교육을 해 드려요.",
  };

  // ===================== 저장소 =====================
  const Store = {
    // 회원별로 따로 저장: t202_<회원ID 또는 guest>_<키>
    ns() { return `t202_${Auth.user()?.id || "guest"}_`; },
    get(key, fb) { try { return JSON.parse(localStorage.getItem(this.ns() + key)) ?? fb; } catch { return fb; } },
    set(key, v) { localStorage.setItem(this.ns() + key, JSON.stringify(v)); updateBadge(); },
    remove(key) { localStorage.removeItem(this.ns() + key); },
    // 관리자 화면에서 다른 회원의 기록을 읽고 쓸 때
    getFor(uid, key, fb) { try { return JSON.parse(localStorage.getItem(`t202_${uid}_${key}`)) ?? fb; } catch { return fb; } },
    setFor(uid, key, v) { localStorage.setItem(`t202_${uid}_${key}`, JSON.stringify(v)); },
    clearFor(uid) { Object.keys(localStorage).filter(k => k.startsWith(`t202_${uid}_`)).forEach(k => localStorage.removeItem(k)); },
    bookings() { return this.get("bookings", []); },
    wish() { return this.get("wish", []); },
    toggleWish(id) {
      const w = this.wish(); const i = w.indexOf(id);
      i >= 0 ? w.splice(i, 1) : w.unshift(id);
      this.set("wish", w); return i < 0;
    },
    myPeopleFor(sessionId) {
      return this.bookings().filter(b => b.sessionId === sessionId && !["취소", "변경됨"].includes(b.status)).reduce((s, b) => s + b.people, 0);
    },
    // 완주 포인트: [{id, amount, issued, exp, passId, used}] · 한 주문에 5,000P까지 · 5만 원 이상 결제 시
    points() { return this.get("points", []); },
    usablePoints() { return this.points().filter(p => !p.used && p.issued <= TODAY && p.exp >= TODAY); },
    pointsBalance() { return this.usablePoints().reduce((s, p) => s + p.amount, 0); },
    pointsFor(amount) { return amount >= POINT_MIN_PAY ? Math.min(POINT_MAX_PER_ORDER, this.pointsBalance()) : 0; },
    consumePoints(amount, orderId) {
      let left = amount; const all = this.points();
      for (const p of all) {
        if (left <= 0) break;
        if (!p.used && p.issued <= TODAY && p.exp >= TODAY) { p.used = true; p.usedFor = orderId; left -= p.amount; }
      }
      this.set("points", all);
    },
    restorePoints(orderId) { this.set("points", this.points().map(p => p.usedFor === orderId ? { ...p, used: false, usedFor: null } : p)); },
  };
  const POINT_MIN_PAY = 50000, POINT_MAX_PER_ORDER = 5000;

  // ===================== 로그인 (발표용 데모 계정) =====================
  // group: 무작위 비교 실험 배정 결과 (push = 실험 그룹, control = 비교 그룹)
  const DEMO_USERS = [
    { id: "demo-haneul", name: "김하늘", phone: "010-1234-5678", group: "push", firstClass: true,
      desc: "첫 클래스 수강 완료 · 실험 그룹 배정", note: "홈을 열면 취미유형 검사 팝업이 떠요" },
    { id: "demo-doyun", name: "이도윤", phone: "010-2345-6789", group: "control", firstClass: true,
      desc: "첫 클래스 수강 완료 · 비교 그룹 배정", note: "효과 비교를 위해 팝업을 보여 주지 않아요" },
    { id: "demo-seojun", name: "박서준", phone: "010-3456-7890", group: "push", firstClass: false,
      desc: "가입만 한 신규 회원 · 수강 이력 없음", note: "첫 수강 전이라 팝업 대상이 아니에요" },
    { id: "demo-admin", name: "운영자", role: "admin",
      desc: "더클래스202 관리자", note: "운영 지표 · 실험 그룹 관리 · 푸시 발송" },
  ];
  const CUSTOMERS = DEMO_USERS.filter(u => u.role !== "admin");
  const FIRST_CLASS_DATE = "2026-11-28";   // 데모 계정의 첫 수강일 (기준일 17일 전)
  const Auth = {
    user() { try { return JSON.parse(localStorage.getItem("t202_user")); } catch { return null; } },
    login(u) { localStorage.setItem("t202_user", JSON.stringify({ id: u.id, name: u.name, role: u.role || "member" })); this.ensure(u); },
    isAdmin() { return this.user()?.role === "admin"; },
    ensure(u) { if (!Store.getFor(u.id, "seeded", false)) this.seed(u); },
    logout() { localStorage.removeItem("t202_user"); },
    // 데모 계정 기본 데이터: 실험 그룹 배정 + (해당 계정만) 지난달 첫 클래스 수강완료 기록
    seed(u) {
      u = DEMO_USERS.find(d => d.id === u.id) || u;
      const set = (k, v) => Store.setFor(u.id, k, v);
      set("profile", { name: u.name, phone: u.phone || "" });
      if (u.role === "admin") { set("seeded", true); return; }
      set("group", u.group);
      if (u.firstClass) {
        const c = CLASSES.filter(x => x.region === "서울_성수" && x.type === "쿠키").sort((a, b) => b.students - a.students)[0] || CLASSES[0];
        set("bookings", [{ id: "BK-FIRST", classId: c.id, sessionId: "SES-PAST", date: FIRST_CLASS_DATE, time: "11:00", people: 1,
          amount: c.price, pay: "신용·체크카드", createdAt: FIRST_CLASS_DATE, status: "수강완료" }]);
      }
      set("seeded", true);
    },
  };

  // 공통 모달
  function openModal(html, cls = "") {
    closeModal();
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true"><button class="modal-x" aria-label="닫기">×</button>${html}</div>`;
    bg.addEventListener("click", e => { if (e.target === bg || e.target.closest(".modal-x")) closeModal(); });
    document.body.appendChild(bg);
    requestAnimationFrame(() => bg.classList.add("show"));
    return bg;
  }
  function closeModal() { document.querySelector(".modal-bg")?.remove(); }
  // 확인창: 브라우저 confirm() 은 앱 안 브라우저·임베드 화면에서 뜨지 않아 사이트 모달로 대신한다
  function confirmModal(msg, okLabel, onOk) {
    const bg = openModal(`<div class="modal-body"><h2 style="font-size:20px">${esc(msg)}</h2>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:20px">
        <button class="btn btn-ghost btn-sm" data-cm="no">닫기</button><button class="btn btn-dark btn-sm" data-cm="ok">${esc(okLabel)}</button></div></div>`, "modal-sm");
    bg.querySelector('[data-cm="no"]').onclick = closeModal;
    bg.querySelector('[data-cm="ok"]').onclick = () => { closeModal(); onOk(); };
  }

  function openLogin(next) {
    const bg = openModal(`
      <div class="modal-body">
        <small class="muted">발표용 데모 로그인</small>
        <h2>로그인할 회원을 고르세요</h2>
        <div class="login-list">
          ${CUSTOMERS.map(u => `
            <button class="login-item" data-user="${u.id}">
              <span class="avatar">${u.name[0]}</span>
              <span><b>${u.name}</b><small>${u.desc}</small><em>${u.note}</em></span>
            </button>`).join("")}
        </div>
        <div class="login-sep">관리자</div>
        ${DEMO_USERS.filter(u => u.role === "admin").map(u => `
          <button class="login-item admin" data-user="${u.id}">
            <span class="avatar">관</span>
            <span><b>${u.name}</b><small>${u.desc}</small><em>${u.note}</em></span>
          </button>`).join("")}
        <div class="note">실제 서비스에서는 카카오·네이버 계정이나 휴대폰 번호로 로그인해요.</div>
      </div>`, "modal-sm");
    bg.querySelectorAll("[data-user]").forEach(b => b.onclick = () => {
      const u = DEMO_USERS.find(x => x.id === b.dataset.user);
      Auth.logout(); Auth.login(u); closeModal();
      toast(`${u.name}님, 반가워요`);
      // 이미 그 화면이면 hashchange 가 일어나지 않으니 go() 대신 render() 로 다시 그린다 (잠금 화면·헤더 갱신)
      const target = u.role === "admin" ? (location.hash.startsWith("#/admin") ? location.hash : "#/admin") : next;
      if (target && target !== location.hash) go(target); else render();
    });
  }
  // 로그인이 필요한 동작 앞에서 호출: 로그인돼 있으면 true
  function requireLogin(next) {
    if (Auth.user()) return true;
    openLogin(next); return false;
  }
  // 2단계 기능(js/pass.js)이 화면 곳곳에 끼어들 수 있는 연결 지점
  const hooks = {};

  // ===================== 유틸 =====================
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const won = n => n.toLocaleString("ko-KR") + "원";
  const catOf = c => CATS[c.cat] || { label: c.cat, ph: "_hero" };
  // 사진: 같은 유형 안에서도 클래스 번호로 돌려 가며 배정해 카드가 겹치지 않게 한다
  const imgUrl = (p, w) => `${p.u}?w=${w}&q=75&auto=format&fit=crop`;
  const photosOfType = t => PHOTOS[t] || PHOTOS._hero;
  const photoOf = (c, i = 0) => { const l = photosOfType(c.type); return l[(parseInt(c.id.slice(4), 10) + i) % l.length]; };
  const img = (p, w, alt = "") => `<img src="${imgUrl(p, w)}" alt="${esc(alt)}" loading="lazy">`;
  const HEART = `<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.8 1.3-1.7 2.9-2.8 4.9-2.8 3.5 0 5.7 3.4 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>`;
  const regionOf = c => REGIONS[c.region] || c.region;
  const hostName = c => `${c.hostType} ${c.host.replace("HST-", "")}`;
  const fmtDate = (d, withDow) => {
    const [, m, day] = d.split("-").map(Number);
    if (!withDow) return `${m}월 ${day}일`;
    const dow = "일월화수목금토"[new Date(d + "T00:00:00").getDay()];
    return `${m}월 ${day}일 (${dow})`;
  };
  const isWeekend = d => [0, 6].includes(new Date(d + "T00:00:00").getDay());
  const remaining = s => Math.max(0, s.cap - s.bk - Store.myPeopleFor(s.id));
  const openSessions = id => (SESSIONS[id] || []).filter(s => s.d >= TODAY);
  const availSessions = id => openSessions(id).filter(s => remaining(s) > 0);

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.classList.remove("show"); setTimeout(() => { if (!t.classList.contains("show")) t.textContent = ""; }, 500); }, 2200);
  }
  function updateBadge() {
    const n = Store.bookings().filter(b => b.status === "예약확정" && b.date >= TODAY).length;
    const el = $("#myBadge"); if (!el) return;
    el.textContent = n; el.classList.toggle("hidden", n === 0);
  }
  function parseHash() {
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = raw.split("?");
    return { parts: path.split("/").filter(Boolean), q: new URLSearchParams(qs || "") };
  }
  function go(hash) { location.hash = hash; }
  const stars = r => r == null ? "" : `<span class="star">★</span> ${r.toFixed(1)}`;

  // ===================== 컴포넌트 =====================
  function card(c) {
    const av = availSessions(c.id);
    const wished = Store.wish().includes(c.id);
    let tag = "";
    if (av.length && av[0].d <= addDays(TODAY, 6)) tag = `<span class="tag">이번 주 예약 가능</span>`;
    else if (c.recent >= 45) tag = `<span class="tag light">인기</span>`;
    return `
      <a class="card" href="#/class/${c.id}">
        <div class="thumb">
          ${tag}
          <button class="heart ${wished ? "on" : ""}" data-wish="${c.id}" aria-label="찜하기">${HEART}</button>
          ${img(photoOf(c), 480, c.title)}
        </div>
        <div class="meta">${regionOf(c)} · ${catOf(c).label}</div>
        <div class="title">${esc(c.title)}</div>
        <div class="price">${won(c.price)} <small>/ 1인</small></div>
        <div class="sub">${c.rating ? `<span>${stars(c.rating)} (${c.ratingCnt})</span>` : ""}<span>수강생 ${c.students.toLocaleString()}명</span></div>
      </a>`;
  }
  // 날짜는 현지 시간 기준 YYYY-MM-DD (toISOString 은 UTC 라 한국 시간에서 하루가 밀린다)
  const pad2 = n => String(n).padStart(2, "0");
  const ymd = x => `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`;
  function addDays(d, n) {
    const x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + n);
    return ymd(x);
  }
  function section(title, desc, moreHref, items) {
    return `
      <section class="section container">
        <div class="section-head">
          <div><h2>${title}</h2>${desc ? `<p>${desc}</p>` : ""}</div>
          ${moreHref ? `<a class="more" href="${moreHref}">전체 보기 →</a>` : ""}
        </div>
        <div class="card-grid">${items.map(card).join("")}</div>
      </section>`;
  }

  // ===================== 화면: 홈 =====================
  function viewHome() {
    const openCount = CLASSES.reduce((s, c) => s + availSessions(c.id).length, 0);
    const soon = CLASSES.filter(c => availSessions(c.id).length)
      .sort((a, b) => availSessions(a.id)[0].d.localeCompare(availSessions(b.id)[0].d) || b.recent - a.recent).slice(0, 8);
    const popular = [...CLASSES].sort((a, b) => b.recent - a.recent).slice(0, 8);
    const best = CLASSES.filter(c => c.ratingCnt >= 40).sort((a, b) => b.rating - a.rating).slice(0, 8);
    const catCount = k => CLASSES.filter(c => c.cat === k).length;
    const totalStudents = CLASSES.reduce((s, c) => s + c.students, 0);

    return `
      <section class="hero container">
        <div class="banner" id="banner">
          ${BANNERS.map((b, i) => `
            <a class="slide ${i === 0 ? "on" : ""}" href="${b.href}">
              <img src="${imgUrl(photosOfType(b.ph[0])[b.ph[1]], 1600)}" alt="">
              <div class="copy"><small>${b.kicker}</small><h1>${b.title}</h1><p>${b.desc}</p><span class="btn btn-white btn-sm">자세히 보기</span></div>
            </a>`).join("")}
          <div class="banner-ctrl"><button data-b="-1" aria-label="이전">‹</button><span id="bannerNo">1 / ${BANNERS.length}</span><button data-b="1" aria-label="다음">›</button></div>
        </div>
        <div class="stat-strip">
          <div><b>${CLASSES.length}개</b><span>운영 중인 클래스</span></div>
          <div><b>${openCount}개</b><span>지금 예약 가능한 회차</span></div>
          <div><b>${(totalStudents / 10000).toFixed(1)}만 명</b><span>누적 수강생</span></div>
        </div>
      </section>

      <section class="section container">
        <div class="cat-grid">
          ${Object.entries(CATS).map(([k, v]) => `
            <a class="cat-item" href="#/classes?cat=${encodeURIComponent(k)}">
              <div class="circle">${img(photosOfType(v.ph)[0], 200, v.label)}</div><b>${v.label}</b><span>${catCount(k)}개</span>
            </a>`).join("")}
        </div>
      </section>

      ${hooks.homeAfterCats?.() || ""}

      ${section("이번 주 바로 예약 가능", "남은 자리가 있는 가장 가까운 회차 순", "#/classes?avail=1&sort=soon", soon)}
      ${section("요즘 많이 듣는 클래스", "최근 3개월 예약이 많은 순", "#/classes?sort=popular", popular)}
      ${section("후기가 좋은 클래스", "평점 참여 40명 이상 · 평점 높은 순", "#/classes?sort=rating", best)}

      <section class="section container">
        <div class="section-head"><div><h2>지역별로 찾기</h2></div></div>
        <div class="chips">
          ${Object.entries(REGIONS).map(([k, v]) => `<a class="chip" href="#/classes?region=${encodeURIComponent(k)}">${v} <span class="muted">${CLASSES.filter(c => c.region === k).length}</span></a>`).join("")}
        </div>
      </section>`;
  }

  // ===================== 화면: 목록 =====================
  const PRICE = { low: ["5만 원 이하", p => p <= 50000], mid: ["5~8만 원", p => p > 50000 && p <= 80000], high: ["8만 원 초과", p => p > 80000] };
  const SORTS = { popular: "인기순", rating: "평점순", soon: "빠른 일정순", priceAsc: "낮은 가격순", priceDesc: "높은 가격순", new: "최근 입점순" };
  let listLimit = 24;

  function filterClasses(q) {
    const cats = q.get("cat") ? q.get("cat").split(",") : [];
    const regions = q.get("region") ? q.get("region").split(",") : [];
    const prices = q.get("price") ? q.get("price").split(",") : [];
    const avail = q.get("avail") === "1";
    const weekend = q.get("weekend") === "1";
    const kw = (q.get("q") || "").trim().toLowerCase();
    return CLASSES.filter(c => {
      if (cats.length && !cats.includes(c.cat)) return false;
      if (regions.length && !regions.includes(c.region)) return false;
      if (prices.length && !prices.some(p => PRICE[p][1](c.price))) return false;
      if (avail && !availSessions(c.id).length) return false;
      if (weekend && !availSessions(c.id).some(s => isWeekend(s.d))) return false;
      if (kw) {
        const hay = [c.title, catOf(c).label, regionOf(c), c.region, c.hostType].join(" ").toLowerCase();
        if (!kw.split(/\s+/).every(w => hay.includes(w))) return false;
      }
      return true;
    });
  }
  function sortClasses(list, sort) {
    const first = c => (availSessions(c.id)[0] || { d: "9999" }).d;
    const fns = {
      popular: (a, b) => b.recent - a.recent || b.orders - a.orders,
      rating: (a, b) => (b.rating || 0) - (a.rating || 0) || b.ratingCnt - a.ratingCnt,
      soon: (a, b) => first(a).localeCompare(first(b)) || b.recent - a.recent,
      priceAsc: (a, b) => a.price - b.price,
      priceDesc: (a, b) => b.price - a.price,
      new: (a, b) => b.since.localeCompare(a.since),
    };
    return [...list].sort(fns[sort] || fns.popular);
  }

  function viewList({ q }) {
    const all = filterClasses(q);
    const sort = q.get("sort") || "popular";
    const list = sortClasses(all, sort);
    const sel = k => (q.get(k) || "").split(",").filter(Boolean);
    const opt = (key, val, label, cnt) => `
      <label class="filter-opt"><input type="checkbox" data-f="${key}" value="${val}" ${sel(key).includes(val) ? "checked" : ""}> ${label}${cnt != null ? `<span class="cnt">${cnt}</span>` : ""}</label>`;
    const kw = q.get("q");
    const catSel = sel("cat");
    const heading = kw ? `‘${esc(kw)}’ 검색 결과` : catSel.length === 1 ? CATS[catSel[0]]?.label || "전체 클래스" : "전체 클래스";

    return `
      <div class="container list-layout">
        <aside class="filters">
          <div class="filter-group">
            <h4>예약</h4>
            ${opt("avail", "1", "지금 예약 가능한 클래스만")}
            ${opt("weekend", "1", "주말 회차 있음")}
          </div>
          <div class="filter-group"><h4>카테고리</h4>${Object.entries(CATS).map(([k, v]) => opt("cat", k, v.label, CLASSES.filter(c => c.cat === k).length)).join("")}</div>
          <div class="filter-group"><h4>지역</h4>${Object.entries(REGIONS).map(([k, v]) => opt("region", k, v, CLASSES.filter(c => c.region === k).length)).join("")}</div>
          <div class="filter-group"><h4>1인 가격</h4>${Object.entries(PRICE).map(([k, v]) => opt("price", k, v[0])).join("")}</div>
          <div class="filter-group"><button class="btn btn-ghost btn-sm btn-block" id="resetFilters">필터 초기화</button></div>
        </aside>
        <div>
          <div class="list-top">
            <h1>${heading} <span class="muted" style="font-size:16px;font-weight:600">${all.length}개</span></h1>
            <select class="sort" id="sortSel">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}" ${k === sort ? "selected" : ""}>${v}</option>`).join("")}</select>
          </div>
          ${list.length ? `<div class="card-grid">${list.slice(0, listLimit).map(card).join("")}</div>
            ${list.length > listLimit ? `<div style="text-align:center;margin-top:28px"><button class="btn btn-ghost" id="moreBtn">더 보기 (${list.length - listLimit}개 남음)</button></div>` : ""}`
          : `<div class="empty"><p>조건에 맞는 클래스가 없어요.<br>필터를 조정해 보세요.</p></div>`}
        </div>
      </div>`;
  }
  function bindList({ q }) {
    const update = (mutate) => {
      const nq = new URLSearchParams(q); mutate(nq);
      [...nq.keys()].forEach(k => { if (!nq.get(k)) nq.delete(k); });
      listLimit = 24; keepScroll = true;
      go("#/classes" + (nq.toString() ? "?" + nq : ""));
    };
    $$("[data-f]").forEach(inp => inp.addEventListener("change", () => update(nq => {
      const k = inp.dataset.f;
      const cur = (nq.get(k) || "").split(",").filter(Boolean);
      const next = inp.checked ? [...cur, inp.value] : cur.filter(v => v !== inp.value);
      nq.set(k, [...new Set(next)].join(","));
    })));
    $("#sortSel").addEventListener("change", e => update(nq => nq.set("sort", e.target.value)));
    $("#resetFilters").addEventListener("click", () => update(nq => [...nq.keys()].forEach(k => k !== "q" && nq.delete(k))));
    $("#moreBtn")?.addEventListener("click", () => { listLimit += 24; keepScroll = true; render(); });
  }

  // ===================== 화면: 상세 =====================
  let pick = { date: null, sessionId: null, people: 1 };

  function viewDetail({ parts }) {
    const c = BY_ID[parts[1]];
    if (!c) return `<div class="container empty"><p>클래스를 찾을 수 없어요.</p><a class="btn btn-dark" href="#/classes">클래스 둘러보기</a></div>`;
    const cat = catOf(c);
    const reviews = REVIEWS[c.id] || [];
    const similar = CLASSES.filter(x => x.id !== c.id && (x.type === c.type || x.cat === c.cat))
      .sort((a, b) => (b.type === c.type) - (a.type === c.type) || (b.region === c.region) - (a.region === c.region) || b.recent - a.recent).slice(0, 4);
    const wished = Store.wish().includes(c.id);
    const gal = [0, 1, 2].map(i => photoOf(c, i)).filter((p, i, a) => a.indexOf(p) === i);
    const dist = [5, 4, 3, 2, 1].map(n => reviews.filter(r => Math.round(r.r) === n).length);
    const maxD = Math.max(1, ...dist);

    return `
      <div class="container">
        <div class="breadcrumb"><a href="#/">홈</a> › <a href="#/classes?cat=${encodeURIComponent(c.cat)}">${cat.label}</a> › ${esc(c.title)}</div>
        <div class="detail-layout">
          <div>
            <div class="gallery ${gal.length < 3 ? "single" : ""}">
              ${(gal.length < 3 ? gal.slice(0, 1) : gal).map((p, i) => `<img src="${imgUrl(p, i ? 600 : 1200)}" alt="${esc(c.title)}">`).join("")}
            </div>
            <div class="credit">사진: ${[...new Set((gal.length < 3 ? gal.slice(0, 1) : gal).map(p => esc(p.a)))].join(", ")} · Unsplash</div>
            <div class="detail-head">
              <div class="meta">${regionOf(c)} · ${cat.label}</div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
                <h1>${esc(c.title)}</h1>
                <button class="heart dark ${wished ? "on" : ""}" data-wish="${c.id}" style="position:static;flex:none;margin-top:6px" aria-label="찜하기">${HEART}</button>
              </div>
              <div class="rating-line">
                ${c.rating ? `<span>${stars(c.rating)} <span class="muted">(${c.ratingCnt}명 평가)</span></span>` : ""}
                <span>누적 수강생 ${c.students.toLocaleString()}명</span>
              </div>
            </div>
            <div class="info-grid">
              <div><span>소요 시간</span><b>${c.dur >= 60 ? `${Math.floor(c.dur / 60)}시간${c.dur % 60 ? " " + (c.dur % 60) + "분" : ""}` : c.dur + "분"}</b></div>
              <div><span>정원</span><b>최대 ${c.cap}명</b></div>
              <div><span>최소 개설 인원</span><b>${c.min}명</b></div>
              <div><span>호스트 응답</span><b>평균 ${c.hostResp}시간</b></div>
            </div>

            <div class="block">
              <h3>클래스 소개</h3>
              <p>처음이어도 괜찮아요. ${esc(c.type)} 클래스는 ${c.dur}분 동안 소규모(최대 ${c.cap}명)로 진행되어 선생님이 한 분 한 분 꼼꼼히 봐 드려요.</p>
              <p>${PREP[c.cat] || "재료와 도구는 모두 준비되어 있으니 몸만 오시면 됩니다."}</p>
            </div>
            <div class="block">
              <h3>이렇게 진행돼요</h3>
              <ol class="steps">${(STEPS[c.cat] || []).map(s => `<li>${s}</li>`).join("")}</ol>
            </div>
            <div class="block">
              <h3>호스트</h3>
              <div class="host-box">
                <div class="avatar">${c.hostType[0]}</div>
                <div><b>${hostName(c)}</b><div class="muted" style="font-size:13px">${c.since.slice(0, 7).replace("-", "년 ")}월 입점 · 평균 응답 ${c.hostResp}시간</div></div>
              </div>
            </div>
            ${hooks.detailBox?.(c) || ""}
            <div class="block">
              <h3>수강 후기 <span class="muted" style="font-size:15px">${reviews.length}건</span></h3>
              ${reviews.length ? `
                <div class="review-summary">
                  <div><div class="big">${c.rating ? c.rating.toFixed(1) : "-"}</div><div class="muted" style="font-size:12px;margin-top:6px">평점 ${c.ratingCnt}명 참여</div></div>
                  <div class="bars">${dist.map((n, i) => `<div class="bar-row"><span>${5 - i}점</span><div class="bar"><i style="width:${n / maxD * 100}%"></i></div><span>${n}</span></div>`).join("")}</div>
                </div>
                <div id="reviewList">${reviews.slice(0, 5).map(reviewItem).join("")}</div>
                ${reviews.length > 5 ? `<button class="btn btn-ghost btn-block" style="margin-top:14px" id="moreReviews">후기 더 보기</button>` : ""}`
              : `<p class="muted">아직 작성된 후기가 없어요.</p>`}
            </div>
            <div class="block">
              <h3>환불 규정</h3>
              ${parseHash().q.get("pass")
                ? `<p style="font-size:14px">카테고리 패스로 예약하는 회차예요. 패스 구매 후 7일 이내 · 1회차 수강 전에만 패스 전체를 환불할 수 있고, 회차 일정은 수강 3일 전까지 클래스당 1회 바꿀 수 있어요.</p>`
                : `<p style="font-size:14px">수강 3일 전까지 전액 환불 · 2일 전부터 수강 당일까지는 환불이 어렵습니다. 최소 개설 인원(${c.min}명) 미달로 폐강되면 전액 환불됩니다.</p>`}
            </div>
          </div>
          <aside class="book-panel" id="bookPanel"></aside>
        </div>
        ${similar.length ? `<div class="section-head" style="margin-top:12px"><div><h2>비슷한 클래스</h2></div></div><div class="card-grid" style="margin-bottom:40px">${similar.map(card).join("")}</div>` : ""}
      </div>`;
  }
  function reviewItem(r) {
    return `<div class="review"><div class="top"><b>${esc(r.u)}</b>${r.r ? `<span>${stars(r.r)}</span>` : ""}<span>${r.d}</span></div><p>${esc(r.t)}</p></div>`;
  }

  function renderBookPanel(c) {
    const panel = $("#bookPanel"); if (!panel) return;
    if (hooks.bookPanel?.(c, panel)) return;   // 패스로 예약하는 경우 pass.js 가 패널을 그린다
    const sess = openSessions(c.id);
    if (!sess.length) {
      panel.innerHTML = `
        <div class="price-big">${won(c.price)} <small>/ 1인</small></div>
        <h4>일정</h4>
        <div class="no-session">현재 모집 중인 회차가 없어요.<br>새 일정이 열리면 알려 드릴게요.</div>
        <button class="btn btn-dark btn-block" style="margin-top:14px" id="notifyBtn">새 일정 알림 받기</button>`;
      $("#notifyBtn").onclick = () => toast("새 일정이 열리면 앱 알림으로 알려 드릴게요");
      return;
    }
    const dates = [...new Set(sess.map(s => s.d))];
    if (!dates.includes(pick.date)) pick.date = (dates.find(d => sess.some(s => s.d === d && remaining(s) > 0)) || dates[0]);
    const slots = sess.filter(s => s.d === pick.date);
    let cur = slots.find(s => s.id === pick.sessionId);
    if (!cur) { cur = slots.find(s => remaining(s) > 0); pick.sessionId = cur?.id || null; }
    const left = cur ? remaining(cur) : 0;
    pick.people = Math.min(Math.max(1, pick.people), Math.max(1, left));

    panel.innerHTML = `
      <div class="price-big">${won(c.price)} <small>/ 1인</small></div>
      <h4>날짜 선택</h4>
      <div class="date-strip">${dates.map(d => {
        const [, , day] = d.split("-");
        const dow = "일월화수목금토"[new Date(d + "T00:00:00").getDay()];
        return `<button class="date-btn ${isWeekend(d) ? "weekend" : ""} ${d === pick.date ? "on" : ""}" data-date="${d}"><small>${dow}</small><b>${+day}</b></button>`;
      }).join("")}</div>
      <h4>시간 선택 <span class="muted" style="font-weight:500">${fmtDate(pick.date, true)}</span></h4>
      <div class="slot-list">${slots.map(s => {
        const r = remaining(s);
        return `<button class="slot ${s.id === pick.sessionId ? "on" : ""} ${r === 0 ? "full" : ""}" data-sid="${s.id}">
          <div class="left"><b>${s.t}</b><span>${c.dur}분 · 정원 ${s.cap}명</span></div>
          <div class="right ${r > 0 && r <= 2 ? "low" : ""}">${r === 0 ? `마감${s.wait ? ` · 대기 ${s.wait}명` : ""}` : `${r}자리 남음`}</div>
        </button>`;
      }).join("")}</div>
      ${cur ? `
        <h4>인원</h4>
        <div class="stepper"><button id="minus" ${pick.people <= 1 ? "disabled" : ""}>−</button><span>${pick.people}</span><button id="plus" ${pick.people >= left ? "disabled" : ""}>+</button></div>
        <div class="total-row"><span>총 결제 금액</span><b>${won(c.price * pick.people)}</b></div>
        <button class="btn btn-primary btn-block" id="bookBtn">예약하기</button>
        <div class="note">최소 ${c.min}명 이상 모이면 확정돼요. 수강 3일 전까지 무료 취소.</div>`
      : `<div class="total-row"><span>이 날짜는 모두 마감됐어요</span></div>
         <button class="btn btn-dark btn-block" id="waitBtn">대기 신청하기</button>
         <div class="note">자리가 나면 순서대로 알려 드려요.</div>`}`;

    $$("[data-date]", panel).forEach(b => b.onclick = () => { pick.date = b.dataset.date; pick.sessionId = null; renderBookPanel(c); });
    $$("[data-sid]", panel).forEach(b => b.onclick = () => {
      const s = slots.find(x => x.id === b.dataset.sid);
      if (remaining(s) === 0) { toast(`${s.t} 회차는 마감됐어요. 대기 신청이 가능해요`); return; }
      pick.sessionId = s.id; renderBookPanel(c);
    });
    $("#minus", panel)?.addEventListener("click", () => { pick.people--; renderBookPanel(c); });
    $("#plus", panel)?.addEventListener("click", () => { pick.people++; renderBookPanel(c); });
    $("#waitBtn", panel)?.addEventListener("click", () => toast("대기 신청이 완료됐어요. 자리가 나면 알려 드릴게요"));
    $("#bookBtn", panel)?.addEventListener("click", () => {
      if (!requireLogin(location.hash)) return;
      sessionStorage.setItem("t202_draft", JSON.stringify({ classId: c.id, sessionId: pick.sessionId, people: pick.people }));
      go("#/checkout");
    });
  }
  function bindDetail({ parts }) {
    const c = BY_ID[parts[1]]; if (!c) return;
    if (pick.classId !== c.id) pick = { classId: c.id, date: null, sessionId: null, people: 1 };
    renderBookPanel(c);
    let shown = 5;
    $("#moreReviews")?.addEventListener("click", e => {
      const all = REVIEWS[c.id]; shown += 10;
      $("#reviewList").innerHTML = all.slice(0, shown).map(reviewItem).join("");
      if (shown >= all.length) e.target.remove();
    });
  }

  // ===================== 화면: 결제 =====================
  const PAYS = ["신용·체크카드", "카카오페이", "네이버페이", "토스페이"];
  function getDraft() {
    try {
      const d = JSON.parse(sessionStorage.getItem("t202_draft"));
      const c = d && BY_ID[d.classId];
      const s = c && openSessions(c.id).find(x => x.id === d.sessionId);
      return s ? { ...d, c, s } : null;
    } catch { return null; }
  }
  function viewCheckout() {
    const d = getDraft();
    if (!d) return `<div class="container empty"><p>결제할 예약 정보가 없어요.</p><a class="btn btn-dark" href="#/classes">클래스 둘러보기</a></div>`;
    const { c, s, people } = d;
    const prof = Store.get("profile", { name: "", phone: "" });
    return `
      <div class="container">
        <div class="breadcrumb"><a href="#/class/${c.id}">← 클래스로 돌아가기</a></div>
        <h1 style="margin:0 0 4px;font-size:26px">예약 · 결제</h1>
        <div class="checkout-layout">
          <div>
            <div class="panel">
              <h3>예약자 정보</h3>
              <div class="field"><label>이름</label><input id="fName" value="${esc(prof.name)}" placeholder="이름을 입력하세요"></div>
              <div class="field"><label>휴대폰 번호</label><input id="fPhone" value="${esc(prof.phone)}" placeholder="010-0000-0000" inputmode="tel"></div>
              <div class="field"><label>호스트에게 남길 말 (선택)</label><input id="fMemo" placeholder="예: 알레르기가 있어요"></div>
            </div>
            <div class="panel">
              <h3>결제 수단</h3>
              <div class="pay-grid">${PAYS.map((p, i) => `<button class="pay-opt ${i === 0 ? "on" : ""}" data-pay="${p}">${p}</button>`).join("")}</div>
            </div>
            <div class="panel">
              <h3>약관 동의</h3>
              <label class="check"><input type="checkbox" id="agreeAll"> <b>전체 동의</b></label>
              <label class="check"><input type="checkbox" class="agree"> [필수] 환불 규정 확인 (수강 3일 전까지 전액 환불)</label>
              <label class="check"><input type="checkbox" class="agree"> [필수] 개인정보 수집·이용 및 호스트 제공 동의</label>
            </div>
          </div>
          <aside>
            <div class="panel" style="position:sticky;top:92px">
              <div class="mini-class">
                <div class="mini-thumb">${img(photoOf(c), 160)}</div>
                <div><div class="muted" style="font-size:12px">${regionOf(c)}</div><b>${esc(c.title)}</b><div style="font-size:13px;color:var(--ink-2)">${fmtDate(s.d, true)} ${s.t}</div></div>
              </div>
              <div class="summary-row"><span>클래스 금액</span><span>${won(c.price)} × ${people}명</span></div>
              ${pointsRowHtml(c.price * people)}
              <div class="summary-row total"><span>총 결제 금액</span><span id="payTotal">${won(c.price * people)}</span></div>
              <button class="btn btn-primary btn-block" style="margin-top:18px" id="payBtn" disabled>${won(c.price * people)} 결제하기</button>
              <div class="note">프로토타입이라 실제 결제는 이루어지지 않아요.</div>
            </div>
          </aside>
        </div>
      </div>`;
  }
  // 결제 화면 공통: 완주 포인트 사용 행 (일반 클래스 결제·패스 결제에서 함께 사용)
  function pointsRowHtml(amount) {
    const bal = Store.pointsBalance();
    if (!bal) return "";
    const can = Store.pointsFor(amount);
    return can
      ? `<label class="check" style="justify-content:space-between;margin:6px 0"><span><input type="checkbox" id="usePoints"> 완주 포인트 사용 <span class="muted">(보유 ${bal.toLocaleString()}P)</span></span><span id="pointsAmt">0원</span></label>`
      : `<div class="note" style="margin:6px 0">완주 포인트 ${bal.toLocaleString()}P 보유 · ${won(POINT_MIN_PAY)} 이상 결제 시 사용할 수 있어요</div>`;
  }
  function bindPoints(amount, btn) {
    const state = { used: 0 };
    const cb = $("#usePoints");
    const sync = () => {
      state.used = cb?.checked ? Store.pointsFor(amount) : 0;
      if ($("#pointsAmt")) $("#pointsAmt").textContent = state.used ? "−" + won(state.used) : "0원";
      $("#payTotal").textContent = won(amount - state.used);
      btn.textContent = `${won(amount - state.used)} 결제하기`;
    };
    cb?.addEventListener("change", sync);
    return state;
  }

  function bindCheckout() {
    const d = getDraft(); if (!d) return;
    let pay = PAYS[0];
    const btn = $("#payBtn");
    const pts = bindPoints(d.c.price * d.people, btn);
    const agrees = $$(".agree");
    const valid = () => $("#fName").value.trim() && /^01[0-9]-?\d{3,4}-?\d{4}$/.test($("#fPhone").value.trim()) && agrees.every(a => a.checked);
    const refresh = () => { btn.disabled = !valid(); $("#agreeAll").checked = agrees.every(a => a.checked); };
    $$("[data-pay]").forEach(b => b.onclick = () => { pay = b.dataset.pay; $$("[data-pay]").forEach(x => x.classList.toggle("on", x === b)); });
    $("#agreeAll").onchange = e => { agrees.forEach(a => a.checked = e.target.checked); refresh(); };
    agrees.forEach(a => a.onchange = refresh);
    ["#fName", "#fPhone"].forEach(s => $(s).addEventListener("input", refresh));
    refresh();
    btn.onclick = () => {
      if (!valid()) return;
      if (remaining(d.s) < d.people) { toast("방금 자리가 마감됐어요. 다른 회차를 선택해 주세요"); return; }
      const id = "BK-" + Date.now().toString(36).toUpperCase();
      const booking = {
        id, classId: d.c.id, sessionId: d.s.id, date: d.s.d, time: d.s.t, people: d.people,
        amount: d.c.price * d.people - pts.used, pointsUsed: pts.used, pay, name: $("#fName").value.trim(), phone: $("#fPhone").value.trim(),
        memo: $("#fMemo").value.trim(), createdAt: new Date().toISOString(), status: "예약확정",
      };
      if (pts.used) { Store.consumePoints(pts.used, id); hooks.onEvent?.("point_used"); }
      hooks.onEvent?.("class_paid");
      Store.set("profile", { name: booking.name, phone: booking.phone });
      Store.set("bookings", [booking, ...Store.bookings()]);
      sessionStorage.removeItem("t202_draft");
      go("#/done/" + id);
    };
  }

  function viewDone({ parts }) {
    const b = Store.bookings().find(x => x.id === parts[1]);
    if (!b) return `<div class="container empty"><p>예약 정보를 찾을 수 없어요.</p></div>`;
    const c = BY_ID[b.classId];
    return `
      <div class="container done">
        <div class="ico">✓</div>
        <h1>예약이 완료됐어요!</h1>
        <p class="muted">${fmtDate(b.date, true)} ${b.time}, ${esc(c.title)}에서 만나요.</p>
        <div class="panel" style="text-align:left;margin-top:24px">
          <div class="summary-row"><span>예약 번호</span><span>${b.id}</span></div>
          <div class="summary-row"><span>장소</span><span>${regionOf(c)}</span></div>
          <div class="summary-row"><span>인원</span><span>${b.people}명</span></div>
          <div class="summary-row"><span>결제 수단</span><span>${b.pay}</span></div>
          ${b.pointsUsed ? `<div class="summary-row"><span>완주 포인트</span><span>−${won(b.pointsUsed)}</span></div>` : ""}
          <div class="summary-row total"><span>결제 금액</span><span>${won(b.amount)}</span></div>
        </div>
        ${hooks.doneExtra?.(b) || ""}
        <div style="display:flex;gap:8px;justify-content:center;margin-top:8px">
          <a class="btn btn-ghost" href="#/my">예약 내역 보기</a>
          <a class="btn btn-dark" href="#/classes">다른 클래스 둘러보기</a>
        </div>
      </div>`;
  }

  // ===================== 화면: 마이페이지 =====================
  let myTab = "bookings";
  function viewMy({ q }) {
    if (!Auth.user()) return `
      <div class="container empty" style="padding:100px 20px">
        <p>로그인하면 예약 내역과 내 패스, 포인트를 볼 수 있어요.</p>
        <button class="btn btn-dark" data-login>로그인</button>
      </div>`;
    if (q.get("tab")) myTab = q.get("tab");
    const extra = hooks.myTabs?.() || [];   // [{key, label, count, view, bind}]
    const ext = extra.find(t => t.key === myTab);
    const bookings = Store.bookings().filter(b => b.status !== "변경됨");
    const wish = Store.wish().map(id => BY_ID[id]).filter(Boolean);
    const upcoming = bookings.filter(b => b.status === "예약확정" && b.date >= TODAY);
    const past = bookings.filter(b => !(b.status === "예약확정" && b.date >= TODAY));
    const row = b => {
      const c = BY_ID[b.classId];
      const cancellable = b.status === "예약확정" && b.date >= addDays(TODAY, 3);
      return `
        <div class="booking">
          <a href="#/class/${c.id}" class="mini-thumb">${img(photoOf(c), 160)}</a>
          <div class="info"><b>${esc(c.title)}</b><span>${fmtDate(b.date, true)} ${b.time} · ${regionOf(c)} · ${b.people}명 · ${won(b.amount)}</span></div>
          <span class="status ${["취소", "노쇼"].includes(b.status) ? "cancel" : ""}">${b.passId ? "패스 · " : ""}${b.status}</span>
          ${b.status !== "예약확정" ? "" : b.passId ? `<a class="btn btn-ghost btn-sm" href="#/my?tab=pass">내 패스에서 관리</a>`
            : cancellable ? `<button class="btn btn-ghost btn-sm" data-cancel="${b.id}">예약 취소</button>` : `<span class="muted" style="font-size:12px">취소 기한 지남</span>`}
        </div>`;
    };
    const bal = Store.pointsBalance();
    return `
      <div class="container" style="padding:28px 24px 60px">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:20px;gap:12px;flex-wrap:wrap">
          <div><h1 style="margin:0;font-size:26px">${esc(Auth.user().name)}님의 마이페이지</h1>
            <button class="muted" style="font-size:13px;text-decoration:underline;padding:0;margin-top:4px" id="logoutBtn">로그아웃</button></div>
          <div class="muted" style="font-size:14px">완주 포인트 <b style="color:var(--ink);font-size:18px">${bal.toLocaleString()}P</b>${(() => { const soon = Store.points().filter(p => !p.used && p.issued > TODAY).reduce((t, p) => t + p.amount, 0); return soon ? ` <span class="soon-pt">내일 ${soon.toLocaleString()}P 지급 예정</span>` : ""; })()}</div>
        </div>
        <div class="tabs">
          ${extra.map(t => `<button data-tab="${t.key}" class="${myTab === t.key ? "on" : ""}">${t.label} ${t.count || ""}</button>`).join("")}
          <button data-tab="bookings" class="${myTab === "bookings" ? "on" : ""}">예약 내역 ${bookings.length ? bookings.length : ""}</button>
          <button data-tab="wish" class="${myTab === "wish" ? "on" : ""}">찜한 클래스 ${wish.length ? wish.length : ""}</button>
        </div>
        ${ext ? ext.view() : myTab === "bookings" ? (bookings.length ? `
          ${upcoming.length ? `<h3>다가오는 클래스</h3>${upcoming.map(row).join("")}` : ""}
          ${past.length ? `<h3 style="margin-top:28px">지난·취소된 예약</h3>${past.map(row).join("")}` : ""}`
        : `<div class="empty"><p>아직 예약한 클래스가 없어요.</p><a class="btn btn-dark" href="#/classes">클래스 둘러보기</a></div>`)
        : (wish.length ? `<div class="card-grid">${wish.map(card).join("")}</div>`
        : `<div class="empty"><p>마음에 드는 클래스를 찜해 보세요.</p></div>`)}
      </div>`;
  }
  function bindMy() {
    if (!Auth.user()) return;
    $("#logoutBtn").onclick = () => { Auth.logout(); toast("로그아웃했어요"); go("#/"); };
    (hooks.myTabs?.() || []).find(t => t.key === myTab)?.bind?.();
    $$("[data-tab]").forEach(b => b.onclick = () => { myTab = b.dataset.tab; keepScroll = true; location.hash === "#/my" ? render() : go("#/my"); });
    $$("[data-cancel]").forEach(b => b.onclick = () => {
      confirmModal("예약을 취소할까요? 수강 3일 전이라 전액 환불됩니다.", "예약 취소", () => {
        Store.set("bookings", Store.bookings().map(x => x.id === b.dataset.cancel ? { ...x, status: "취소" } : x));
        toast("예약이 취소됐어요"); keepScroll = true; render();
      });
    });
  }

  // ===================== 라우터 =====================
  // 홈 배너 슬라이드: 5초마다 자동 전환, 좌우 버튼
  let bannerTimer = null;
  function bindHome() {
    const slides = $$("#banner .slide"); let cur = 0;
    const show = n => {
      cur = (n + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle("on", i === cur));
      $("#bannerNo").textContent = `${cur + 1} / ${slides.length}`;
    };
    const restart = () => { clearInterval(bannerTimer); bannerTimer = setInterval(() => show(cur + 1), 5000); };
    $$("[data-b]").forEach(b => b.onclick = e => { e.preventDefault(); show(cur + Number(b.dataset.b)); restart(); });
    restart();
    hooks.onHome?.();   // 홈을 열 때마다: 취미유형 검사 팝업 (pass.js)
  }

  // 헤더 로그인 영역
  function renderAuth() {
    const u = Auth.user();
    const el = $("#authArea"); if (!el) return;
    el.innerHTML = u ? `
      <div class="auth-menu">
        ${u.role === "admin" ? `<a href="#/admin" class="auth-admin">대시보드</a>` : ""}
        <button class="auth-name" id="authToggle">${u.role === "admin" ? "관리자 · " : ""}${esc(u.name)}${u.role === "admin" ? "" : "님"} ▾</button>
        <div class="auth-pop hidden" id="authPop">
          ${u.role === "admin" ? `<a href="#/admin">대시보드</a><a href="#/admin/manage">운영 관리</a>` : `<a href="#/my">마이페이지</a>`}
          <button data-login>다른 계정으로 로그인</button>
          <button id="logoutTop">로그아웃</button>
        </div>
      </div>` : `<button class="btn btn-dark btn-sm" data-login>로그인</button>`;
    if (!u) return;
    $("#authToggle").onclick = e => { e.stopPropagation(); $("#authPop").classList.toggle("hidden"); };
    $("#logoutTop").onclick = () => { Auth.logout(); toast("로그아웃했어요"); location.hash === "#/" ? render() : go("#/"); };
  }
  document.addEventListener("click", e => { if (!e.target.closest(".auth-menu")) $("#authPop")?.classList.add("hidden"); });

  // 헤더 아래 카테고리 메뉴
  function renderCatNav(ctx) {
    const cur = ctx.parts[0] === "classes" ? ctx.q.get("cat") || "" : ctx.parts[0] === "class" ? BY_ID[ctx.parts[1]]?.cat || "" : null;
    $("#catNav").innerHTML = `<a href="#/classes" class="${cur === "" ? "on" : ""}">전체</a>` +
      Object.entries(CATS).map(([k, v]) => `<a href="#/classes?cat=${encodeURIComponent(k)}" class="${cur === k ? "on" : ""}">${v.label}</a>`).join("");
  }

  const ROUTES = {
    "": [viewHome, bindHome],
    classes: [viewList, bindList],
    class: [viewDetail, bindDetail],
    checkout: [viewCheckout, bindCheckout],
    done: [viewDone],
    my: [viewMy, bindMy],
  };
  let keepScroll = false;

  function render() {
    const ctx = parseHash();
    const [view, bind] = ROUTES[ctx.parts[0] || ""] || ROUTES[""];
    clearInterval(bannerTimer);
    closeModal();
    document.querySelector(".float-pop")?.remove();   // 홈을 벗어나면 플로팅 팝업도 닫는다
    const u = Auth.user();
    if (u) Auth.ensure(u);   // 데모 계정 기본 데이터가 없으면 채운다
    renderCatNav(ctx);
    renderAuth();
    $("#app").innerHTML = view(ctx);
    bind?.(ctx);
    $$("[data-nav]").forEach(a => a.classList.toggle("active", a.dataset.nav === (ctx.parts[0] === "class" ? "classes" : ctx.parts[0])));
    const hs = $("#headerSearch input"); if (hs) hs.value = ctx.parts[0] === "classes" ? ctx.q.get("q") || "" : "";
    if (!keepScroll) window.scrollTo(0, 0);
    keepScroll = false;
    updateBadge();
    hooks.afterRender?.(ctx);   // 헤더 알림 표시 등 (pass.js)
  }

  // 전역 이벤트
  document.addEventListener("click", e => {
    if (e.target.closest("[data-login]")) { e.preventDefault(); openLogin(); return; }
    const w = e.target.closest("[data-wish]");
    if (w) {
      e.preventDefault(); e.stopPropagation();
      const on = Store.toggleWish(w.dataset.wish);
      $$(`[data-wish="${w.dataset.wish}"]`).forEach(h => h.classList.toggle("on", on));
      toast(on ? "찜한 클래스에 담았어요" : "찜을 해제했어요");
    }
  });
  document.addEventListener("submit", e => {
    if (!["headerSearch", "heroSearch"].includes(e.target.id)) return;
    e.preventDefault();
    const q = new FormData(e.target).get("q").trim();
    listLimit = 24;
    go("#/classes" + (q ? "?q=" + encodeURIComponent(q) : ""));
  });
  window.addEventListener("hashchange", render);

  // 2단계 기능(js/pass.js)에서 쓰도록 공개
  window.T202 = {
    CLASSES, BY_ID, SESSIONS, TODAY, CATS, REGIONS, Store, hooks, ROUTES, POINT_MIN_PAY, POINT_MAX_PER_ORDER,
    $, $$, esc, won, catOf, regionOf, imgUrl, photoOf, photosOfType, img, fmtDate, addDays, ymd, isWeekend, stars,
    remaining, openSessions, availSessions, toast, go, parseHash, card, render, pointsRowHtml, bindPoints, PAYS,
    keepScroll: () => { keepScroll = true; },
    Auth, DEMO_USERS, CUSTOMERS, openModal, closeModal, confirmModal, openLogin, requireLogin,
  };
  // 모든 스크립트(pass.js 포함)가 실행된 뒤 첫 화면을 그린다
  document.addEventListener("DOMContentLoaded", render);
})();
