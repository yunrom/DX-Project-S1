/* 더클래스202 · 2단계 기획 기능 — 카테고리 패스 (5조 기획안 9~17쪽)
 *
 *  #/quiz            취미유형 검사 (질문 6개 · 약 1분 · 지역/경험 수준 질문 없음)          11쪽
 *  #/pass            카테고리 패스 소개 · 상품 목록                                       9·10쪽
 *  #/pass/:key       추천 세트 (클래스 3개 · 1개 교체 가능) → 구매                         11쪽
 *  #/pass-checkout   패스 결제 (5%/10% 할인 · 완주 포인트 사용 · 청약철회 동의)            12쪽
 *  #/pass-done/:id   구매 완료
 *  #/my?tab=pass     내 패스: 회차 예약 · 일정 변경 1회 · 완주 5,000P · 7일 내 환불        12쪽
 *  #/admin           운영 지표: 무작위 비교 그룹 · 푸시 발송 시뮬레이션 · 성과 지표       14·16쪽
 *  헤더 알림함        취미유형 검사 푸시 (첫 수강 14일 뒤 · 월 2회 이하 · 매번 다른 주제)   14쪽
 */
(function () {
  "use strict";
  const T = window.T202;
  const { CLASSES, BY_ID, TODAY, Store, hooks, ROUTES, $, $$, esc, won, regionOf, imgUrl, photoOf, photosOfType,
    img, fmtDate, addDays, ymd, isWeekend, stars, remaining, openSessions, availSessions, toast, go, parseHash, render, PAYS } = T;

  // ===================== 정책 값 (기획안 12쪽) =====================
  const POLICY = {
    months: 3,                 // 사용 기간: 구매일로부터 3개월
    tierPrice: 250000,         // 정가 합계 25만 원 미만 5%, 이상 10%
    rateLow: 0.05, rateHigh: 0.10,
    reward: 5000,              // 노쇼 없이 3회 완주 시 5,000P (다음 날 지급)
    rewardDays: 60,            // 포인트 유효기간 60일
    refundDays: 7,             // 구매 후 7일 이내 · 1회차 수강 전 전액 환불
    changeBefore: 3,           // 일정 변경: 수강 3일 전까지, 클래스당 1회
    pushDelay: 14,             // 첫 수강 14일 뒤 검사 푸시
    pushPerMonth: 2,           // 월 2회 이하
  };
  const isSeoul = c => c.region.startsWith("서울");   // 시범 운영: 서울 4개 권역만

  // ===================== 패스 상품 (기획안 10쪽) =====================
  // stages: [회차 이름, 포함되는 클래스 유형]. 3회차는 심화 단계(17쪽)
  const BAKING = ["쿠키", "스콘", "타르트", "마카롱", "휘낭시에", "레터링케이크"];
  const FLOWER = ["꽃다발", "센터피스", "테라리움", "드라이플라워 리스"];
  const DRAWING = ["오일파스텔", "수채화", "인물 드로잉", "아크릴 무드등"];
  const PASSES = {
    baking: { name: "베이킹 패스", sub: "베이킹 클래스 3회", cover: "레터링케이크", main: true,
      stages: [["쿠키·스콘 입문", ["쿠키", "스콘"]], ["타르트·디저트", ["타르트", "마카롱", "휘낭시에"]], ["케이크 데코 · 심화", ["레터링케이크"]]] },
    craft: { name: "공예 패스", sub: "공예 클래스 3회", cover: "도자기 물레", main: true,
      stages: [["캔들·향", ["캔들", "향수"]], ["가죽·라탄 소품", ["가죽지갑", "라탄 바구니"]], ["도자기·금속 · 심화", ["도자기 물레", "은반지"]]] },
    cooking: { name: "쿠킹 패스", sub: "쿠킹 클래스 3회", cover: "파스타", main: true,
      stages: [["홈쿡 기본", ["한식 반찬", "수제청"]], ["세계 요리", ["파스타"]], ["페어링·음료 · 심화", ["와인페어링", "홈바텐딩", "핸드드립"]]] },
    hobby: { name: "취미 패스", sub: "서로 다른 분야 3개", cover: "_hero", main: true,
      stages: [["베이킹", BAKING], ["플라워", FLOWER], ["드로잉", DRAWING]] },
    "hobby-art": { name: "취미 패스 · 드로잉·음악", sub: "그림과 음악 3회", cover: "수채화",
      stages: [["드로잉 입문", ["오일파스텔", "아크릴 무드등"]], ["음악", ["우쿨렐레", "드럼 체험", "보컬"]], ["그림 심화", ["수채화", "인물 드로잉"]]] },
    "hobby-flower": { name: "취미 패스 · 플라워", sub: "꽃과 향 3회", cover: "꽃다발",
      stages: [["꽃다발·센터피스", ["꽃다발", "센터피스"]], ["테라리움·리스", ["테라리움", "드라이플라워 리스"]], ["캔들·향", ["캔들", "향수"]]] },
    "hobby-active": { name: "취미 패스 · 액티비티", sub: "몸을 움직이는 3회", cover: "서핑",
      stages: [["실내 클라이밍", ["클라이밍"]], ["아웃도어", ["승마 체험", "서핑", "패들보드"]], ["댄스", ["K-POP 댄스"]]] },
    "hobby-beauty": { name: "취미 패스 · 뷰티", sub: "나를 꾸미는 3회", cover: "메이크업 원포인트",
      stages: [["퍼스널컬러·이미지", ["퍼스널컬러 진단", "이미지 컨설팅"]], ["메이크업", ["메이크업 원포인트"]], ["향수·주얼리", ["향수", "은반지"]]] },
  };

  // ===================== 취미유형 (기획안 11쪽) =====================
  const TYPES = {
    craft:    { name: "공방 장인형", line: "손끝으로 오래 남는 걸 만드는 사람", pass: "craft",
      desc: "조용히 집중해서 하나를 완성할 때 가장 행복해요. 쓰면 쓸수록 손때가 묻는 물건을 직접 만들어 보세요." },
    dessert:  { name: "디저트 탐험가형", line: "달콤한 결과물로 하루를 채우는 사람", pass: "baking",
      desc: "눈으로 한 번, 입으로 한 번 즐기는 걸 좋아해요. 입문 쿠키부터 케이크 데코까지 단계별로 올라가 보세요." },
    chef:     { name: "미식 셰프형", line: "함께 먹는 즐거움을 아는 사람", pass: "cooking",
      desc: "맛있는 걸 만들어 나누는 순간이 최고의 보상이에요. 홈쿡 기본부터 페어링까지 식탁을 넓혀 보세요." },
    allround: { name: "호기심 올라운더형", line: "처음 해 보는 일에 설레는 사람", pass: "hobby",
      desc: "한 가지에 머물기보다 여러 분야를 맛보고 싶어요. 서로 다른 세 분야로 나에게 맞는 취미를 찾아보세요." },
    artist:   { name: "감성 예술가형", line: "느낌을 그림과 소리로 표현하는 사람", pass: "hobby-art",
      desc: "정답보다 나만의 표현이 중요해요. 드로잉과 음악을 오가며 감성을 꺼내 보세요." },
    garden:   { name: "힐링 가드너형", line: "초록과 꽃에서 쉼을 얻는 사람", pass: "hobby-flower",
      desc: "식물과 꽃 곁에서 마음이 편안해져요. 꽃다발부터 테라리움, 향까지 공간을 채워 보세요." },
    active:   { name: "에너지 액티브형", line: "몸을 움직여야 개운한 사람", pass: "hobby-active",
      desc: "가만히 있기보다 땀 흘리는 게 좋아요. 실내 클라이밍부터 아웃도어, 댄스까지 도전해 보세요." },
    style:    { name: "스타일 크리에이터형", line: "나를 가꾸는 데서 즐거움을 찾는 사람", pass: "hobby-beauty",
      desc: "나에게 어울리는 걸 찾는 과정이 즐거워요. 퍼스널컬러와 메이크업, 나만의 향을 만들어 보세요." },
  };
  const QUESTIONS = [
    { q: "쉬는 날, 가장 끌리는 장면은?", a: [
      ["조용한 작업실에서 손으로 뭔가 만들기", { craft: 2, artist: 1 }],
      ["맛있는 걸 직접 만들어 나눠 먹기", { dessert: 2, chef: 1 }],
      ["밖에 나가 몸을 움직이기", { active: 2 }],
      ["처음 가 보는 곳에서 새로운 경험", { allround: 2 }]] },
    { q: "완성하고 나서 가장 뿌듯한 순간은?", a: [
      ["오래 쓸 물건이 하나 생겼을 때", { craft: 2 }],
      ["사람들이 맛있다고 말해 줄 때", { chef: 2, dessert: 1 }],
      ["SNS에 올릴 예쁜 결과물이 나왔을 때", { style: 2, dessert: 1, garden: 1 }],
      ["땀 흘리고 개운해졌을 때", { active: 2 }]] },
    { q: "가장 끌리는 공간은?", a: [
      ["꽃과 식물이 가득한 초록 공간", { garden: 2 }],
      ["음악과 그림이 있는 아틀리에", { artist: 2 }],
      ["달콤한 냄새가 나는 베이킹 스튜디오", { dessert: 2 }],
      ["거울과 조명이 있는 스타일링 룸", { style: 2 }]] },
    { q: "누구와 함께 가고 싶나요?", a: [
      ["혼자 온전히 집중하고 싶어요", { craft: 1, artist: 1 }],
      ["친구와 수다 떨면서", { dessert: 1, chef: 1, style: 1 }],
      ["연인·가족과 기념일처럼", { garden: 1, chef: 1, dessert: 1 }],
      ["새로운 사람들과 어울리며", { allround: 1, active: 1 }]] },
    { q: "새로운 걸 배울 때 나는?", a: [
      ["한 분야를 단계별로 깊게", { craft: 1, chef: 1, dessert: 1 }],
      ["이것저것 조금씩 맛보기", { allround: 3 }],
      ["감성과 표현이 제일 중요해요", { artist: 2, style: 1 }],
      ["일단 몸으로 부딪혀 보기", { active: 2 }]] },
    { q: "지금 가장 받고 싶은 선물은?", a: [
      ["직접 만든 가죽 지갑", { craft: 2 }],
      ["와인 한 병과 치즈 플레이트", { chef: 2 }],
      ["작은 꽃다발", { garden: 2 }],
      ["나에게 꼭 맞는 향수", { style: 2 }]] },
  ];

  // ===================== 저장소 확장 =====================
  const P = {
    passes: () => Store.get("passes", []),
    savePasses: v => Store.set("passes", v),
    active: () => P.passes().find(p => p.status === "이용중"),
    events: () => Store.get("events", []),
    inbox: () => Store.get("inbox", []),
    group() {   // 무작위 비교 그룹: 처음 방문할 때 50:50으로 배정
      let g = Store.get("group", null);
      if (!g) { g = Math.random() < 0.5 ? "push" : "control"; Store.set("group", g); }
      return g;
    },
  };
  function track(t, extra = {}) {
    Store.set("events", [...P.events(), { t, at: new Date().toISOString(), group: P.group(), ...extra }]);
  }
  hooks.onEvent = t => track(t);

  // 패스 만료·상태 점검 (기준일이 바뀌어도 맞게)
  function refreshPasses() {
    let changed = false;
    const all = P.passes().map(p => {
      if (p.status === "이용중" && TODAY > p.expiresAt) { changed = true; return { ...p, status: "만료" }; }
      return p;
    });
    if (changed) P.savePasses(all);
  }

  // ===================== 추천 로직 =====================
  // 서울 클래스 중 해당 유형 · 예약 가능한 회차가 있으면 우선 · 평점과 최근 인기 순
  const score = c => (availSessions(c.id).length ? 1000 : 0) + (c.rating || 0) * 100 + c.recent;
  const candidates = (types, exclude = []) =>
    CLASSES.filter(c => isSeoul(c) && types.includes(c.type) && !exclude.includes(c.id)).sort((a, b) => score(b) - score(a));
  function defaultPicks(key) {
    const picks = [];
    PASSES[key].stages.forEach(([, types]) => picks.push(candidates(types, picks)[0]?.id || null));
    return picks;
  }
  function pricing(picks) {
    const list = picks.reduce((s, id) => s + (BY_ID[id]?.price || 0), 0);
    const rate = list >= POLICY.tierPrice ? POLICY.rateHigh : POLICY.rateLow;
    const discount = Math.round(list * rate / 100) * 100;
    return { list, rate, discount, amount: list - discount };
  }
  const priceRange = key => pricing(defaultPicks(key)).amount;

  // 추천 세트 초안: { key, picks, swapped(교체한 회차 index 또는 null), type }
  function getDraft(key, type) {
    let d = null;
    try { d = JSON.parse(sessionStorage.getItem("t202_passDraft")); } catch { /* 없음 */ }
    if (!d || d.key !== key) d = { key, picks: defaultPicks(key), swapped: null, type: type || null };
    if (type) d.type = type;
    sessionStorage.setItem("t202_passDraft", JSON.stringify(d));
    return d;
  }
  const saveDraft = d => sessionStorage.setItem("t202_passDraft", JSON.stringify(d));

  // ===================== 공통 조각 =====================
  const flow = key => PASSES[key].stages.map(s => s[0].replace(" · 심화", "")).join(" → ");
  const coverImg = (key, w) => `<img src="${imgUrl(photosOfType(PASSES[key].cover)[0], w)}" alt="${esc(PASSES[key].name)}" loading="lazy">`;
  function passCard(key, small) {
    const p = PASSES[key];
    return `
      <a class="pass-card ${small ? "small" : ""}" href="#/pass/${key}">
        <div class="thumb">${coverImg(key, small ? 400 : 600)}<span class="tag">클래스 3개 · 3개월</span></div>
        <div class="meta">${p.sub}</div>
        <div class="title">${p.name}</div>
        <div class="price">${won(priceRange(key))}~ <small>할인 적용</small></div>
        ${small ? "" : `<div class="flow">${flow(key)}</div>`}
      </a>`;
  }
  const quizBanner = (title = "다음 클래스, 뭘 들어야 할지 고민된다면", sub = "질문 6개, 1분이면 나에게 맞는 클래스 3개 세트를 추천해 드려요.") => `
    <div class="quiz-banner">
      <div><small>1분 취미유형 검사</small><h3>${title}</h3><p>${sub}</p></div>
      <a class="btn btn-white" href="#/quiz">검사 시작하기</a>
    </div>`;
  const pilotNote = `<div class="note">시범 운영 · 서울(성수·강남·홍대·기타) 클래스만 포함돼요.</div>`;

  // ===================== 홈·상세·완료 화면에 끼우는 조각 =====================
  hooks.homeAfterCats = () => `
    <section class="section container">
      <div class="section-head">
        <div><h2>카테고리 패스</h2><p>두 번째~네 번째 클래스를 3개월 안에 묶고, 완주하면 5,000P</p></div>
        <a class="more" href="#/pass">패스 전체 보기 →</a>
      </div>
      ${quizBanner()}
      <div class="card-grid" style="margin-top:20px">${["baking", "craft", "cooking", "hobby"].map(k => passCard(k)).join("")}</div>
    </section>`;

  hooks.detailBox = c => {
    if (!isSeoul(c)) return "";
    const keys = Object.keys(PASSES).filter(k => PASSES[k].stages.some(([, types]) => types.includes(c.type)));
    if (!keys.length) return "";
    return `
      <div class="block">
        <h3>이 클래스가 들어 있는 패스</h3>
        <div class="pass-inline">
          ${keys.slice(0, 3).map(k => `<a href="#/pass/${k}?with=${c.id}"><b>${PASSES[k].name}</b><span>${flow(k)}</span></a>`).join("")}
        </div>
        <div class="note">클래스 3개를 묶으면 5~10% 할인, 노쇼 없이 완주하면 5,000P를 드려요.</div>
      </div>`;
  };

  hooks.doneExtra = () => `<div style="margin:8px 0 16px">${quizBanner("첫 클래스 다음이 고민이라면", "취미유형 검사로 다음 클래스 3개를 한 번에 정해 보세요.")}</div>`;

  // ===================== 화면: 패스 소개 =====================
  function viewPass() {
    track("pass_view");
    return `
      <div class="container">
        <section class="pass-hero">
          <div>
            <small>CATEGORY PASS</small>
            <h1>다음 클래스 3개,<br>한 번에 정하고 3개월 안에</h1>
            <p>첫 수강 뒤 "다음엔 뭘 듣지?" 고민을 줄여 드려요. 단계별로 이어지는 클래스 3개를 묶어 할인받고, 노쇼 없이 완주하면 다음 결제에 쓸 5,000P를 드려요.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn-white" href="#/quiz">1분 취미유형 검사</a>
              <a class="btn btn-outline-white" href="#passList">직접 고르기</a>
            </div>
          </div>
          <img src="${imgUrl(photosOfType("_hero")[2], 900)}" alt="">
        </section>

        <div class="policy-grid">
          <div><b>3개월</b><span>구매일로부터 사용 기간</span></div>
          <div><b>5% / 10%</b><span>정가 합계 25만 원 미만 5%, 이상 10% 할인</span></div>
          <div><b>5,000P</b><span>노쇼 없이 3회 완주하면 다음 날 지급</span></div>
          <div><b>1개씩</b><span>패스는 한 번에 하나만 이용할 수 있어요</span></div>
        </div>

        <section class="section" id="passList">
          <div class="section-head"><div><h2>카테고리 패스</h2><p>한 분야를 입문부터 심화까지</p></div></div>
          <div class="card-grid">${Object.keys(PASSES).filter(k => PASSES[k].main).map(k => passCard(k)).join("")}</div>
        </section>
        <section class="section">
          <div class="section-head"><div><h2>테마 취미 패스</h2><p>취미유형 검사 결과에 따라 추천되는 조합</p></div></div>
          <div class="card-grid">${Object.keys(PASSES).filter(k => !PASSES[k].main).map(k => passCard(k, true)).join("")}</div>
        </section>
        ${policyBlock()}
        ${pilotNote}
      </div>`;
  }
  function policyBlock() {
    return `
      <section class="section">
        <div class="section-head"><div><h2>이용 정책</h2></div></div>
        <div class="policy-cols">
          <div><h4>할인</h4><ul>
            <li>정가 합계 25만 원 미만 5%, 25만 원 이상 10%</li>
            <li>클래스 3개를 한 번에 결제할 때 자동으로 적용돼요</li></ul></div>
          <div><h4>완주 포인트</h4><ul>
            <li>노쇼 없이 3회 모두 수강하면 다음 날 5,000P 자동 지급</li>
            <li>유효기간 60일 · 5만 원 이상 결제 시 · 한 주문에 5,000P까지</li>
            <li>쿠폰과 함께 쓸 수 없어요</li></ul></div>
          <div><h4>취소와 일정 변경</h4><ul>
            <li>구매 후 7일 이내, 1회차 수강 전에만 전액 환불 (청약철회)</li>
            <li>그 뒤에는 취소할 수 없고, 쓰지 않은 회차는 만료 시 소멸</li>
            <li>일정은 클래스당 수강 3일 전까지 1회 변경할 수 있어요</li></ul></div>
        </div>
      </section>`;
  }

  // ===================== 화면: 취미유형 검사 =====================
  let quiz = null;
  function viewQuiz({ q }) {
    if (!quiz || q.get("restart")) {
      quiz = { step: -1, answers: [], from: q.get("from") || "direct" };
      // restart 는 한 번만 쓰고 주소에서 지운다 (남아 있으면 답할 때마다 처음으로 돌아간다)
      if (q.get("restart")) {
        q.delete("restart");
        history.replaceState(null, "", "#/quiz" + (q.toString() ? "?" + q : ""));
      }
    }
    const s = quiz.step;
    if (s < 0) return `
      <div class="container quiz">
        <div class="quiz-card intro">
          <small>1분 취미유형 검사</small>
          <h1>나는 어떤 취미가<br>잘 맞을까?</h1>
          <p class="muted">질문 6개에 답하면 8가지 취미유형 중 나의 유형과<br>바로 들을 수 있는 클래스 3개 세트를 알려 드려요.</p>
          <button class="btn btn-primary" id="quizStart" style="min-width:200px">시작하기</button>
          <div class="note">지역·경험 수준은 묻지 않아요. 검사 없이 <a href="#/pass" style="text-decoration:underline">패스 직접 고르기</a></div>
        </div>
      </div>`;
    const item = QUESTIONS[s];
    return `
      <div class="container quiz">
        <div class="quiz-card">
          <div class="progress"><i style="width:${(s / QUESTIONS.length) * 100}%"></i></div>
          <div class="muted" style="font-size:13px;margin:18px 0 6px">${s + 1} / ${QUESTIONS.length}</div>
          <h2>${item.q}</h2>
          <div class="options">${item.a.map((a, i) => `<button class="option" data-opt="${i}">${a[0]}</button>`).join("")}</div>
          ${s > 0 ? `<button class="back" id="quizBack">← 이전 질문</button>` : ""}
        </div>
      </div>`;
  }
  function bindQuiz() {
    $("#quizStart")?.addEventListener("click", () => { quiz.step = 0; track("quiz_start", { from: quiz.from }); T.keepScroll(); render(); });
    $("#quizBack")?.addEventListener("click", () => { quiz.step--; quiz.answers.pop(); T.keepScroll(); render(); });
    $$("[data-opt]").forEach(b => b.onclick = () => {
      quiz.answers.push(Number(b.dataset.opt)); quiz.step++;
      if (quiz.step < QUESTIONS.length) { T.keepScroll(); render(); return; }
      // 채점: 유형별 점수 합산, 동점이면 올라운더 우선
      const sc = Object.fromEntries(Object.keys(TYPES).map(k => [k, 0]));
      quiz.answers.forEach((ai, qi) => Object.entries(QUESTIONS[qi].a[ai][1]).forEach(([k, v]) => sc[k] += v));
      const best = Object.keys(sc).sort((a, b) => sc[b] - sc[a] || (b === "allround") - (a === "allround"))[0];
      track("quiz_done", { type: best, from: quiz.from });
      Store.set("hobbyType", best);
      quiz = null;
      sessionStorage.removeItem("t202_passDraft");
      go(`#/pass/${TYPES[best].pass}?type=${best}`);
    });
  }

  // ===================== 화면: 추천 세트 (패스 상세) =====================
  let swapOpen = null;
  function viewPassSet({ parts, q }) {
    const key = parts[1];
    if (!PASSES[key]) return `<div class="container empty"><p>패스를 찾을 수 없어요.</p><a class="btn btn-dark" href="#/pass">패스 보기</a></div>`;
    const type = q.get("type");
    const d = getDraft(key, type);
    // 상세 페이지에서 "이 클래스가 들어 있는 패스"로 들어온 경우 그 클래스를 세트에 넣는다
    const withId = q.get("with");
    if (withId && !d.picks.includes(withId)) {
      const si = PASSES[key].stages.findIndex(([, types]) => types.includes(BY_ID[withId]?.type));
      if (si >= 0) { d.picks[si] = withId; saveDraft(d); }
    }
    const p = PASSES[key];
    const pr = pricing(d.picks);
    const t = d.type && TYPES[d.type];
    const active = P.active();
    const typeHead = t ? `
      <section class="type-result">
        <div>
          <small>나의 취미유형</small>
          <h1>${t.name}</h1>
          <p class="line">${t.line}</p>
          <p>${t.desc}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
            <button class="btn btn-outline-white btn-sm" id="shareType">결과 공유하기</button>
            <a class="btn btn-outline-white btn-sm" href="#/quiz?restart=1">다시 검사하기</a>
          </div>
        </div>
        <div class="type-photos">${d.picks.filter(Boolean).map(id => img(photoOf(BY_ID[id]), 300)).join("")}</div>
      </section>` : "";

    return `
      <div class="container">
        <div class="breadcrumb"><a href="#/">홈</a> › <a href="#/pass">카테고리 패스</a> › ${p.name}</div>
        ${typeHead}
        <div class="detail-layout" style="margin-top:${t ? 28 : 0}px">
          <div>
            <h2 style="margin:0 0 4px;font-size:24px">${t ? "추천 세트 · " : ""}${p.name}</h2>
            <p class="muted" style="margin:0 0 16px">${p.sub} · ${flow(key)} · 3개 중 1개는 다른 클래스로 바꿀 수 있어요</p>
            <div class="stage-list">
              ${p.stages.map(([label, types], i) => stageRow(d, i, label, types)).join("")}
            </div>
            ${pilotNote}
            ${policyBlock()}
          </div>
          <aside class="book-panel">
            <div class="muted" style="font-size:13px">${p.name} · 1인</div>
            <div class="price-big" style="margin:4px 0 14px">${won(pr.amount)}</div>
            <div class="summary-row"><span>정가 합계 (3회)</span><span>${won(pr.list)}</span></div>
            <div class="summary-row"><span>패스 할인 ${Math.round(pr.rate * 100)}%</span><span>−${won(pr.discount)}</span></div>
            <div class="summary-row"><span>완주 보상</span><span>+5,000P</span></div>
            <div class="summary-row"><span>사용 기간</span><span>${fmtDate(TODAY)} ~ ${fmtDate(addMonths(TODAY, POLICY.months))}</span></div>
            ${pr.list < POLICY.tierPrice ? `<div class="note">정가 합계가 ${won(POLICY.tierPrice)} 이상이면 10% 할인돼요. (지금 ${won(POLICY.tierPrice - pr.list)} 부족)</div>` : ""}
            <div class="total-row"><span>결제 금액</span><b>${won(pr.amount)}</b></div>
            ${active
              ? `<button class="btn btn-primary btn-block" disabled>이용 중인 패스가 있어요</button><div class="note">패스는 1개씩 구매할 수 있어요. <a href="#/my?tab=pass" style="text-decoration:underline">내 패스 보기</a></div>`
              : `<button class="btn btn-primary btn-block" id="buyPass" ${d.picks.includes(null) ? "disabled" : ""}>패스 구매하기</button>
                 <div class="note">구매 후 마이페이지에서 클래스별 회차를 골라 예약해요.</div>`}
          </aside>
        </div>
      </div>`;
  }
  function stageRow(d, i, label, types) {
    const c = BY_ID[d.picks[i]];
    const canSwap = d.swapped === null || d.swapped === i;
    const alts = candidates(types, d.picks).slice(0, 4);
    const av = c ? availSessions(c.id) : [];
    return `
      <div class="stage">
        <div class="stage-no">${i + 1}회차<small>${label}</small></div>
        ${c ? `
          <a class="stage-thumb" href="#/class/${c.id}">${img(photoOf(c), 240, c.title)}</a>
          <div class="stage-info">
            <a href="#/class/${c.id}"><b>${esc(c.title)}</b></a>
            <span>${regionOf(c)} · ${c.dur}분 · ${c.rating ? stars(c.rating) : ""}</span>
            <span>${av.length ? `가장 빠른 회차 ${fmtDate(av[0].d, true)}` : "새 회차 오픈 예정"}</span>
          </div>
          <div class="stage-side">
            <b>${won(c.price)}</b>
            ${alts.length ? `<button class="btn btn-ghost btn-sm" data-swap="${i}" ${canSwap ? "" : "disabled"}>${d.swapped === i ? "다시 고르기" : "교체"}</button>` : ""}
          </div>` : `<div class="stage-info"><span>이 회차에 맞는 서울 클래스가 아직 없어요.</span></div>`}
      </div>
      ${swapOpen === i ? `
        <div class="swap-list">
          <div class="muted" style="font-size:13px;margin-bottom:8px">${label} 회차에서 고를 수 있는 클래스 (교체는 1개만 가능)</div>
          ${alts.map(a => `
            <button class="swap-item" data-pick="${a.id}" data-stage="${i}">
              ${img(photoOf(a), 160)}
              <span><b>${esc(a.title)}</b><small>${regionOf(a)} · ${a.rating ? stars(a.rating) : ""} · ${availSessions(a.id).length ? "예약 가능" : "오픈 예정"}</small></span>
              <b>${won(a.price)}</b>
            </button>`).join("")}
        </div>` : ""}`;
  }
  function bindPassSet({ parts }) {
    const key = parts[1]; if (!PASSES[key]) return;
    $$("[data-swap]").forEach(b => b.onclick = () => { const i = Number(b.dataset.swap); swapOpen = swapOpen === i ? null : i; T.keepScroll(); render(); });
    $$("[data-pick]").forEach(b => b.onclick = () => {
      const d = getDraft(key); const i = Number(b.dataset.stage);
      d.picks[i] = b.dataset.pick; d.swapped = i; saveDraft(d);
      swapOpen = null; toast("클래스를 바꿨어요. 교체는 1개만 할 수 있어요"); T.keepScroll(); render();
    });
    $("#shareType")?.addEventListener("click", () => {
      const t = TYPES[getDraft(key).type];
      navigator.clipboard?.writeText(`나의 취미유형은 '${t.name}' · ${t.line} — 더클래스202 1분 취미유형 검사`);
      track("quiz_share"); toast("결과 문구를 복사했어요. 친구에게 공유해 보세요");
    });
    $("#buyPass")?.addEventListener("click", () => { if (T.requireLogin("#/pass-checkout")) go("#/pass-checkout"); });
  }
  function addMonths(d, n) {
    const x = new Date(d + "T00:00:00"); x.setMonth(x.getMonth() + n);
    return ymd(x);
  }

  // ===================== 화면: 패스 결제 =====================
  function currentDraft() {
    try { const d = JSON.parse(sessionStorage.getItem("t202_passDraft")); return d && PASSES[d.key] && !d.picks.includes(null) ? d : null; } catch { return null; }
  }
  function viewPassCheckout() {
    if (!T.Auth.user()) return `<div class="container empty" style="padding:100px 20px"><p>패스를 구매하려면 로그인해 주세요.</p><button class="btn btn-dark" data-login>로그인</button></div>`;
    const d = currentDraft();
    if (!d) return `<div class="container empty"><p>결제할 패스가 없어요.</p><a class="btn btn-dark" href="#/pass">패스 보기</a></div>`;
    if (P.active()) return `<div class="container empty"><p>이용 중인 패스가 있어요. 패스는 1개씩 구매할 수 있어요.</p><a class="btn btn-dark" href="#/my?tab=pass">내 패스 보기</a></div>`;
    const p = PASSES[d.key]; const pr = pricing(d.picks);
    const prof = Store.get("profile", { name: "", phone: "" });
    return `
      <div class="container">
        <div class="breadcrumb"><a href="#/pass/${d.key}">← 추천 세트로 돌아가기</a></div>
        <h1 style="margin:0 0 4px;font-size:26px">패스 결제</h1>
        <div class="checkout-layout">
          <div>
            <div class="panel">
              <h3>포함된 클래스</h3>
              ${d.picks.map((id, i) => { const c = BY_ID[id]; return `
                <div class="mini-class" style="${i === 2 ? "border:0;margin:0;padding-bottom:0" : ""}">
                  <div class="mini-thumb">${img(photoOf(c), 160)}</div>
                  <div style="flex:1"><div class="muted" style="font-size:12px">${i + 1}회차 · ${p.stages[i][0]}</div><b>${esc(c.title)}</b><div class="muted" style="font-size:13px">${regionOf(c)}</div></div>
                  <span>${won(c.price)}</span>
                </div>`; }).join("")}
            </div>
            <div class="panel">
              <h3>구매자 정보</h3>
              <div class="field"><label>이름</label><input id="fName" value="${esc(prof.name)}" placeholder="이름을 입력하세요"></div>
              <div class="field"><label>휴대폰 번호</label><input id="fPhone" value="${esc(prof.phone)}" placeholder="010-0000-0000" inputmode="tel"></div>
            </div>
            <div class="panel">
              <h3>결제 수단</h3>
              <div class="pay-grid">${PAYS.map((x, i) => `<button class="pay-opt ${i === 0 ? "on" : ""}" data-pay="${x}">${x}</button>`).join("")}</div>
            </div>
            <div class="panel">
              <h3>약관 동의</h3>
              <label class="check"><input type="checkbox" id="agreeAll"> <b>전체 동의</b></label>
              <label class="check"><input type="checkbox" class="agree"> [필수] 구매 후 7일 이내·1회차 수강 전에만 전액 환불되며, 그 뒤에는 취소할 수 없고 쓰지 않은 회차는 만료(${fmtDate(addMonths(TODAY, POLICY.months))}) 시 소멸됨을 확인했어요</label>
              <label class="check"><input type="checkbox" class="agree"> [필수] 1인 패스이며 일정은 클래스당 수강 3일 전까지 1회만 바꿀 수 있어요</label>
              <label class="check"><input type="checkbox" class="agree"> [필수] 개인정보 수집·이용 및 호스트 제공 동의</label>
            </div>
          </div>
          <aside>
            <div class="panel" style="position:sticky;top:134px">
              <b style="font-size:17px">${p.name}</b>
              <div class="muted" style="font-size:13px;margin-bottom:12px">사용 기간 ${fmtDate(TODAY)} ~ ${fmtDate(addMonths(TODAY, POLICY.months))}</div>
              <div class="summary-row"><span>정가 합계</span><span>${won(pr.list)}</span></div>
              <div class="summary-row"><span>패스 할인 ${Math.round(pr.rate * 100)}%</span><span>−${won(pr.discount)}</span></div>
              ${T.pointsRowHtml(pr.amount)}
              <div class="summary-row total"><span>결제 금액</span><span id="payTotal">${won(pr.amount)}</span></div>
              <div class="summary-row"><span>완주 시 적립</span><span>+5,000P</span></div>
              <button class="btn btn-primary btn-block" style="margin-top:18px" id="payBtn" disabled>${won(pr.amount)} 결제하기</button>
              <div class="note">프로토타입이라 실제 결제는 이루어지지 않아요.</div>
            </div>
          </aside>
        </div>
      </div>`;
  }
  function bindPassCheckout() {
    const d = currentDraft(); if (!d || P.active()) return;
    const pr = pricing(d.picks);
    const btn = $("#payBtn");
    const pts = T.bindPoints(pr.amount, btn);
    let pay = PAYS[0];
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
      const id = "PS-" + Date.now().toString(36).toUpperCase();
      const pass = {
        id, key: d.key, name: PASSES[d.key].name, type: d.type, classIds: d.picks, swapped: d.swapped,
        list: pr.list, rate: pr.rate, discount: pr.discount, pointsUsed: pts.used, amount: pr.amount - pts.used, pay,
        purchasedAt: TODAY, expiresAt: addMonths(TODAY, POLICY.months), status: "이용중", rewarded: false,
        changes: {},   // classId → 일정 변경 사용 여부
      };
      if (pts.used) { Store.consumePoints(pts.used, id); track("point_used"); }
      Store.set("profile", { name: $("#fName").value.trim(), phone: $("#fPhone").value.trim() });
      P.savePasses([pass, ...P.passes()]);
      track("pass_buy", { key: d.key, amount: pass.amount });
      sessionStorage.removeItem("t202_passDraft");
      go("#/pass-done/" + id);
    };
  }
  function viewPassDone({ parts }) {
    const ps = P.passes().find(x => x.id === parts[1]);
    if (!ps) return `<div class="container empty"><p>패스 정보를 찾을 수 없어요.</p></div>`;
    const first = BY_ID[ps.classIds[0]];
    return `
      <div class="container done">
        <div class="ico">✓</div>
        <h1>${ps.name} 구매 완료!</h1>
        <p class="muted">${fmtDate(ps.expiresAt)}까지 클래스 3개를 들을 수 있어요.<br>이제 첫 번째 클래스의 회차를 골라 예약해 보세요.</p>
        <div class="panel" style="text-align:left;margin-top:24px">
          ${ps.classIds.map((id, i) => `<div class="summary-row"><span>${i + 1}회차</span><span>${esc(BY_ID[id].title)}</span></div>`).join("")}
          <div class="summary-row total"><span>결제 금액</span><span>${won(ps.amount)}</span></div>
        </div>
        <div style="display:flex;gap:8px;justify-content:center">
          <a class="btn btn-ghost" href="#/my?tab=pass">내 패스 보기</a>
          <a class="btn btn-dark" href="#/class/${first.id}?pass=${ps.id}">1회차 예약하기</a>
        </div>
      </div>`;
  }

  // ===================== 상세 화면: 패스로 회차 예약·일정 변경 =====================
  let passPick = { sid: null };
  hooks.bookPanel = (c, panel) => {
    const { q } = parseHash();
    const pid = q.get("pass"); if (!pid) return false;
    const ps = P.passes().find(x => x.id === pid);
    if (!ps || ps.status !== "이용중" || !ps.classIds.includes(c.id)) return false;
    const changeId = q.get("change");
    const old = changeId && Store.bookings().find(b => b.id === changeId);
    const idx = ps.classIds.indexOf(c.id);
    const sess = openSessions(c.id).filter(s => s.d <= ps.expiresAt && (!old || s.id !== old.sessionId));
    const open = sess.filter(s => remaining(s) > 0);
    if (!open.some(s => s.id === passPick.sid)) passPick.sid = open[0]?.id || null;

    panel.innerHTML = `
      <div class="pass-chip">${esc(ps.name)} · ${idx + 1}회차</div>
      <div class="price-big" style="margin-top:10px">패스로 예약 <small>· 추가 결제 없음</small></div>
      ${old ? `<div class="note" style="margin-top:8px">지금 예약: ${fmtDate(old.date, true)} ${old.time} → 새 회차를 골라 주세요. 일정 변경은 이 클래스에서 1회만 가능해요.</div>` : ""}
      <h4>회차 선택 <span class="muted" style="font-weight:500">패스 만료 ${fmtDate(ps.expiresAt)}까지</span></h4>
      ${sess.length ? `<div class="slot-list">${sess.map(s => {
        const r = remaining(s);
        return `<button class="slot ${s.id === passPick.sid ? "on" : ""} ${r === 0 ? "full" : ""}" data-psid="${s.id}">
          <div class="left"><b>${fmtDate(s.d, true)} ${s.t}</b><span>${isWeekend(s.d) ? "주말" : "평일"} · 정원 ${s.cap}명</span></div>
          <div class="right">${r === 0 ? "마감" : `${r}자리 남음`}</div></button>`;
      }).join("")}</div>`
      : `<div class="no-session">패스 기간 안에 열린 회차가 아직 없어요.<br>새 회차가 열리면 알려 드릴게요.</div>`}
      <div class="total-row"><span>인원</span><b style="font-size:16px">1명 (1인 패스)</b></div>
      <button class="btn btn-primary btn-block" id="passBook" ${passPick.sid ? "" : "disabled"}>${old ? "이 회차로 일정 변경" : "이 회차로 예약하기"}</button>
      <div class="note">예약 후에는 수강 3일 전까지 1회 일정을 바꿀 수 있어요.</div>`;

    $$("[data-psid]", panel).forEach(b => b.onclick = () => {
      const s = sess.find(x => x.id === b.dataset.psid);
      if (remaining(s) === 0) { toast("마감된 회차예요"); return; }
      passPick.sid = s.id; hooks.bookPanel(c, panel);
    });
    $("#passBook", panel)?.addEventListener("click", () => {
      const s = sess.find(x => x.id === passPick.sid); if (!s) return;
      const bk = {
        id: "BK-" + Date.now().toString(36).toUpperCase(), classId: c.id, sessionId: s.id, date: s.d, time: s.t, people: 1,
        amount: 0, pay: "카테고리 패스", passId: ps.id, createdAt: new Date().toISOString(), status: "예약확정",
      };
      let bookings = Store.bookings();
      if (old) {
        bookings = bookings.map(b => b.id === old.id ? { ...b, status: "변경됨" } : b);
        P.savePasses(P.passes().map(x => x.id === ps.id ? { ...x, changes: { ...x.changes, [c.id]: true } } : x));
        track("pass_change");
      } else track("pass_book");
      Store.set("bookings", [bk, ...bookings]);
      passPick.sid = null;
      toast(old ? "일정을 바꿨어요" : "패스로 예약했어요");
      go("#/my?tab=pass");
    });
    return true;
  };

  // ===================== 마이페이지: 내 패스 =====================
  function passBookingFor(ps, cid) {
    return Store.bookings().find(b => b.passId === ps.id && b.classId === cid && b.status !== "변경됨" && b.status !== "취소");
  }
  function refundable(ps) {
    return ps.status === "이용중" && TODAY <= addDays(ps.purchasedAt, POLICY.refundDays) &&
      !ps.classIds.some(cid => ["수강완료", "노쇼"].includes(passBookingFor(ps, cid)?.status));
  }
  function passView() {
    refreshPasses();
    const passes = P.passes();
    const pts = Store.points();
    if (!passes.length) return `
      <div class="empty"><p>아직 구매한 패스가 없어요.<br>취미유형 검사로 나에게 맞는 클래스 3개를 추천받아 보세요.</p>
        <a class="btn btn-dark" href="#/quiz">1분 취미유형 검사</a> <a class="btn btn-ghost" href="#/pass">패스 둘러보기</a></div>`;
    return `
      ${passes.map(passBox).join("")}
      ${pts.length ? `
        <div class="panel">
          <h3>완주 포인트 내역</h3>
          ${pts.map(p => `<div class="summary-row"><span>${fmtDate(p.issued)} 지급 · ${fmtDate(p.exp)}까지</span><span>${p.used ? "사용함" : p.exp < TODAY ? "만료" : p.issued > TODAY ? "내일 지급" : "사용 가능"} · ${p.amount.toLocaleString()}P</span></div>`).join("")}
          <div class="note">5만 원 이상 결제 시 한 주문에 5,000P까지 쓸 수 있어요. 쿠폰과 함께 쓸 수 없어요. 실제 서비스에서는 완주 다음 날 지급되고, 시연에서는 바로 지급돼요.</div>
        </div>` : ""}`;
  }
  function passBox(ps) {
    const rows = ps.classIds.map((cid, i) => {
      const c = BY_ID[cid]; const b = passBookingFor(ps, cid);
      const changeable = b && b.status === "예약확정" && !ps.changes[cid] && b.date >= addDays(TODAY, POLICY.changeBefore);
      let action = "";
      if (ps.status === "이용중") {
        if (!b) action = `<a class="btn btn-dark btn-sm" href="#/class/${cid}?pass=${ps.id}">회차 예약</a>`;
        else if (b.status === "예약확정") action = `
          ${changeable ? `<a class="btn btn-ghost btn-sm" href="#/class/${cid}?pass=${ps.id}&change=${b.id}">일정 변경 (1회)</a>` : `<span class="muted" style="font-size:12px">${ps.changes[cid] ? "변경 1회 사용함" : "변경 기한 지남"}</span>`}
          <span class="demo-btns"><button data-demo="수강완료" data-bk="${b.id}">수강완료</button><button data-demo="노쇼" data-bk="${b.id}">노쇼</button></span>`;
      }
      return `
        <div class="booking">
          <a class="mini-thumb" href="#/class/${cid}">${img(photoOf(c), 160)}</a>
          <div class="info"><span>${i + 1}회차 · ${PASSES[ps.key].stages[i][0]}</span><b>${esc(c.title)}</b>
            <span>${b ? `${fmtDate(b.date, true)} ${b.time} · ${regionOf(c)}` : `${regionOf(c)} · 아직 예약 전`}</span></div>
          <span class="status ${!b || b.status === "노쇼" ? "cancel" : ""}">${b ? b.status : "예약 전"}</span>
          ${action}
        </div>`;
    }).join("");
    const done = ps.classIds.filter(cid => passBookingFor(ps, cid)?.status === "수강완료").length;
    const dday = Math.round((new Date(ps.expiresAt) - new Date(TODAY)) / 864e5);
    return `
      <div class="panel pass-box">
        <div class="pass-box-head">
          <div><small>${ps.status === "이용중" ? `D-${dday} · ${fmtDate(ps.expiresAt)} 만료` : ps.status}</small><h3>${esc(ps.name)}</h3></div>
          <div class="pass-progress"><b>${done}</b> / 3 완주<div class="progress"><i style="width:${done / 3 * 100}%"></i></div></div>
        </div>
        ${rows}
        <div class="pass-box-foot">
          <span class="muted">결제 ${won(ps.amount)} (정가 ${won(ps.list)} · 할인 ${Math.round(ps.rate * 100)}%${ps.pointsUsed ? ` · 포인트 ${ps.pointsUsed.toLocaleString()}P` : ""}) · 구매 ${fmtDate(ps.purchasedAt)}</span>
          ${refundable(ps) ? `<button class="btn btn-ghost btn-sm" data-refund="${ps.id}">전액 환불 (청약철회)</button>`
            : ps.status === "이용중" ? `<span class="muted" style="font-size:12px">환불 기간(구매 후 7일·1회차 수강 전)이 지났어요</span>` : ""}
        </div>
        ${ps.status === "이용중" ? `<div class="note">수강완료·노쇼 버튼은 시연용이에요. 실제 서비스에서는 호스트 출석 체크로 처리돼요.</div>` : ""}
      </div>`;
  }
  function passBind() {
    $$("[data-refund]").forEach(b => b.onclick = () => {
      if (!confirm("패스를 환불할까요? 예약한 회차도 함께 취소돼요.")) return;
      const id = b.dataset.refund;
      P.savePasses(P.passes().map(x => x.id === id ? { ...x, status: "환불" } : x));
      Store.set("bookings", Store.bookings().map(x => x.passId === id && x.status === "예약확정" ? { ...x, status: "취소" } : x));
      Store.restorePoints(id);
      track("pass_refund"); toast("전액 환불됐어요"); T.keepScroll(); render();
    });
    $$("[data-demo]").forEach(b => b.onclick = () => {
      const st = b.dataset.demo;
      Store.set("bookings", Store.bookings().map(x => x.id === b.dataset.bk ? { ...x, status: st } : x));
      settlePass(Store.bookings().find(x => x.id === b.dataset.bk).passId);
      T.keepScroll(); render();
    });
  }
  // 3회가 모두 끝나면: 노쇼 없이 완주 → 다음 날 5,000P (유효 60일) / 노쇼가 있으면 지급 없음
  function settlePass(pid) {
    const ps = P.passes().find(x => x.id === pid); if (!ps || ps.status !== "이용중") return;
    const sts = ps.classIds.map(cid => passBookingFor(ps, cid)?.status);
    if (!sts.every(s => s === "수강완료" || s === "노쇼")) return;
    const perfect = sts.every(s => s === "수강완료");
    P.savePasses(P.passes().map(x => x.id === pid ? { ...x, status: perfect ? "완주" : "종료", rewarded: perfect } : x));
    if (perfect) {
      // 실제 서비스: 완주 다음 날 지급. 시연은 날짜가 고정돼 있어 바로 지급한다
      const issued = TODAY;
      Store.set("points", [...Store.points(), { id: "PT-" + Date.now().toString(36), amount: POLICY.reward, issued, exp: addDays(issued, POLICY.rewardDays), passId: pid, used: false }]);
      track("pass_complete");
      toast("3회 완주! 5,000P가 지급됐어요");
    } else { track("pass_end_noshow"); toast("노쇼가 있어 완주 포인트는 지급되지 않아요"); }
  }
  hooks.myTabs = () => {
    const n = P.passes().filter(p => p.status === "이용중").length;
    return [{ key: "pass", label: "내 패스", count: n || "", view: passView, bind: passBind }];
  };

  // ===================== 재구매 푸시 · 알림함 (기획안 14쪽) =====================
  const PUSH_TOPICS = [
    "나는 어떤 취미가 맞을까? 1분 취미유형 검사",
    "겨울에 딱 맞는 실내 취미는? 1분 만에 찾아보기",
    "지난 클래스 어떠셨어요? 나에게 맞는 다음 클래스 3개",
  ];
  // 관리자: 첫 수강을 마친 고객에게 일괄 발송. 비교 그룹은 빼고, 회원당 월 2회까지, 매번 다른 주제
  function sendPushAll() {
    const month = TODAY.slice(0, 7);
    return T.CUSTOMERS.map(u => {
      T.Auth.ensure(u);
      const done = Store.getFor(u.id, "bookings", []).some(b => b.status === "수강완료");
      const group = Store.getFor(u.id, "group", "push");
      const ev = (t) => Store.setFor(u.id, "events", [...Store.getFor(u.id, "events", []), { t, at: new Date().toISOString(), group }]);
      if (!done) return `${u.name}: 첫 수강 전이라 제외`;
      if (group === "control") { ev("push_skipped"); return `${u.name}: 비교 그룹이라 미발송`; }
      const inbox = Store.getFor(u.id, "inbox", []);
      if (inbox.filter(n => n.month === month).length >= POLICY.pushPerMonth) return `${u.name}: 이번 달 한도(월 2회) 초과`;
      const topic = PUSH_TOPICS[inbox.length % PUSH_TOPICS.length];
      Store.setFor(u.id, "inbox", [{ id: "N-" + Date.now().toString(36) + u.id.slice(-2), title: topic, body: "질문 6개로 나의 취미유형과 추천 클래스 3개를 확인해 보세요.", month, sentAt: new Date().toISOString(), read: false }, ...inbox]);
      ev("push_sent");
      return `${u.name}: 발송 완료`;
    });
  }
  function renderBell() {
    const dot = $("#bellDot"); if (!dot) return;
    dot.classList.toggle("hidden", !P.inbox().some(n => !n.read));
  }
  function renderBellPop() {
    const pop = $("#bellPop"); const inbox = P.inbox();
    pop.innerHTML = `
      <div class="bell-head">알림</div>
      ${inbox.length ? inbox.map(n => `
        <button class="bell-item ${n.read ? "" : "unread"}" data-noti="${n.id}">
          <b>${esc(n.title)}</b><span>${esc(n.body)}</span>
        </button>`).join("") : `<div class="bell-empty">새 알림이 없어요</div>`}`;
    $$("[data-noti]", pop).forEach(b => b.onclick = () => {
      Store.set("inbox", P.inbox().map(n => n.id === b.dataset.noti ? { ...n, read: true } : n));
      track("push_open");
      pop.classList.add("hidden"); renderBell();
      go("#/quiz?from=push&restart=1");
    });
  }
  document.addEventListener("click", e => {
    const pop = $("#bellPop"); if (!pop) return;
    if (e.target.closest("#bellBtn")) { renderBellPop(); pop.classList.toggle("hidden"); return; }
    if (!e.target.closest("#bellPop")) pop.classList.add("hidden");
  });

  // ===================== 홈 팝업: 취미유형 검사 (로그인 + 첫 클래스 수강 완료 + 실험 그룹) =====================
  // 발표용으로 홈을 열 때마다 띄운다. 실제 운영에서는 첫 수강 14일 뒤 · 월 2회 이하로 제한한다.
  hooks.onHome = () => {
    const u = T.Auth.user(); if (!u || T.Auth.isAdmin()) return;
    const first = Store.bookings().filter(b => b.status === "수강완료").sort((a, b) => a.date.localeCompare(b.date))[0];
    if (!first) return;
    if (P.group() !== "push") { track("popup_skipped"); return; }
    const c = BY_ID[first.classId];
    track("popup_shown");
    // 플로팅 카드: 화면을 막지 않고 오른쪽 아래에 떠 있다. 닫으면 작은 버튼으로 접힌다
    const fp = document.createElement("div");
    fp.className = "float-pop";
    fp.innerHTML = `
      <div class="fp-card" role="dialog" aria-label="취미유형 검사 안내">
        <button class="fp-x" aria-label="접기">×</button>
        <div class="fp-photo">${img(photoOf(c), 640, c.title)}<span>${fmtDate(first.date)} 수강 완료</span></div>
        <div class="fp-body">
          <small>${esc(u.name)}님을 위한 1분 검사</small>
          <h3>첫 클래스, 즐거우셨나요?<br>다음엔 어떤 취미가 맞을까요?</h3>
          <p>'${esc(c.title)}'에 이어 들을 클래스를 찾아 드릴게요. 질문 6개면 나의 취미유형과 클래스 3개 세트를 추천해 드려요.</p>
          <button class="btn btn-primary btn-block" data-fp-go>1분 취미유형 검사 시작</button>
        </div>
      </div>
      <div class="fp-pill">
        <button class="fp-open" data-fp-open>1분 취미유형 검사</button>
        <button class="fp-close" data-fp-close aria-label="닫기">×</button>
      </div>`;
    document.body.appendChild(fp);
    setTimeout(() => fp.classList.add("show"), 600);   // 홈이 뜬 뒤 살짝 늦게 올라온다
    fp.querySelector(".fp-x").onclick = () => fp.classList.add("mini");
    fp.querySelector("[data-fp-open]").onclick = () => fp.classList.remove("mini");
    fp.querySelector("[data-fp-close]").onclick = () => fp.remove();
    fp.querySelector("[data-fp-go]").onclick = () => { track("popup_open"); fp.remove(); go("#/quiz?from=popup&restart=1"); };
  };

  // ===================== 화면: 관리자 (대시보드 · 운영 관리) =====================
  // #/admin        대시보드: 5조 재구매 문제 정의 보고서(17쪽 수정본)의 측정 지표·성과 지표·시범 운영·전제 조건으로 구성
  // #/admin/manage 운영 관리: 회원 그룹, 검사 푸시 발송, 시연 초기화, 내부 정책
  const GROUP_LABEL = { push: "실험 그룹", control: "비교 그룹" };
  const KB = Object.assign({ feeRate: 0.152, q180: [], coupon: [], gaps: [], channels: [], notif: [], deepReviews: 0 }, window.T202_KPI || {});
  // 기획안 결론 쪽 '측정 지표 · 현재 기준값' (2026년 5월 이전 첫 주문 회원 기준)
  const BASE = { r90: 24.2, gap: 135, r180: 36.7, contrib: 33500 };
  const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null;
  const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const median = arr => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

  function memberStats(u) {
    T.Auth.ensure(u);
    const get = (k, fb) => Store.getFor(u.id, k, fb);
    const ev = get("events", []); const n = t => ev.filter(e => e.t === t).length;
    const bookings = get("bookings", []); const passes = get("passes", []).filter(p => p.status !== "환불");
    const first = bookings.filter(b => b.status === "수강완료").sort((a, b) => a.date.localeCompare(b.date))[0];
    // 첫 구매 이후의 결제: 일반 예약(패스 회차 제외) + 패스 구매. 결제 횟수 기준
    const pays = [
      ...bookings.filter(b => b.id !== "BK-FIRST" && !b.passId && !["취소", "변경됨"].includes(b.status))
        .map(b => ({ date: (b.createdAt || TODAY).slice(0, 10), list: b.amount + (b.pointsUsed || 0), discount: 0, points: b.pointsUsed || 0 })),
      ...passes.map(p => ({ date: p.purchasedAt, list: p.list, discount: p.discount, points: p.pointsUsed || 0 })),
    ].sort((a, b) => a.date.localeCompare(b.date));
    const gapOf = p => daysBetween(first.date, p.date);
    const within = days => first ? pays.some(p => gapOf(p) <= days) : false;
    // 공헌이익(플랫폼 몫) = 정가 × 수수료율 − 할인 중 플랫폼 부담분(50%) − 사용한 포인트. 첫 구매 + 이후 1년
    const firstProfit = first ? (first.amount || 0) * KB.feeRate : 0;
    const profit = firstProfit + pays.filter(p => !first || gapOf(p) < 365).reduce((s, p) => s + p.list * KB.feeRate - p.discount * 0.5 - p.points, 0);
    const rewardPts = get("points", []).filter(p => p.passId);
    return {
      u, group: get("group", "push"), done: !!first,
      exposed: n("popup_shown") + n("push_sent") > 0, pushed: n("popup_shown") + n("push_sent") > 0,
      popup: n("popup_shown"), push: n("push_sent"),
      quiz: n("quiz_done") > 0, type: get("hobbyType", null),
      passBuy: passes.length > 0, pass: get("passes", [])[0],
      passEnded: passes.filter(p => ["완주", "종료"].includes(p.status)).length,
      passPerfect: passes.filter(p => p.status === "완주").length,
      ptIssued: rewardPts.length, ptUsed: rewardPts.filter(p => p.used).length,
      paid: pays.length, paid60: within(60), paid90: within(90), paid180: within(180), profit,
      gap: first && pays.length ? gapOf(pays[0]) : null,
      inboxMonth: get("inbox", []).filter(x => x.month === TODAY.slice(0, 7)).length, events: ev,
    };
  }
  function groupStats(rows, g) {
    const r = rows.filter(x => x.group === g && x.done);   // 대상: 첫 수강을 마친 회원
    const c = k => r.filter(x => x[k]).length;
    const s = k => r.reduce((a, x) => a + x[k], 0);
    return {
      n: r.length, exposed: c("exposed"), pushed: c("pushed"), quiz: c("quiz"), passBuy: c("passBuy"),
      perfect: r.filter(x => x.passPerfect > 0).length, ptUsedM: r.filter(x => x.ptUsed > 0).length,
      paid60: c("paid60"), paid90: c("paid90"),
      r60: pct(c("paid60"), r.length), r90: pct(c("paid90"), r.length), r180: pct(c("paid180"), r.length),
      gap: median(r.map(x => x.gap).filter(x => x != null)),
      profit: r.length ? Math.round(s("profit") / r.length) : null,
      quizRate: pct(c("quiz"), c("exposed")),
      passEnded: s("passEnded"), passPerfect: s("passPerfect"), ptIssued: s("ptIssued"), ptUsed: s("ptUsed"),
      notifPerMonth: r.length ? Math.round(s("inboxMonth") / r.length * 10) / 10 : 0,
    };
  }
  function adminTabs(cur) {
    return `<div class="admin-tabs">
      <a href="#/admin" class="${cur === "kpi" ? "on" : ""}">대시보드</a>
      <a href="#/admin/manage" class="${cur === "manage" ? "on" : ""}">운영 관리</a>
    </div>`;
  }
  const adminGate = () => `
    <div class="container empty" style="padding:100px 20px">
      <p>운영 지표는 관리자만 볼 수 있어요.</p>
      <button class="btn btn-dark" data-login>관리자로 로그인</button>
    </div>`;

  // 판정 배지: 아이콘 + 글자 (색만으로 구분하지 않는다)
  const badge = st => ({
    ok: `<span class="kbadge ok">✓ 목표 달성</span>`, up: `<span class="kbadge set">↗ 개선 중</span>`,
    no: `<span class="kbadge no">! 미달</span>`, safe: `<span class="kbadge ok">✓ 이상 없음</span>`,
    eq: `<span class="kbadge">= 차이 없음</span>`, wait: `<span class="kbadge">… 측정 전</span>`,
  })[st];
  // 차이 표시: 좋아진 방향이면 초록, 나빠지면 빨강
  function delta(v, unit, lowerBetter) {
    if (v == null) return "";
    const good = lowerBetter ? v < 0 : v > 0, bad = lowerBetter ? v > 0 : v < 0;
    const txt = unit === "원" ? `${v > 0 ? "+" : ""}${v.toLocaleString()}원` : unit === "일" ? `${v > 0 ? "+" : ""}${v}일` : `${v > 0 ? "+" : ""}${v}%p`;
    return `<span class="kdelta ${good ? "up" : bad ? "down" : ""}">${v > 0 ? "▲" : v < 0 ? "▼" : "–"} ${txt} <small>비교 그룹 대비</small></span>`;
  }
  // 측정 지표 카드: 실험 vs 비교 큰 숫자 + 막대 (파랑 = 실험 그룹, 주황 = 비교 그룹)
  // judge(a, b, d) → 배지 상태. 기본: 비교 그룹보다 좋으면 달성
  function kpiCompare({ tag, name, main, a, b, fmt, max, unit, lowerBetter, mean, base, target, judge }) {
    const ready = a != null && b != null;
    const d = ready ? Math.round((a - b) * 10) / 10 : null;
    const st = !ready ? "wait" : judge ? judge(a, b, d) : d === 0 ? "eq" : (lowerBetter ? d < 0 : d > 0) ? "ok" : "no";
    const row = (cls, label, v) => `
      <div class="kv ${cls}">
        <span><i class="sw ${cls}"></i>${label}</span>
        <strong>${v == null ? "–" : fmt(v)}</strong>
        <div class="kv-bar"><i style="width:${v == null || !max ? 0 : Math.min(100, v / max * 100)}%"></i></div>
      </div>`;
    return `
      <div class="kcard ${main ? "main" : ""}">
        <div class="kcard-top"><small>${tag}</small>${badge(st)}</div>
        <b>${name}</b>
        <div class="kv-grid">${row("a", "실험 그룹", a)}${row("b", "비교 그룹", b)}</div>
        ${delta(d, unit, lowerBetter)}
        <dl>
          <div><dt>목표</dt><dd>${target}</dd></div>
          <div><dt>현재 값</dt><dd>${base}</dd></div>
          <div><dt>의미</dt><dd>${mean}</dd></div>
        </dl>
      </div>`;
  }
  // 성과 지표(16쪽) 게이지 카드: 큰 숫자 + 목표선
  function kpiGauge({ tag, name, v, goal, color, target, base, st, foot }) {
    return `
      <div class="kcard">
        <div class="kcard-top"><small>${tag}</small>${badge(st)}</div>
        <b>${name}</b>
        <strong class="kbig" style="--c:${color}">${v == null ? "–" : v + "%"}</strong>
        <div class="gauge" style="--c:${color}">
          <i style="width:${v == null ? 0 : Math.min(100, v)}%"></i>
          ${goal != null ? `<em style="left:${goal}%"></em><span style="left:${goal}%">목표 ${goal}%</span>` : ""}
        </div>
        <dl><div><dt>목표</dt><dd>${target}</dd></div><div><dt>현재 값</dt><dd>${base}</dd></div></dl>
        ${foot ? `<p>${foot}</p>` : ""}
      </div>`;
  }
  // 실행 지표 한 줄: 라벨 + 큰 숫자 + 보조 설명
  const mrow = (label, value, sub, color) => `
    <div class="mrow"><span>${label}</span><strong style="${color ? `color:${color}` : ""}">${value}</strong>${sub ? `<small>${sub}</small>` : ""}</div>`;

  // 퍼널: 실험 그룹만 (비교 그룹은 검사 푸시·팝업을 받지 않아 검사·패스를 볼 수 없다)
  // 맨 위 '검사 푸시·팝업을 받은 회원'을 100%로 두고, 아래 단계는 그 대비 비율
  function funnelChart(A) {
    const steps = [
      ["검사 푸시·팝업을 받은 회원", "pushed", "첫 수강 14일 뒤 취미유형 검사 푸시 또는 홈 팝업"],
      ["취미유형 검사 완료", "quiz", "검사를 끝까지 마치고 추천 클래스 3개를 받은 회원"],
      ["추천 패스 구매", "passBuy", "추천받은 카테고리 패스를 산 회원 (환불 제외)"],
      ["노쇼 없이 3회 완주", "perfect", "완주 포인트 페이백 대상"],
      ["완주 포인트 사용", "ptUsedM", "기한(60일) 내에 다음 결제에 포인트를 쓴 회원"],
    ];
    const base = A[steps[0][1]];
    const bar = (k, i) => {
      const v = A[k], prev = i ? A[steps[i - 1][1]] : null;
      const p = base ? Math.round(v / base * 1000) / 10 : 0;
      const step = prev ? Math.round(v / prev * 1000) / 10 : 0;
      const tip = `실험 그룹 ${v.toLocaleString()}명 · 푸시·팝업 받은 ${base.toLocaleString()}명 중 ${p}%` +
        (i > 1 ? ` · 바로 위 ‘${steps[i - 1][0]}’ ${prev.toLocaleString()}명 중 ${step}%` : "");
      return `<div class="fbar a" data-tip="${tip}"><i style="width:${Math.max(p, v ? 1.5 : 0)}%"></i><em><b>${p}%</b> ${v.toLocaleString()}명</em></div>`;
    };
    return `
      <div class="legend"><span><i class="sw a"></i>실험 그룹 (검사 푸시 O)</span></div>
      <div class="funnel">
        <div class="frow fbase">
          <div class="flabel"><b>${steps[0][0]}</b><small>${steps[0][2]}</small></div>
          <div class="fbase-n"><strong>${base.toLocaleString()}명</strong><span>아래 단계 비율의 기준 (100%)</span></div>
        </div>${steps.slice(1).map(([label, k, desc], j) => { const i = j + 1; return `
        <div class="frow">
          <div class="flabel"><b>${label}</b><small>${desc}</small></div>
          <div class="fbars">${bar(k, i)}</div>
        </div>`; }).join("")}</div>
      <div class="note">막대 비율은 맨 위 ‘검사 푸시·팝업을 받은 회원’ ${base.toLocaleString()}명을 100%로 둔 값이에요. 비교 그룹은 검사 푸시·팝업을 받지 않아 검사와 패스를 볼 수 없어서 퍼널에 없어요. 두 그룹은 위 측정 지표(60일·90일 재구매율 등)로 비교해요.</div>`;
  }

  // ----- 작은 SVG 차트들 (툴팁: data-tip) -----
  function lineSvg({ labels, series, max, min = 0, unit = "%", height = 220, ticks, width = 560, right = 64, marker }) {
    const W = width, H = height, L = 36, R = right, T = 18, Bm = 28, N = labels.length;
    const x = i => L + (N === 1 ? 0 : i * (W - L - R) / (N - 1));
    const y = v => T + (1 - (v - min) / (max - min)) * (H - T - Bm);
    const step = (W - L - R) / Math.max(1, N - 1);
    const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${v}${unit}</text>`).join("");
    const xt = labels.map((l, i) => `<text x="${x(i)}" y="${H - 8}" class="ax" text-anchor="middle">${l}</text>`).join("");
    const lines = series.map(s => `
      <path d="${s.data.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("")}" class="ln" style="stroke:${s.color}"/>
      ${s.dots ? s.data.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" class="dot" style="fill:${s.color}"/>`).join("") : `<circle cx="${x(N - 1)}" cy="${y(s.data[N - 1])}" r="5" class="dot" style="fill:${s.color}"/>`}
      ${s.labels ? s.data.map((v, i) => `<text x="${x(i)}" y="${y(v) - 10}" class="val" text-anchor="middle">${v}</text>`).join("") : ""}
      ${s.end ? `<text x="${x(N - 1) + 10}" y="${y(s.data[N - 1]) + 5}" class="end big">${s.end}</text>` : ""}`).join("");
    const hits = labels.map((l, i) => `<rect x="${x(i) - step / 2}" y="${T}" width="${step}" height="${H - T - Bm}" class="hit"
      data-tip="${l} · ${series.map(s => `${s.name} ${s.data[i]}${unit}`).join(" · ")}"/>`).join("");
    const mk = marker ? `<line x1="${x(marker.i)}" x2="${x(marker.i)}" y1="${T}" y2="${H - Bm}" class="mk"/><text x="${x(marker.i) + 6}" y="${T + 12}" class="mk-t">${marker.label}</text>` : "";
    return `<svg viewBox="0 0 ${W} ${H}" class="line-chart" role="img">${grid}${xt}${mk}
      <line class="cross" x1="0" x2="0" y1="${T}" y2="${H - Bm}" style="display:none"/>${lines}${hits}</svg>`;
  }
  function barSvg({ items, color, max, unit = "", height = 220, refLine, refLabel, tip }) {
    const W = 560, H = height, L = 8, R = 8, T = 30, Bm = 28, N = items.length;
    const slot = (W - L - R) / N, bw = Math.min(56, slot * 0.62);
    const y = v => T + (1 - v / max) * (H - T - Bm);
    const bars = items.map((it, i) => {
      const cx = L + slot * i + slot / 2, top = y(it.v);
      return `<g data-tip="${tip(it)}" class="bar-g">
        <rect x="${cx - slot / 2}" y="${T}" width="${slot}" height="${H - T - Bm}" class="hit"/>
        <path d="M${cx - bw / 2},${H - Bm} V${top + 4} q0,-4 4,-4 H${cx + bw / 2 - 4} q4,0 4,4 V${H - Bm} Z" style="fill:${it.color || color}"/>
        <text x="${cx}" y="${top - 8}" class="val" text-anchor="middle">${unit === "%" ? it.v.toFixed(1) : it.v}${unit}</text>
        <text x="${cx}" y="${H - 8}" class="ax" text-anchor="middle">${it.label}</text></g>`;
    }).join("");
    const ref = refLine != null ? `<line x1="${L}" x2="${W - R}" y1="${y(refLine)}" y2="${y(refLine)}" class="ref"/><text x="${W - R}" y="${y(refLine) - 6}" class="ax" text-anchor="end">${refLabel}</text>` : "";
    return `<svg viewBox="0 0 ${W} ${H}" class="bar-chart" role="img"><line x1="${L}" x2="${W - R}" y1="${H - Bm}" y2="${H - Bm}" class="base"/>${bars}${ref}</svg>`;
  }

  // ----- 대시보드 데이터: 발표용 예시 시나리오 / 실시간 데모 -----
  // 예시 시나리오: 그룹당 1,000명을 가정한 가상의 시범 운영 결과 (실제 측정값 아님). 비교 그룹 = 보고서 현재 값
  const EXAMPLE = {
    A: { n: 1000, exposed: 940, pushed: 940, quiz: 312, passBuy: 92, perfect: 70, ptUsedM: 31, paid60: 224, paid90: 297,
         r60: 22.4, r90: 29.7, gap: 98, r180: 43.1, profit: 36800, quizRate: 33.2, passEnded: 92, passPerfect: 70, ptIssued: 70, ptUsed: 31, notifPerMonth: 1.8 },
    B: { n: 1000, exposed: 0, pushed: 0, quiz: 0, passBuy: 0, perfect: 0, ptUsedM: 0, paid60: 169, paid90: 242,
         r60: 16.9, r90: 24.2, gap: 135, r180: 36.7, profit: 33500, quizRate: null, passEnded: 0, passPerfect: 0, ptIssued: 0, ptUsed: 0, notifPerMonth: 0 },
    // 첫 구매 후 1~13주 누적 재구매율 (60일 ≈ 8.6주에서 22.4% vs 16.9%)
    weekly: { a: [2.9, 5.8, 8.6, 11.3, 13.9, 16.4, 18.8, 21.1, 23.3, 25.0, 26.7, 28.2, 29.7], b: [2.2, 4.4, 6.5, 8.5, 10.5, 12.4, 14.3, 16.0, 17.6, 19.3, 20.9, 22.6, 24.2] },
    // 판매 4주 시점 중간 점검 (15쪽)
    mid: { firstBook: 81.5, noshow: 3.4 },
  };
  const dashMode = () => sessionStorage.getItem("t202_dashMode") || "example";
  function dashData() {
    if (dashMode() === "example") return EXAMPLE;
    const rows = T.CUSTOMERS.map(memberStats);
    const A = groupStats(rows, "push"), B = groupStats(rows, "control");
    // 중간 점검: 패스 구매자 중 1회차를 예약한 비율, 패스 회차 노쇼율
    const ps = rows.flatMap(r => Store.getFor(r.u.id, "passes", []).filter(p => p.status !== "환불").map(p => ({ p, bk: Store.getFor(r.u.id, "bookings", []).filter(b => b.passId === p.id) })));
    const done = ps.flatMap(x => x.bk).filter(b => ["수강완료", "노쇼"].includes(b.status));
    return { A, B, weekly: null,
      mid: { firstBook: pct(ps.filter(x => x.bk.some(b => b.status !== "취소")).length, ps.length), noshow: pct(done.filter(b => b.status === "노쇼").length, done.length) } };
  }

  // 보고서(17쪽 수정본) 수치 — 발표 자료와 같은 숫자를 쓴다
  const REPORT = {
    q180: [["25Q1", 44.4], ["25Q2", 42.6], ["25Q3", 42.9], ["25Q4", 40.5], ["26Q1", 37.9], ["26Q2", 36.7]],
    coupon: [["쿠폰 없음", 24.4, 18840], ["3천 원", 23.3, 2030], ["5천 원", 23.9, 3157], ["8천 원", 23.9, 2069], ["1만 원", 24.8, 2436], ["1.2만 원", 25.1, 399], ["1.5만 원", 23.1, 425]],
  };

  function viewAdmin(ctx) {
    if (!T.Auth.isAdmin()) return adminGate();
    if (ctx.parts[1] === "manage") return viewManage();
    const ex = dashMode() === "example";
    const { A, B, weekly, mid } = dashData();
    const P = v => v + "%", D = v => v + "일", W = v => v.toLocaleString() + "원";
    const rateMax = Math.max(50, A.r180 || 0, B.r180 || 0);
    const cards = [
      kpiCompare({ tag: "핵심", main: true, name: "첫 구매 후 60일 내 재구매율", a: A.r60, b: B.r60, fmt: P, max: rateMax, unit: "%p",
        target: "비교 그룹 +5%p 이상", base: "16.9%", mean: "두 달 안에 다시 오는 비율",
        judge: (a, b, d) => d >= 5 ? "ok" : d > 0 ? "up" : d === 0 ? "eq" : "no" }),
      kpiCompare({ tag: "보조", name: "첫 구매 후 90일 내 재구매율", a: A.r90, b: B.r90, fmt: P, max: rateMax, unit: "%p",
        target: "비교 그룹보다 높게 유지", base: "24.2%", mean: "60일 효과가 이어지는지 확인" }),
      kpiCompare({ tag: "보조", name: "첫 재구매까지 걸린 기간 (중앙값)", a: A.gap, b: B.gap, fmt: D, max: 180, unit: "일", lowerBetter: true,
        target: "135일 → 60일 내로", base: "135일", mean: "짧을수록 좋음",
        judge: (a, b) => a <= 60 ? "ok" : a < b ? "up" : "no" }),
      kpiCompare({ tag: "참고", name: "180일 내 재구매율", a: A.r180, b: B.r180, fmt: P, max: rateMax, unit: "%p",
        target: "참고 지표 (목표 없음)", base: "36.7% (2026년 2분기 가입자)", mean: "장기 추이 점검",
        judge: (a, b, d) => d > 0 ? "up" : d === 0 ? "eq" : "no" }),
      kpiCompare({ tag: "감시", name: "첫 구매 회원 1명당 1년 공헌이익", a: A.profit, b: B.profit, fmt: W, max: Math.max(A.profit || 0, B.profit || 0, 1) * 1.15, unit: "원",
        target: "비교 그룹 대비 마이너스 없음", base: "33,500원", mean: "혜택 때문에 이익이 줄지 않는지 확인",
        judge: (a, b) => a >= b ? "safe" : "no" }),
    ];
    const comp = pct(A.passPerfect, A.passEnded), ptRate = pct(A.ptUsed, A.ptIssued);
    const quizRate = pct(A.quiz, A.pushed);
    const perf = [
      kpiGauge({ tag: "보조 · 맞춤 추천", name: "푸시 발송 대비 검사 완료율", v: quizRate, goal: null, color: "#00b894",
        target: "측정 후 설정", base: "기준값 없음, 시범 첫 달 측정", st: A.pushed ? "up" : "wait",
        foot: `검사 완료 ${A.quiz.toLocaleString()}명 / 푸시·팝업 받은 회원 ${A.pushed.toLocaleString()}명` }),
      kpiGauge({ tag: "보조 · 작은 혜택", name: "노쇼 없는 3회 완주율", v: comp, goal: 70, color: "#6a4ce2",
        target: "70% 이상", base: "현재 기준 계산값 64.1%", st: comp == null ? "wait" : comp >= 70 ? "ok" : "no",
        foot: `실험 그룹 · 완주 ${A.passPerfect.toLocaleString()}개 / 끝난 패스 ${A.passEnded.toLocaleString()}개` }),
      kpiGauge({ tag: "보조 · 작은 혜택", name: "완주 포인트 사용률 (60일 내)", v: ptRate, goal: 40, color: "#f2a600",
        target: "40% 이상", base: "제안값", st: ptRate == null ? "wait" : ptRate >= 40 ? "ok" : "no",
        foot: `실험 그룹 · 사용 ${A.ptUsed.toLocaleString()}건 / 지급 ${A.ptIssued.toLocaleString()}건 · 5,000P · 유효 60일` }),
    ];
    const fmtP = v => v == null ? "–" : v + "%";
    const nt = KB.notif;
    const sampleNeed = 1000, sampleNow = Math.min(A.n, B.n);
    return `
      <div class="container admin-page">
        ${adminTabs("kpi")}
        <div class="admin-head">
          <div>
            <h1>카테고리 패스 대시보드</h1>
            <p class="muted">목표는 <b class="ink">재구매 기간 단축 · 첫 재구매 135일 → 60일 내로</b>. 성과 기준은 패스 판매가 아니라 푸시 후 결제예요.</p>
          </div>
          <div class="admin-meta">
            <div class="seg" role="tablist" aria-label="데이터 보기">
              <button class="${ex ? "on" : ""}" data-mode="example">예시 시나리오</button>
              <button class="${ex ? "" : "on"}" data-mode="live">실시간 데모</button>
            </div>
          </div>
        </div>
        <div class="mode-bar ${ex ? "ex" : ""}">
          <div>${ex ? `<b>예시 데이터</b> 그룹당 1,000명을 가정한 발표용 가상 결과예요. 비교 그룹 값은 보고서의 현재 값으로 두었어요.`
                   : `<b>실시간 데모</b> 데모 회원 ${A.n + B.n}명(실험 ${A.n} · 비교 ${B.n})의 실제 행동으로 계산해요. 표본이 적어 판정은 참고용이에요.`}</div>
          <span>기준일 ${TODAY}</span>
        </div>

        <section class="admin-sec first">
          <div class="sec-tag">측정 지표 · 재구매 기간 단축을 확인하는 지표</div>
          <h2>첫 재구매를 앞당기고 있나요?</h2>
          <div class="kgrid k5">${cards.join("")}</div>
          <div class="note">60일을 핵심으로 삼은 이유: 6개월 시범 안에 결과를 판단하려면 관찰 기간이 짧아야 해요. 90일은 효과가 일시적인지 확인하는 보조 지표예요. 결제율은 수강 횟수가 아닌 결제 횟수 기준이에요.</div>
        </section>

        ${weekly ? `
        <section class="admin-sec">
          <h2>주차별 누적 재구매율 · 실험 그룹 vs 비교 그룹</h2>
          <p class="muted">첫 구매 후 주차마다 다시 결제한 회원 누적 비율이에요. 점선이 핵심 지표 기준인 60일이에요.</p>
          <div class="legend"><span><i class="sw a"></i>실험 그룹 (푸시 O)</span><span><i class="sw b"></i>비교 그룹 (푸시 X)</span></div>
          <div class="chart-box wide">${lineSvg({ labels: weekly.a.map((_, i) => `${i + 1}주`), max: 35, ticks: [0, 10, 20, 30], height: 300, width: 1180, right: 120,
            marker: { i: 60 / 7 - 1, label: "60일 · 22.4% vs 16.9%" },
            series: [{ name: "비교 그룹", data: weekly.b, color: "var(--c-b)", end: `비교 ${weekly.b.at(-1)}%` }, { name: "실험 그룹", data: weekly.a, color: "var(--c-a)", end: `실험 ${weekly.a.at(-1)}%` }] })}</div>
        </section>` : ""}

        <section class="admin-sec">
          <div class="sec-tag">성과 지표 · 해결 방향별</div>
          <h2>세 가지 해결 방향이 제대로 돌아가나요?</h2>
          <div class="kgrid">${perf.join("")}</div>
          <div class="sol-grid" style="margin-top:16px">
            <div class="sol s1">
              <div class="sol-head"><b>맞춤 추천</b><small>첫 수강 뒤 맞는 다음 클래스 제안</small></div>
              ${mrow("취미유형 검사 푸시를 받은 회원", A.pushed.toLocaleString() + "명", "첫 수강 14일 뒤 발송 · 월 2회 이하, 매번 다른 주제")}
              ${mrow("검사 → 추천 세트 → 패스 구매", fmtP(pct(A.passBuy, A.quiz)), `패스 구매 ${A.passBuy.toLocaleString()}명 / 검사 완료 ${A.quiz.toLocaleString()}명`)}
              ${mrow("회원 1명당 월 검사 알림", A.notifPerMonth + "건", "알림의 양이 아닌 내용 · 지금 분기 알림 56건")}
            </div>
            <div class="sol s2">
              <div class="sol-head"><b>작은 혜택</b><small>큰 할인 대신 결제 할인 + 완주 포인트</small></div>
              ${mrow("패스 결제 할인", "5% / 10%", "정가 합계 25만 원 미만 5%, 이상 10%")}
              ${mrow("완주 포인트 지급", A.ptIssued.toLocaleString() + "건", "노쇼 없이 3회 수강 시 다음 날 5,000P")}
              ${mrow("1명당 공헌이익 (감시)", A.profit != null && B.profit != null ? (A.profit >= B.profit ? "✓ 마이너스 없음" : "! 마이너스") : "–", "판단 기준: 푸시 그룹이 비교 그룹 이상", A.profit >= B.profit ? "#0a8a1f" : "var(--bad)")}
            </div>
            <div class="sol s3">
              <div class="sol-head"><b>무작위 비교 그룹</b><small>일부는 푸시를 보내지 않고 두 그룹 비교</small></div>
              ${mrow("실험 그룹 : 비교 그룹", `${A.n.toLocaleString()} : ${B.n.toLocaleString()}`, "푸시 대상 첫 수강자 중 무작위로 나눔")}
              ${mrow("표본 확보", `${fmtP(Math.min(100, pct(sampleNow, sampleNeed)))}`, `+5%p 확인에 그룹당 약 1,000명 필요 · 서울 첫 구매자 월 약 604명`)}
              ${mrow("비교 그룹이 받은 푸시", B.pushed.toLocaleString() + "명", B.pushed ? "! 비교 그룹에 푸시가 섞였어요" : "✓ 섞이지 않았어요 · 검사·패스 노출 없음", B.pushed ? "var(--bad)" : "#0a8a1f")}
            </div>
          </div>
          <h3 class="sub-h">검사부터 완주 포인트 사용까지</h3>
          ${funnelChart(A)}
        </section>

        <section class="admin-sec">
          <div class="sec-tag">시범 운영 점검 · 서울 179개 클래스</div>
          <h2>시범 운영이 계획대로 가고 있나요?</h2>
          <div class="pilot">
            ${[["준비", "4주", "호스트 모집, 커리큘럼, 기능 개발, 약관·법률 검토"], ["판매", "8주", "서울 첫 수강자에게 검사 푸시, 비교 그룹 분리"], ["관찰", "6개월", "60일·90일 결제율, 검사 완료율, 완주율, 포인트 사용률"], ["판단", "2주", "확대·수정·중단 결정"]]
              .map(([t, d, s], i) => `<div class="pstep ${i === 1 ? "on" : ""}"><b>${t} <small>${d}</small></b><span>${s}</span></div>`).join("")}
          </div>
          <div class="mid-grid">
            <div class="stat s1"><span>4주 중간 점검 · 1회차 예약률</span><strong>${fmtP(mid.firstBook)}</strong><small>패스 구매자 중 첫 회차를 예약한 비율</small></div>
            <div class="stat s2"><span>4주 중간 점검 · 노쇼율</span><strong>${fmtP(mid.noshow)}</strong><small>패스 회차 기준 · 3회 완주율 70% 목표와 연결</small></div>
            <div class="stat s3"><span>시범 지역</span><strong>서울 179개</strong><small>전체 320개의 56% · 베이킹 46 · 공예 25 · 쿠킹 37</small></div>
          </div>
          <h3 class="sub-h">전제 조건 · 시범과 함께 챙길 운영 조건</h3>
          <div class="pre-grid">
            <div class="pre"><small>발견한 문제</small><b>심화반 요청은 많은데 다음 단계 클래스는 없음</b><strong>${KB.deepReviews || 187}건</strong><span>"심화반 듣고 싶어요" 리뷰 · 심화반 0개</span><em>패스에 반영 · 커리큘럼 3회차에 심화 단계 포함</em></div>
            <div class="pre"><small>발견한 문제</small><b>주말 쏠림과 평일 폐강</b><strong>96% · 34.6%</strong><span>대기 신청 중 주말 비중 · 평일 회차 인원 미달 폐강 (주말 매진율 5.7% → 10.5%)</span><em>패스에 반영 · 평일 회차 혜택 또는 패스 전용 주말 좌석 검토</em></div>
            <div class="pre dark"><small>선행 조건</small><b>안드로이드 결제 오류 (2026년 6~8월)</b><strong>61% → 34~39%</strong><span>예약 후 결제 전환 · 약 3,500건 손실</span><em>시범 시작 전에 반드시 해결. 오류가 남아 있으면 비교 결과도 왜곡</em></div>
          </div>
        </section>
      </div>
      <div class="ktip hidden" id="ktip"></div>`;
  }

  function viewManage() {
    const rows = T.CUSTOMERS.map(memberStats);
    return `
      <div class="container admin-page">
        ${adminTabs("manage")}
        <div class="admin-head"><div>
          <h1>운영 관리</h1>
          <p class="muted">실제 운영에서는 회원 ID로 무작위 배정하고, 배정 후에는 바꾸지 않아요. 아래 '변경'은 시연용이에요.</p>
        </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start">
            <button class="btn btn-dark btn-sm" id="pushAll">첫 수강 회원에게 검사 푸시 발송</button>
            <button class="btn btn-ghost btn-sm" id="resetDemo">시연 데이터 전체 초기화</button>
          </div>
        </div>
        <div class="table-wrap"><table class="admin-table">
          <thead><tr><th>회원</th><th>상태</th><th>실험 그룹</th><th>팝업 노출</th><th>이번 달 푸시</th><th>검사 결과</th><th>패스</th><th>결제</th></tr></thead>
          <tbody>${rows.map(r => `
            <tr>
              <th>${esc(r.u.name)}</th>
              <td>${r.done ? "첫 수강 완료" : "<span class='muted'>신규 · 수강 전</span>"}</td>
              <td><span class="grp ${r.group}">${GROUP_LABEL[r.group]}</span> <button class="link-btn" data-flip="${r.u.id}">변경</button></td>
              <td>${r.popup}</td>
              <td>${r.inboxMonth} / ${POLICY.pushPerMonth}</td>
              <td>${r.type ? TYPES[r.type].name : "<span class='muted'>–</span>"}</td>
              <td>${r.pass ? `${esc(r.pass.name)} <small class="muted">${r.pass.status}</small>` : "<span class='muted'>–</span>"}</td>
              <td>${r.paid}건</td>
            </tr>`).join("")}</tbody></table></div>
        <div class="note">발송 조건: 첫 수강 14일 뒤 · 회원당 월 2회 이하 · 매번 다른 주제 · 비교 그룹 제외</div>

        <div class="admin-cols">
          <div class="panel">
            <h3>내부 정책 (고객 비공개)</h3>
            <div class="summary-row"><span>패스 할인 비용 분담</span><span>플랫폼 : 호스트 = 5 : 5</span></div>
            <div class="summary-row"><span>플랫폼 실부담</span><span>정가의 2.5% 또는 5%</span></div>
            <div class="summary-row"><span>호스트 정산액 변화</span><span>5% 구간 약 −2% · 10% 구간 약 −4%</span></div>
            <div class="summary-row"><span>패스 1개 공헌이익</span><span>정가 수업 1.8~1.9회분</span></div>
          </div>
          <div class="panel">
            <h3>시범 운영 일정</h3>
            <div class="summary-row"><span>1 준비</span><span>4주 · 호스트 모집, 커리큘럼, 약관·법률 검토</span></div>
            <div class="summary-row"><span>2 판매</span><span>8주 · 서울 첫 수강자 대상, 4주 차 중간 점검</span></div>
            <div class="summary-row"><span>3 관찰</span><span>6개월 · 60일·90일 결제율 추적</span></div>
            <div class="summary-row"><span>4 판단</span><span>2주 · 확대·수정·중단 결정</span></div>
          </div>
        </div>
      </div>`;
  }

  function bindAdmin(ctx) {
    if (!T.Auth.isAdmin()) return;
    if (ctx.parts[1] === "manage") return bindManage();
    $$("[data-mode]").forEach(b => b.onclick = () => { sessionStorage.setItem("t202_dashMode", b.dataset.mode); T.keepScroll(); render(); });
    // 차트 툴팁 (막대·꺾은선 공통)
    const tip = $("#ktip");
    $$("[data-tip]").forEach(el => {
      const cross = el.closest("svg")?.querySelector(".cross");
      el.addEventListener("mousemove", e => {
        tip.textContent = el.dataset.tip; tip.classList.remove("hidden");
        tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = e.clientY + 14 + "px";
        if (cross) {
          const cx = +el.getAttribute("x") + +el.getAttribute("width") / 2;
          cross.setAttribute("x1", cx); cross.setAttribute("x2", cx); cross.style.display = "";
        }
      });
      el.addEventListener("mouseleave", () => { tip.classList.add("hidden"); if (cross) cross.style.display = "none"; });
    });
  }
  function bindManage() {
    $("#pushAll").onclick = () => {
      const res = sendPushAll();
      T.keepScroll(); render();   // 표를 새로 그린 뒤 결과창을 띄운다 (render 는 열린 모달을 닫는다)
      T.openModal(`<div class="modal-body"><small class="muted">검사 푸시 발송 결과</small>
        <h2>${res.filter(r => r.endsWith("발송 완료")).length}명에게 보냈어요</h2>
        ${res.map(r => `<div class="summary-row"><span>${esc(r.split(": ")[0])}</span><span>${esc(r.split(": ")[1])}</span></div>`).join("")}
        <div class="note">받은 회원으로 로그인하면 헤더 종 아이콘에서 알림을 볼 수 있어요.</div></div>`, "modal-sm");
    };
    $$("[data-flip]").forEach(b => b.onclick = () => {
      const id = b.dataset.flip; const g = Store.getFor(id, "group", "push");
      Store.setFor(id, "group", g === "push" ? "control" : "push");
      toast("그룹을 바꿨어요 (시연용)"); T.keepScroll(); render();
    });
    $("#resetDemo").onclick = () => {
      if (!confirm("모든 데모 회원의 예약·패스·포인트·알림·기록을 처음 상태로 되돌릴까요?")) return;
      T.DEMO_USERS.forEach(u => { Store.clearFor(u.id); T.Auth.seed(u); });
      Store.clearFor("guest");
      sessionStorage.clear(); renderBell(); toast("처음 상태로 되돌렸어요"); T.keepScroll(); render();
    };
  }

  // ===================== 라우트 등록 =====================
  Object.assign(ROUTES, {
    quiz: [viewQuiz, bindQuiz],
    pass: [ctx => ctx.parts[1] ? viewPassSet(ctx) : viewPass(ctx), ctx => ctx.parts[1] && bindPassSet(ctx)],   // #/pass · #/pass/:key
    "pass-checkout": [viewPassCheckout, bindPassCheckout],
    "pass-done": [viewPassDone],
    admin: [viewAdmin, bindAdmin],
  });

  // 계정이 바뀌거나 화면이 바뀔 때마다 알림 표시를 다시 그린다
  hooks.afterRender = () => renderBell();
})();
