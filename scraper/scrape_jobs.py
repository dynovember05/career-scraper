import argparse
import hashlib
import json
import random
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse
from playwright.sync_api import sync_playwright

KEYWORDS = ["AI 에이전트", "LLM 개발", "백엔드 신입"]
MAX_PER_KEYWORD = 5
REPO_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_FILE = REPO_ROOT / "public" / "jobs_latest.json"

KST = timezone(timedelta(hours=9))

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)


def human_delay(min_sec: float = 1.2, max_sec: float = 2.8) -> None:
    time.sleep(random.uniform(min_sec, max_sec))


def now_kst_str() -> str:
    return datetime.now(KST).strftime("%Y-%m-%d %H:%M")


def canonicalize_url(url: str) -> str:
    """트래킹 파라미터(search_uuid 등)를 제거해 중복 판별용 정규 URL 반환."""
    if not url:
        return ""
    parsed = urlparse(url)
    host = parsed.netloc.lower()
    qs = parse_qs(parsed.query)

    if "saramin.co.kr" in host and "rec_idx" in qs:
        rec_idx = qs["rec_idx"][0]
        return f"https://www.saramin.co.kr/zf_user/jobs/relay/view?rec_idx={rec_idx}"

    if "jobkorea.co.kr" in host:
        return f"{parsed.scheme}://{host}{parsed.path.rstrip('/')}"

    return f"{parsed.scheme}://{host}{parsed.path}" + (
        f"?{parsed.query}" if parsed.query else ""
    )


def make_stable_id(prefix: str, canonical_url: str) -> str:
    """실행할 때마다 바뀌지 않는 결정적 ID 생성."""
    parsed = urlparse(canonical_url)
    qs = parse_qs(parsed.query)
    if prefix == "saramin" and "rec_idx" in qs:
        return f"saramin-{qs['rec_idx'][0]}"
    digest = hashlib.sha256(canonical_url.encode("utf-8")).hexdigest()[:10]
    return f"{prefix}-{digest}"


def scrape_saramin(page, keyword: str, limit: int) -> list[dict]:
    results: list[dict] = []
    url = (
        "https://www.saramin.co.kr/zf_user/search/recruit"
        f"?searchType=search&searchword={quote(keyword)}&exp_cd=1"
    )
    page.goto(url, wait_until="domcontentloaded", timeout=30000)
    human_delay()

    cards = page.locator(".item_recruit")
    count = min(cards.count(), limit)
    print(f"  [사람인] '{keyword}' 감지된 공고: {cards.count()}건 (수집 상한 {count}건)")

    for i in range(count):
        card = cards.nth(i)
        try:
            title_el = card.locator(".job_tit a").first
            title = title_el.inner_text().strip()
            href = title_el.get_attribute("href") or ""
            full_url = f"https://www.saramin.co.kr{href}" if href.startswith("/") else href
            canon_url = canonicalize_url(full_url)

            company = card.locator(".corp_name a").first.inner_text().strip()
            conditions = [
                el.inner_text().strip()
                for el in card.locator(".job_condition span").all()
            ]
            location = conditions[0] if len(conditions) >= 1 else "위치 미상"
            career = conditions[1] if len(conditions) >= 2 else "신입"
            deadline = card.locator(".job_date .date").first.inner_text().strip()

            results.append(
                {
                    "id": make_stable_id("saramin", canon_url),
                    "company": company,
                    "title": title,
                    "source": "사람인",
                    "employmentType": career,
                    "location": location,
                    "deadline": deadline,
                    "url": canon_url,
                    "status": "관심",
                    "keyword": keyword,
                    "scrapedAt": now_kst_str(),
                }
            )
        except Exception as e:
            print(f"  [사람인 파싱 스킵] {e}")

    return results


def scrape_jobkorea(page, keyword: str, limit: int) -> list[dict]:
    results: list[dict] = []
    url = (
        "https://www.jobkorea.co.kr/Search/"
        f"?stext={quote(keyword)}&careerType=1"
    )
    page.goto(url, wait_until="networkidle", timeout=30000)
    human_delay()

    raw_cards = page.evaluate(
        r"""() => {
        const anchors = Array.from(document.querySelectorAll('a[href*="GI_Read"]'));
        const byUrl = new Map();
        for (const a of anchors) {
          const cleanUrl = a.href.split('?')[0];
          const text = (a.innerText || '').trim();
          if (!byUrl.has(cleanUrl)) {
            let el = a;
            for (let i = 0; i < 6 && el.parentElement; i++) {
              el = el.parentElement;
              if (el.innerText.length > 60 && el.querySelectorAll('a[href*="GI_Read"]').length <= 4) {
                break;
              }
            }
            byUrl.set(cleanUrl, {
              url: cleanUrl,
              title: text,
              company: '',
              texts: el.innerText.split('\n').map(s => s.trim()).filter(Boolean)
            });
          } else {
            const entry = byUrl.get(cleanUrl);
            if (!entry.company && text && text !== entry.title) {
              entry.company = text;
            }
          }
        }
        return Array.from(byUrl.values());
      }"""
    )

    print(f"  [잡코리아] '{keyword}' 감지된 공고: {len(raw_cards)}건 (수집 상한 {limit}건)")

    for card in raw_cards:
        if len(results) >= limit:
            break
        try:
            canon_url = canonicalize_url(card.get("url", ""))
            title = (card.get("title") or "").strip()
            company = (card.get("company") or "").strip()
            texts: list[str] = card.get("texts") or []

            if not title or not canon_url:
                continue

            # 경력/고용형태 추출 (순수 경력직만 뽑는 공고는 제외)
            career = "신입/인턴"
            for t in texts:
                if any(k in t for k in ("신입", "경력무관", "인턴", "경력")):
                    if "등록" not in t and "마감" not in t and len(t) <= 15:
                        career = t
                        break
            if "경력" in career and not any(
                k in career for k in ("신입", "무관", "인턴")
            ):
                continue

            # 회사명 보완
            if not company and title in texts:
                idx = texts.index(title)
                if idx + 1 < len(texts):
                    company = texts[idx + 1]
            company = company or "회사명 미상"

            # 근무지 추출 (회사명 다음 줄 또는 시/도 패턴)
            location = "위치 미상"
            region_prefixes = (
                "서울", "경기", "인천", "부산", "대구", "대전", "광주",
                "울산", "세종", "강원", "충북", "충남", "전북", "전남",
                "경북", "경남", "제주",
            )
            for t in texts:
                if t.startswith(region_prefixes) and len(t) <= 25:
                    location = t
                    break

            # 마감일 추출
            deadline = "상시채용"
            for t in texts:
                if "마감" in t or "상시채용" in t or "채용시" in t:
                    if len(t) <= 20:
                        deadline = t
                        break

            results.append(
                {
                    "id": make_stable_id("jobkorea", canon_url),
                    "company": company,
                    "title": title,
                    "source": "잡코리아",
                    "employmentType": career,
                    "location": location,
                    "deadline": deadline,
                    "url": canon_url,
                    "status": "관심",
                    "keyword": keyword,
                    "scrapedAt": now_kst_str(),
                }
            )
        except Exception as e:
            print(f"  [잡코리아 파싱 스킵] {e}")

    return results


def load_existing_jobs(path: Path) -> list[dict]:
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception as e:
        print(f"[기존 JSON 로드 실패 - 새로 생성] {e}")
        return []


def merge_jobs(existing: list[dict], fresh: list[dict], max_total: int = 120) -> list[dict]:
    """URL 정규화 기준으로 중복 제거하며 최신 공고를 상단에 병합."""
    merged: list[dict] = []
    seen_urls: set[str] = set()

    for item in fresh:
        key = canonicalize_url(item.get("url", ""))
        if not key or key in seen_urls:
            continue
        seen_urls.add(key)
        merged.append(item)

    for item in existing:
        key = canonicalize_url(item.get("url", ""))
        if not key or key in seen_urls:
            continue
        seen_urls.add(key)
        merged.append(item)

    return merged[:max_total]


def main(
    headed: bool = False,
    keywords: list[str] | None = None,
    max_per_keyword: int = MAX_PER_KEYWORD,
    output_path: Path = OUTPUT_FILE,
) -> None:
    target_keywords = keywords or KEYWORDS
    fresh_jobs: list[dict] = []
    seen_urls: set[str] = set()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not headed)
        context = browser.new_context(
            user_agent=USER_AGENT,
            viewport={"width": 1280, "height": 900},
            locale="ko-KR",
            timezone_id="Asia/Seoul",
        )
        page = context.new_page()

        for kw in target_keywords:
            print(f"=== 키워드 수집 시작: {kw} ===")
            for fn in (scrape_saramin, scrape_jobkorea):
                try:
                    items = fn(page, kw, max_per_keyword)
                    for item in items:
                        canon = canonicalize_url(item.get("url", ""))
                        if canon and canon not in seen_urls:
                            seen_urls.add(canon)
                            fresh_jobs.append(item)
                except Exception as e:
                    print(f"[수집 오류 - {fn.__name__}] {e}")
                human_delay(1.5, 3.0)

        browser.close()

    existing_jobs = load_existing_jobs(output_path)
    if not fresh_jobs and existing_jobs:
        print(
            "[경고] 이번 실행에서 새로 수집된 공고가 0건입니다 "
            "(해외 IP 차단 또는 셀렉터 변경 가능성). 기존 공고 데이터를 유지합니다."
        )
        return

    merged = merge_jobs(existing_jobs, fresh_jobs)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(merged, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"완료: 신규 수집 {len(fresh_jobs)}건 / 최종 병합 {len(merged)}건 저장 -> {output_path}"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="DevPrep Hub 채용 공고 자동 수집기")
    parser.add_argument(
        "--headed", action="store_true", help="브라우저 창을 띄워 동작 확인"
    )
    parser.add_argument(
        "--max-per-keyword",
        type=int,
        default=MAX_PER_KEYWORD,
        help="키워드·사이트당 최대 수집 건수",
    )
    parser.add_argument(
        "--keywords",
        nargs="+",
        default=None,
        help="수집할 검색 키워드 목록 (공백 구분)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=OUTPUT_FILE,
        help="저장할 JSON 파일 경로",
    )
    args = parser.parse_args()
    main(
        headed=args.headed,
        keywords=args.keywords,
        max_per_keyword=args.max_per_keyword,
        output_path=args.output,
    )
