"""클래스 유형별 사진(Unsplash) 목록을 site/data/photos.js 로 만든다.

실행: python tools/build_photos.py
원본 목록은 tools/photos_src.json (Unsplash 공개 검색 결과에서 수집, 무료 사진만).
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "photos_src.json"
OUT = ROOT / "site" / "data" / "photos.js"

# 미술관 소장 회화·판화 등 '클래스 사진'으로 맞지 않는 출처는 뺀다
EXCLUDE_AUTHORS = {"The Metropolitan Museum of Art", "Smithsonian", "National Gallery of Art",
                   "Europeana", "Birmingham Museums Trust"}

TYPE_TO_KEY = {
    "쿠키": "cookies-baking", "마카롱": "macarons", "레터링케이크": "lettering-cake", "타르트": "tart",
    "휘낭시에": "financier", "스콘": "scones", "파스타": "pasta-cooking", "수제청": "fruit-syrup-jar",
    "핸드드립": "pour-over-coffee", "와인페어링": "wine-pairing", "홈바텐딩": "cocktail-bartender",
    "한식 반찬": "korean-side-dishes", "라탄 바구니": "rattan-basket", "캔들": "candle-making",
    "아크릴 무드등": "acrylic-lamp", "가죽지갑": "leather-wallet", "도자기 물레": "pottery-wheel",
    "향수": "perfume-making", "은반지": "silver-ring", "테라리움": "terrarium", "꽃다발": "flower-bouquet",
    "드라이플라워 리스": "dried-flower-wreath", "센터피스": "flower-centerpiece", "오일파스텔": "oil-pastel",
    "인물 드로잉": "portrait-drawing", "수채화": "watercolor-painting", "이미지 컨설팅": "fashion-styling",
    "메이크업 원포인트": "makeup", "퍼스널컬러 진단": "color-palette-fabric", "K-POP 댄스": "kpop-dance",
    "드럼 체험": "drums", "우쿨렐레": "ukulele", "보컬": "singing-microphone", "승마 체험": "horse-riding",
    "클라이밍": "climbing-gym", "서핑": "surfing", "패들보드": "paddle-board",
    "_hero": "craft-workshop",
}


def main():
    src = json.loads(SRC.read_text(encoding="utf-8"))
    out = {}
    for t, key in TYPE_TO_KEY.items():
        photos = [{"u": p["u"], "a": p["a"]} for p in src[key] if p["a"] not in EXCLUDE_AUTHORS]
        assert photos, f"사진 없음: {t}"
        out[t] = photos
    body = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(f"window.T202_PHOTOS={body};\n", encoding="utf-8")
    print(f"photos.js: {len(out)}개 유형, {sum(len(v) for v in out.values())}장")


if __name__ == "__main__":
    main()
