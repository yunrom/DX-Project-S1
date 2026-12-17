"""CSV 원본 데이터를 웹사이트용 JS 데이터 파일(site/data/*.js)로 변환한다.

실행: python tools/build_data.py
- file:// 로 바로 열 수 있도록 JSON 대신 `window.T202_xxx = ...` 형태의 JS로 내보낸다.
- 기준일(TODAY) 이후의 '모집중' 회차만 예약 가능한 일정으로 내보낸다.
"""
import csv
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data"
TODAY = "2026-12-15"

F_ORDERS = ROOT / "[더클래스202] 원데이클래스 운영 데이터 10만건 - [더클래스202] 원데이클래스 운영 데이터 10만건.csv"
F_CLASS = ROOT / "더클래스202_추가데이터_퍼널_마케팅비_공급 - 03_클래스마스터.csv"
F_SESS = ROOT / "더클래스202_추가데이터_퍼널_마케팅비_공급 - 04_클래스회차.csv"
F_VOC = ROOT / "더클래스202_VOC - 06_VOC_정성데이터.csv"


def read(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def write_js(name, var, data):
    OUT.mkdir(parents=True, exist_ok=True)
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    (OUT / name).write_text(f"window.{var}={body};\n", encoding="utf-8")
    print(f"  {name}: {len(body)/1024:.0f} KB")


def main():
    classes = read(F_CLASS)
    orders = read(F_ORDERS)
    sessions = read(F_SESS)
    voc = read(F_VOC)

    # 주문 기반 클래스 통계: 누적 수강 인원, 평균 평점, 주말 비중
    stat = defaultdict(lambda: {"students": 0, "orders": 0, "rsum": 0, "rcnt": 0, "recent": 0})
    for o in orders:
        s = stat[o["클래스ID"]]
        if o["주문상태"] in ("수강완료", "노쇼", "예약확정"):
            s["orders"] += 1
            s["students"] += int(o["수강인원"] or 0)
            if o["주문일자"] >= "2026-09-01":
                s["recent"] += 1
        if o["평점"]:
            s["rsum"] += float(o["평점"])
            s["rcnt"] += 1

    # 리뷰(수강리뷰만), 회원ID는 마스킹
    reviews = defaultdict(list)
    cat_of = {c["클래스ID"]: c["카테고리"] for c in classes}
    type_of = {}
    for c in classes:
        m = re.match(r"\[(.+?)\]\s*(.+?)\s*#\d+$", c["클래스명"])
        type_of[c["클래스ID"]] = (m.group(2) if m else c["클래스명"]).replace("원데이 원데이", "원데이").replace(" 원데이", "")
    for v in voc:
        if v["출처"] != "수강리뷰":
            continue
        uid = v["회원ID"]
        reviews[v["클래스ID"]].append({
            "d": v["작성일"],
            "r": float(v["평점"]) if v["평점"] else None,
            "u": uid[:5] + "**" + uid[-2:] if uid else "회원",
            "t": fit_review(v["내용"], cat_of.get(v["클래스ID"], ""), type_of.get(v["클래스ID"], "")),
        })
    for lst in reviews.values():
        lst.sort(key=lambda x: x["d"], reverse=True)

    # 예약 가능한 회차: 기준일 이후 모집중
    upcoming = defaultdict(list)
    for s in sessions:
        if s["회차상태"] == "모집중" and s["수강일"] >= TODAY:
            upcoming[s["클래스ID"]].append({
                "id": s["회차ID"], "d": s["수강일"], "w": s["요일"], "t": s["시작시간"],
                "cap": int(s["정원"]), "bk": int(s["예약인원"]), "wait": int(s["대기신청수"]),
            })
    for lst in upcoming.values():
        lst.sort(key=lambda x: (x["d"], x["t"]))

    out = []
    for c in classes:
        cid = c["클래스ID"]
        m = re.match(r"\[(.+?)\]\s*(.+?)\s*#\d+$", c["클래스명"])
        title = m.group(2) if m else c["클래스명"]
        title = title.replace("원데이 원데이", "원데이")
        st = stat[cid]
        out.append({
            "id": cid,
            "title": title,
            "type": title.replace(" 원데이", ""),
            "cat": c["카테고리"],
            "region": c["지역"],
            "price": int(c["1인정가"]),
            "cap": int(c["정원"]),
            "min": int(c["최소개설인원"]),
            "dur": int(c["소요시간_분"]),
            "host": c["호스트ID"],
            "hostType": c["호스트유형"],
            "hostResp": float(c["호스트평균응답시간_시간"]),
            "since": c["입점일"],
            "students": st["students"],
            "orders": st["orders"],
            "recent": st["recent"],
            "rating": round(st["rsum"] / st["rcnt"], 2) if st["rcnt"] else None,
            "ratingCnt": st["rcnt"],
            "reviewCnt": len(reviews[cid]),
        })

    print("데이터 생성:")
    write_js("classes.js", "T202_CLASSES", out)
    write_js("sessions.js", "T202_SESSIONS", upcoming)
    write_js("reviews.js", "T202_REVIEWS", reviews)
    write_js("meta.js", "T202_META", {"today": TODAY, "classCount": len(out),
                                       "orderCount": len(orders), "reviewCount": sum(len(v) for v in reviews.values())})
    write_js("kpi.js", "T202_KPI", kpi_baseline(orders))


# 관찰 기간 6개월 = 첫 주문 후 182일까지. js/pass.js 의 RULE.obsDays 와 같은 값
OBS_DAYS = 182

# 수강리뷰 원문은 종류와 상관없이 같은 문장 틀을 써서, 결과물이 없는 클래스(뷰티·음악·액티비티)나
# 먹고 끝나는 쿠킹에 "포장", "만들기 성공", "집에 두니" 같은 말이 붙는다. 종류에 맞게 고친다.
EXPERIENCE = {"뷰티_퍼스널컬러", "음악_댄스", "액티비티_스포츠"}


# "○○ 색 고르는 단계가 제일 재밌었어요"가 어울리는 클래스 (색을 직접 고르는 종류)
COLOR_TYPES = {"캔들", "향수", "가죽지갑", "레터링케이크", "마카롱", "오일파스텔", "수채화", "아크릴 무드등", "꽃다발",
               "센터피스", "드라이플라워 리스", "퍼스널컬러 진단", "메이크업 원포인트", "도자기 물레", "테라리움"}


def fit_review(t, cat, typ=""):
    t = t.replace("었었", "었")   # "재밌었었습니다" → "재밌었습니다"
    if typ and typ not in COLOR_TYPES:
        t = re.sub(r"(?:(?:근데|참고로|솔직히|그리고|음) )?" + re.escape(typ) + r" 색 고르는 단계가 제일 재밌었(?:어요|습니다)[!~.]*(?: ?ㅎㅎ)?\s*", "", t).strip()
    if cat in EXPERIENCE:
        t = re.sub(r"말고 다른 것도 만들어보고 싶어요", "말고 다른 클래스도 들어 보고 싶어요", t)
        t = re.sub(r"그래도 (.+?) 결과물은 마음에 들어요", r"그래도 \1 수업 자체는 만족해요", t)
        t = t.replace("수다 떨면서 만드니까", "수다 떨면서 하니까")
        t = t.replace("썸네일 사진 결과물은 초보가 만들 수 있는 수준이 아니에요", "광고 영상처럼 따라 하기엔 초보에겐 어려웠어요")
        t = t.replace("인스타 광고 사진이랑 실제 결과물이 많이 달라서", "인스타 광고랑 실제 수업이 많이 달라서")
        t = t.replace("재료가 넉넉하고", "장비가 넉넉하고").replace("재료가 모자라서", "장비가 모자라서")
        t = t.replace("재료 퀄리티가 사진보다 떨어졌어요", "장비 상태가 사진보다 별로였어요").replace("재료 세팅을", "장비 세팅을")
        t = t.replace("재료를 좀 더 좋은 걸로", "장비를 좀 더 좋은 걸로").replace("재료비 생각하면", "장비 생각하면")
        t = t.replace("결과물은 괜찮았는데", "수업은 괜찮았는데").replace("앞치마나 장갑 같은 기본 준비물이", "기본 준비물이")
        t = re.sub(r" 만들기 성공", " 성공", t)
        t = re.sub(r"포장까지 예쁘게 해주셔서 선물하기 좋았어요", "진행이 매끄러워서 시간 가는 줄 몰랐어요", t)
        t = t.replace("완성하고 나니 뿌듯함이", "끝나고 나니 뿌듯함이")
        t = re.sub(r"완성한 (.+?) 집에 두니 볼 때마다 기분 좋아요", r"\1 하고 나니 하루 종일 기분 좋았어요", t)
        t = re.sub(r"똥손인데도 (.+?) 예쁘게 완성했어요", r"처음인데도 \1 끝까지 해냈어요", t)
    elif cat == "쿠킹_음료":
        t = re.sub(r"완성한 (.+?) 집에 두니 볼 때마다 기분 좋아요", r"배운 \1 집에서 다시 해 보니 뿌듯해요", t)
        t = re.sub(r"똥손인데도 (.+?) 예쁘게 완성했어요", r"똥손인데도 \1 맛있게 완성했어요", t)
        t = t.replace("포장까지 예쁘게 해주셔서 선물하기 좋았어요", "남은 건 포장해 주셔서 집에서도 맛봤어요")
    return t


def kpi_baseline(orders):
    """대시보드용 기준값·근거 데이터 (기획안 '근거 1~3'과 '측정 지표'를 데이터에서 다시 계산).

    - 회원의 첫 주문 = 주문일자가 가장 이른 주문 (주문 상태 무관, 결제 횟수 기준)
    - 두 번째 주문 = 첫 주문 다음 날 이후의 주문
    """
    import statistics
    from datetime import date
    d = date.fromisoformat
    F_FUN = ROOT / "더클래스202_추가데이터_퍼널_마케팅비_공급 - 01_퍼널로그_일별.csv"
    F_MK = ROOT / "더클래스202_추가데이터_퍼널_마케팅비_공급 - 02_마케팅비_일별캠페인.csv"
    F_VOC = ROOT / "더클래스202_VOC - 06_VOC_정성데이터.csv"

    def quarter(day):
        return f"{day[2:4]}Q{(int(day[5:7]) - 1) // 3 + 1}"

    by = defaultdict(list)
    for o in orders:
        by[o["회원ID"]].append(o)
    for os in by.values():
        os.sort(key=lambda o: (o["주문일자"], o["주문ID"]))

    # 근거 2 · 가입(첫 주문) 분기별 180일 안 재구매율 (25Q1 ~ 26Q2)
    q180 = defaultdict(lambda: [0, 0])
    # 측정 지표 · 90일 안 두 번째 구매 (2026년 5월 이전 첫 주문 회원)
    r90 = [0, 0]
    # 측정 지표 · 신규 1명의 첫 1년 공헌이익 (1년을 다 볼 수 있는 2025-11 이전 첫 주문 회원)
    contrib = []
    # 감시 지표 · 첫 주문 후 6개월(관찰 기간) 1인당 공헌이익(첫 주문 포함)·재구매 결제 건수·실결제금액 (2026년 6월 이전 첫 주문 회원)
    m6 = []
    # 근거 3 · 첫 주문 쿠폰 금액별 90일 안 재구매율
    coupon = defaultdict(lambda: [0, 0])
    # 근거 1 · 5회 이상 산 회원의 구매 차수별 간격
    gaps = defaultdict(list)
    for os in by.values():
        f = os[0]
        later = [(d(o["주문일자"]) - d(f["주문일자"])).days for o in os[1:]]
        later = [g for g in later if g >= 1]
        qk = quarter(f["주문일자"])
        if qk <= "26Q2":
            q180[qk][0] += 1
            q180[qk][1] += any(g <= 180 for g in later)
        if f["주문일자"] < "2026-05-01":
            hit = any(g <= 90 for g in later)
            r90[0] += 1; r90[1] += hit
            c = int(f["쿠폰할인액"] or 0)
            if c in (0, 3000, 5000, 8000, 10000, 12000, 15000):
                coupon[c][0] += 1; coupon[c][1] += hit
        if f["주문일자"] <= "2025-11-30":
            contrib.append(sum(int(o["공헌이익"]) for o in os if (d(o["주문일자"]) - d(f["주문일자"])).days < 365))
        if f["주문일자"] < "2026-06-01":
            win = [o for o in os if (d(o["주문일자"]) - d(f["주문일자"])).days <= OBS_DAYS]
            rep = [o for o in win[1:] if o["주문상태"] != "취소" and d(o["주문일자"]) > d(f["주문일자"])]   # 두 번째 주문 = 첫 주문 다음 날 이후
            m6.append((sum(int(o["공헌이익"]) for o in win), len(rep), sum(int(o["실결제금액"]) for o in rep)))
        if len(os) >= 5:
            for i in range(4):
                gaps[i].append((d(os[i + 1]["주문일자"]) - d(os[i]["주문일자"])).days)

    # 근거 1 · 유입채널별 예약 전환 (예약시작 ÷ 클래스상세조회)
    ch = defaultdict(lambda: [0, 0])
    for r in read(F_FUN):
        ch[r["유입채널"]][0] += int(r["클래스상세조회"]); ch[r["유입채널"]][1] += int(r["예약시작"])
    channels = sorted(({"name": k.replace("앱푸시_CRM", "앱푸시").replace("유튜브_블로그", "유튜브·블로그"),
                        "rate": round(v[1] / v[0] * 100, 1)} for k, v in ch.items()), key=lambda x: -x["rate"])

    # 근거 1 · 회원 1명당 분기 알림 수 (CRM 발송 수 ÷ 그 분기까지 누적 회원 수, 25Q1 ~ 26Q3)
    crm = defaultdict(int)
    for r in read(F_MK):
        if r["비용유형"] == "CRM":
            crm[quarter(r["일자"])] += int(r["노출수"])
    members_by_q = defaultdict(set)
    for o in orders:
        members_by_q[quarter(o["주문일자"])].add(o["회원ID"])
    seen, notif = set(), []
    for qk in sorted(crm):
        seen |= members_by_q[qk]
        if qk <= "26Q3":
            notif.append({"q": qk, "n": round(crm[qk] / len(seen), 1)})

    # 근거 1 · "다음엔 심화반 듣고 싶어요" 리뷰 수
    voc = read(F_VOC)
    deep = sum(1 for v in voc if v["출처"] == "수강리뷰" and "심화반" in v["내용"])

    paid = sum(int(o["실결제금액"]) for o in orders if o["주문상태"] != "취소")
    fee = sum(int(o["플랫폼수수료"]) for o in orders if o["주문상태"] != "취소")
    calc = {
        "r90": round(r90[1] / r90[0] * 100, 1),
        "contrib1y": round(statistics.mean(contrib)),
        "q180": [{"q": k, "n": v[0], "r": round(v[1] / v[0] * 100, 1)} for k, v in sorted(q180.items())],
        "coupon": [{"c": k, "n": v[0], "r": round(v[1] / v[0] * 100, 1)} for k, v in sorted(coupon.items())],
    }
    out = {
        "feeRate": round(fee / paid, 4),
        **calc,
        "contrib6m": round(statistics.mean(x[0] for x in m6)),
        "pays6m": round(statistics.mean(x[1] for x in m6), 3),
        "rev6m": round(statistics.mean(x[2] for x in m6)),
        "gaps": [round(statistics.median(gaps[i])) for i in range(4)],
        "channels": channels,
        "notif": notif,
        "deepReviews": deep,
    }
    # 화면 숫자는 이 파일 한 곳에서만 읽는다. 보고서(17쪽 수정본)에 실린 값은 보고서 값으로 맞추고,
    # 다시 계산한 값은 "calc" 에 남겨 둔다 (반올림·집계 범위 차이로 0.1~0.5%p 다를 수 있음)
    out.update(REPORT)
    out["q180"] = [{**x, "r": REPORT_Q180.get(x["q"], x["r"])} for x in calc["q180"]]
    out["coupon"] = [{**x, **REPORT_COUPON.get(x["c"], {})} for x in calc["coupon"]]
    out["calc"] = calc
    return out


# 「더클래스202 재구매 문제 정의 보고서 (수정)」 17쪽판 수치 (2026년 6월 이전 첫 주문 회원 기준)
REPORT = {"r60": 16.9, "r90": 24.2, "gap": 135, "r180": 36.7, "contrib1y": 33500, "completion": 64.1,
          "androidPay": 61, "sampleNeed": 1000, "seoulFirstPerMonth": 604}
REPORT_Q180 = {"25Q1": 44.4, "25Q2": 42.6, "25Q3": 42.9, "25Q4": 40.5, "26Q1": 37.9, "26Q2": 36.7}
REPORT_COUPON = {0: {"r": 24.4, "n": 18840}, 3000: {"r": 23.3, "n": 2030}, 5000: {"r": 23.9, "n": 3157},
                 8000: {"r": 23.9, "n": 2069}, 10000: {"r": 24.8, "n": 2436}, 12000: {"r": 25.1, "n": 399},
                 15000: {"r": 23.1, "n": 425}}

if __name__ == "__main__":
    main()
