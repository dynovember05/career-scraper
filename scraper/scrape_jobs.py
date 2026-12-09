import argparse
import hashlib
import json
import random
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse
from playwright.sync_api import Error as PlaywrightError, TimeoutError as PlaywrightTimeoutError, sync_playwright

from job_quality import classify_job, parse_deadline, remaining_label

KEYWORDS = ["AI 에이전트", "LLM 개발", "백엔드 신입"]
MAX_PER_KEYWORD = 5
REPO_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_FILE = REPO_ROOT / "public" / "jobs_latest.json"
STATUS_FILE = REPO_ROOT / "public" / "scrape_status.json"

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

    if "jumpit.saramin.co.kr" in host:
        match = re.search(r"/position/(\d+)", parsed.path)
        if match:
            return f"https://jumpit.saramin.co.kr/position/{match.group(1)}"

    if "incruit.com" in host and "job" in qs:
        return f"https://job.incruit.com/jobdb_info/jobpost.asp?job={qs['job'][0]}"

    if host.endswith("rallit.com"):
        match = re.search(r"/positions/(\d+)", parsed.path)
        if match:
            return f"https://www.rallit.com/positions/{match.group(1)}"

    return f"{parsed.scheme}://{host}{parsed.path}" + (
        f"?{parsed.query}" if parsed.query else ""
    )


def make_stable_id(prefix: str, canonical_url: str) -> str:
    """실행할 때마다 바뀌지 않는 결정적 ID 생성."""
    parsed = urlparse(canonical_url)
    qs = parse_qs(parsed.query)
    if prefix == "saramin" and "rec_idx" in qs:
        return f"saramin-{qs['rec_idx'][0]}"
    if prefix == "jumpit":
        match = re.search(r"/position/(\d+)", canonical_url)
        if match:
            return f"jumpit-{match.group(1)}"
    if prefix == "incruit" and "job" in qs:
        return f"incruit-{qs['job'][0]}"
    if prefix == "rallit":
        match = re.search(r"/positions/(\d+)", canonical_url)
        if match:
            return f"rallit-{match.group(1)}"
    digest = hashlib.sha256(canonical_url.encode("utf-8")).hexdigest()[:10]
    return f"{prefix}-{digest}"


def navigate_with_retry(page, url: str, wait_until: str, source: str, attempts: int = 3) -> None:
    """일시적 연결 오류에만 제한적으로 재시도한다."""
    for attempt in range(1, attempts + 1):
        try:
            response = page.goto(url, wait_until=wait_until, timeout=30000)
            if response and response.status >= 400:
                raise RuntimeError(f"HTTP {response.status}")
            return
        except (PlaywrightError, PlaywrightTimeoutError, RuntimeError) as exc:
            message = str(exc).splitlines()[0]
            if attempt == attempts or "HTTP 403" in message or "HTTP 404" in message:
                raise RuntimeError(f"{source}: {message}") from exc
            pause = min(8, 2**attempt) + random.uniform(0.2, 0.8)
            print(f"  [{source}] 연결 재시도 {attempt}/{attempts - 1}: {message}; {pause:.1f}초 대기")
            time.sleep(pause)


def make_job(
    prefix: str, source: str, company: str, title: str, career: str,
    location: str, deadline: str, url: str, keyword: str,
    deadline_date: str | None = None,
) -> dict:
    canonical = canonicalize_url(url)
    quality, quality_reason = classify_job(title, career, location)
    return {
        "id": make_stable_id(prefix, canonical),
        "company": company.strip(),
        "title": title.strip(),
        "source": source,
        "employmentType": career.strip() or "지원자격 확인",
        "location": location.strip() or "위치 미상",
        "deadline": deadline.strip() or "마감일 확인",
        "deadlineDate": deadline_date or parse_deadline(deadline, datetime.now(KST).date()),
        "url": canonical,
        "status": "관심",
        "keyword": keyword,
        "scrapedAt": now_kst_str(),
        "quality": quality,
        "qualityReason": quality_reason,
    }


def scrape_saramin(page, keyword: str, limit: int) -> list[dict]:
    results: list[dict] = []
    url = (
        "https://www.saramin.co.kr/zf_user/search/recruit"
        f"?searchType=search&searchword={quote(keyword)}&exp_cd=1"
    )
    navigate_with_retry(page, url, "domcontentloaded", "사람인")
    human_delay()

    cards = page.locator(".item_recruit")
    count = cards.count()
    print(f"  [사람인] '{keyword}' 감지된 공고: {count}건 (적합 공고 상한 {limit}건)")

    for i in range(count):
        if len(results) >= limit:
            break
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

            job = make_job("saramin", "사람인", company, title, career, location, deadline, canon_url, keyword)
            if job["quality"] != "exclude":
                results.append(job)
        except Exception as e:
            print(f"  [사람인 파싱 스킵] {e}")

    return results


def scrape_jobkorea(page, keyword: str, limit: int) -> list[dict]:
    results: list[dict] = []
    url = (
        "https://www.jobkorea.co.kr/Search/"
        f"?stext={quote(keyword)}&careerType=1"
    )
    navigate_with_retry(page, url, "domcontentloaded", "잡코리아")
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

    print(f"  [잡코리아] '{keyword}' 감지된 공고: {len(raw_cards)}건 (적합 공고 상한 {limit}건)")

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
            career = "지원자격 확인"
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

            job = make_job("jobkorea", "잡코리아", company, title, career, location, deadline, canon_url, keyword)
            if job["quality"] != "exclude":
                results.append(job)
        except Exception as e:
            print(f"  [잡코리아 파싱 스킵] {e}")

    return results


def scrape_jumpit(page, category: int, limit: int) -> list[dict]:
    """점핏 공개 개발 직무 목록. 상세 자격은 지원 전 원문 확인이 필요하다."""
    category_label = {1: "백엔드", 2: "프론트엔드", 3: "풀스택", 8: "AI/ML"}.get(category, "개발")
    url = f"https://jumpit.saramin.co.kr/positions?jobCategory={category}&sort=recent"
    navigate_with_retry(page, url, "domcontentloaded", "점핏")
    page.locator('a[href^="/position/"]').first.wait_for(timeout=10000)
    cards = page.locator('a[href^="/position/"]')
    print(f"  [점핏] '{category_label}' 감지된 공고: {cards.count()}건")
    results: list[dict] = []
    for card in cards.all():
        if len(results) >= limit:
            break
        try:
            lines = [line.strip(" ·\t") for line in card.inner_text().splitlines() if line.strip(" ·\t")]
            if len(lines) < 5:
                continue
            deadline, company, title = lines[:3]
            location = next((line for line in reversed(lines) if line.startswith(("서울", "경기", "인천", "부천"))), "위치 미상")
            career = next((line for line in reversed(lines) if "신입" in line or "경력" in line or "인턴" in line), "지원자격 확인")
            href = card.get_attribute("href") or ""
            if not href.startswith("/position/"):
                continue
            date_value = remaining_label(deadline, datetime.now(KST).date()) or None
            job = make_job(
                "jumpit", "점핏", company, title, career, location, deadline,
                f"https://jumpit.saramin.co.kr{href}", category_label, date_value,
            )
            if job["quality"] != "exclude":
                results.append(job)
        except Exception as exc:
            print(f"  [점핏 파싱 스킵] {str(exc).splitlines()[0]}")
    return results


def scrape_incruit(page, keyword: str, limit: int) -> list[dict]:
    """인크루트 공개 검색 목록에서 신입 개발 후보만 추출."""
    url = f"https://search.incruit.com/list/search.asp?col=job&kw={quote(keyword)}"
    navigate_with_retry(page, url, "domcontentloaded", "인크루트")
    cards = page.locator("li.c_col")
    print(f"  [인크루트] '{keyword}' 감지된 공고: {cards.count()}건")
    results: list[dict] = []
    for card in cards.all():
        if len(results) >= limit:
            break
        try:
            title_link = card.locator('a[href*="jobpost.asp?job="]').first
            if title_link.count() == 0:
                continue
            title = title_link.inner_text().strip()
            company = card.locator(".cell_first .cpname").first.inner_text().strip()
            conditions = [x.inner_text().strip() for x in card.locator(".cell_mid .cl_md span").all()]
            location = conditions[0] if conditions else "위치 미상"
            career = next((x for x in conditions if "신입" in x or "경력" in x or "인턴" in x or "무관" in x), "지원자격 확인")
            deadline = card.locator(".cell_last .cl_btm span").first.inner_text().strip() or "마감일 확인"
            job = make_job(
                "incruit", "인크루트", company, title, career, location, deadline,
                title_link.get_attribute("href") or "", keyword,
            )
            if job["quality"] != "exclude":
                results.append(job)
        except Exception as exc:
            print(f"  [인크루트 파싱 스킵] {str(exc).splitlines()[0]}")
    return results


def scrape_rallit(page, limit: int, pages: int = 1) -> list[dict]:
    """랠릿 공개 신입·인턴 목록의 개발 공고를 상세 근무지까지 확인한다."""
    candidates: list[dict] = []
    seen: set[str] = set()
    relevant_title = re.compile(
        r"백엔드|프론트엔드|풀스택|웹|소프트웨어\s*개발|SW\s*개발|"
        r"AI\s*(?:개발|엔지니어)|LLM|머신러닝|데이터\s*엔지니어|"
        r"Backend|Frontend|Full.?stack|Software\s*Engineer|Engineering\s*Focused",
        re.I,
    )
    region_names = (
        ("구로/가산", "서울 구로구·금천구"),
        ("강남", "서울 강남구"), ("마포", "서울 마포구"),
        ("부천", "경기 부천시"), ("서울", "서울"),
        ("경기", "경기"), ("인천", "인천"),
    )
    for page_number in range(1, pages + 1):
        url = f"https://www.rallit.com/?jobLevel=BEGINNER,INTERN&pageNumber={page_number}"
        navigate_with_retry(page, url, "domcontentloaded", "랠릿")
        page.locator('a[href*="/positions/"]').first.wait_for(timeout=10000)
        page.wait_for_function(
            "() => [...document.querySelectorAll('a[href*=\"/positions/\"] .css-oz575p')]"
            ".some(x => /신입|인턴/.test(x.textContent || ''))",
            timeout=10000,
        )
        cards = page.locator('a[href*="/positions/"]').evaluate_all(
            """links => links.map(link => ({
              url: link.href,
              company: link.querySelector('.summary__company-name')?.textContent?.trim() || '',
              title: link.querySelector('.summary__title')?.textContent?.trim() || '',
              condition: link.querySelector('.css-oz575p')?.textContent?.trim() || ''
            }))"""
        )
        print(f"  [랠릿] 신입·인턴 {page_number}페이지 감지된 공고: {len(cards)}건")
        for card in cards:
            canonical = canonicalize_url(card["url"])
            if canonical in seen or not card["company"] or not card["title"]:
                continue
            seen.add(canonical)
            condition = card["condition"]
            if not re.search(r"신입|인턴|경력무관", condition):
                continue
            if not relevant_title.search(card["title"]):
                continue
            # 지역은 상세 페이지에서 확정한다. 여기서는 직무·경력만 사전 선별한다.
            if classify_job(card["title"], condition, "서울")[0] == "exclude":
                continue
            candidates.append(card)
        human_delay(0.4, 0.8)

    results: list[dict] = []
    print(f"  [랠릿] 상세 확인 후보: {len(candidates)}건")
    detail = page.context.new_page()
    try:
        for card in candidates:
            if len(results) >= limit:
                break
            try:
                navigate_with_retry(detail, card["url"], "domcontentloaded", "랠릿", attempts=2)
                body = detail.locator("body").inner_text(timeout=5000)
                lines = [line.strip() for line in body.splitlines() if line.strip()]
                address = ""
                deadline = "채용 시 마감"
                for i, line in enumerate(lines[:-1]):
                    if line == "근무 지역" and re.match(r"^(서울|경기|인천)\s", lines[i + 1]):
                        address = lines[i + 1][:180]
                    elif line == "마감일":
                        deadline = lines[i + 1]
                list_region = next(
                    (label for suffix, label in region_names if card["condition"].endswith(suffix)),
                    "위치 미상",
                )
                location = address or list_region
                job = make_job(
                    "rallit", "랠릿", card["company"], card["title"],
                    card["condition"], location, deadline, card["url"], "신입·인턴 개발",
                )
                if address:
                    job["address"] = address
                if job["quality"] != "exclude":
                    results.append(job)
            except (PlaywrightError, PlaywrightTimeoutError, RuntimeError) as exc:
                print(f"  [랠릿 상세 스킵] {str(exc).splitlines()[0]}")
            human_delay(0.4, 0.8)
    finally:
        detail.close()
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


def extract_workplace_address(source: str, body: str) -> str:
    """Only use a workplace address explicitly labelled on the job posting."""
    labels = {"잡코리아": "근무지주소", "점핏": "근무지역"}
    label = labels.get(source)
    if not label:
        return ""
    lines = [line.strip() for line in body.splitlines() if line.strip()]
    for index, line in enumerate(lines[:-1]):
        if line != label:
            continue
        candidate = lines[index + 1]
        if re.match(r"^(서울|경기|인천)\s", candidate) and re.search(r"\d", candidate):
            return candidate[:180]
    return ""


def enrich_workplace_addresses(jobs: list[dict], limit: int = 12) -> None:
    """Look up a bounded number of missing addresses without blocking the job list."""
    def due_for_retry(job: dict) -> bool:
        checked_at = job.get("addressCheckedAt")
        if not checked_at:
            return True
        try:
            checked = datetime.fromisoformat(str(checked_at)).replace(tzinfo=KST)
            return datetime.now(KST) - checked >= timedelta(days=7)
        except ValueError:
            return True

    candidates = [
        job for job in jobs
        if job.get("source") in ("잡코리아", "점핏")
        and not job.get("address")
        and due_for_retry(job)
    ][:limit]
    if not candidates:
        return
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(user_agent=USER_AGENT, locale="ko-KR")
        page = context.new_page()
        for job in candidates:
            try:
                page.goto(job["url"], wait_until="domcontentloaded", timeout=15000)
                page.wait_for_timeout(900)
                address = extract_workplace_address(job["source"], page.locator("body").inner_text(timeout=5000))
                if address:
                    job["address"] = address
                    print(f"  [근무지 주소] {job['company']}: {address}")
                job["addressCheckedAt"] = now_kst_str()
            except (PlaywrightError, PlaywrightTimeoutError) as exc:
                print(f"  [근무지 주소 확인 실패] {job['company']}: {str(exc).splitlines()[0]}")
            human_delay(0.5, 1.0)
        browser.close()


def merge_jobs(existing: list[dict], fresh: list[dict], max_total: int = 120) -> list[dict]:
    """URL 정규화 기준으로 중복 제거하며 최신 공고를 상단에 병합."""
    merged: list[dict] = []
    seen_urls: set[str] = set()

    existing_by_url = {canonicalize_url(item.get("url", "")): item for item in existing}
    for item in fresh:
        quality, reason = classify_job(
            str(item.get("title", "")), str(item.get("employmentType", "")),
            str(item.get("location", "")),
        )
        if quality == "exclude":
            continue
        key = canonicalize_url(item.get("url", ""))
        if not key or key in seen_urls:
            continue
        seen_urls.add(key)
        normalized = dict(item)
        previous = existing_by_url.get(key, {})
        for field in ("address", "addressCheckedAt"):
            if previous.get(field) and not normalized.get(field):
                normalized[field] = previous[field]
        normalized["quality"] = quality
        normalized["qualityReason"] = reason
        merged.append(normalized)

    for item in existing:
        quality, reason = classify_job(
            str(item.get("title", "")), str(item.get("employmentType", "")),
            str(item.get("location", "")),
        )
        if quality == "exclude":
            continue
        key = canonicalize_url(item.get("url", ""))
        if not key or key in seen_urls:
            continue
        seen_urls.add(key)
        preserved = dict(item)
        preserved["url"] = key
        preserved["quality"] = quality
        preserved["qualityReason"] = reason
        if not preserved.get("deadlineDate"):
            scraped = str(preserved.get("scrapedAt", ""))[:10]
            try:
                reference = datetime.fromisoformat(scraped).date()
            except ValueError:
                reference = datetime.now(KST).date()
            preserved["deadlineDate"] = parse_deadline(str(preserved.get("deadline", "")), reference)
        merged.append(preserved)

    return merged[:max_total]


def main(
    headed: bool = False,
    keywords: list[str] | None = None,
    max_per_keyword: int = MAX_PER_KEYWORD,
    output_path: Path = OUTPUT_FILE,
    status_path: Path = STATUS_FILE,
    sources: list[str] | None = None,
) -> None:
    target_keywords = keywords or KEYWORDS
    selected = set(sources or ("사람인", "잡코리아", "점핏", "인크루트", "랠릿"))
    fresh_jobs: list[dict] = []
    seen_urls: set[str] = set()
    previous_status = {}
    if status_path.exists():
        try:
            previous_status = json.loads(status_path.read_text(encoding="utf-8"))
        except (ValueError, OSError):
            pass
    source_stats: dict[str, dict] = dict(previous_status.get("sources", {})) if sources else {}
    if sources:
        for previous in source_stats.values():
            previous.setdefault("checkedAt", previous_status.get("checkedAt", ""))
    for label in selected:
        source_stats[label] = {"attempts": 0, "fetched": 0, "accepted": 0, "errors": [], "checkedAt": now_kst_str()}

    def collect(label: str, callback, *args) -> None:
        source_stats[label]["attempts"] += 1
        try:
            items = callback(*args)
            source_stats[label]["fetched"] += len(items)
            for item in items:
                if item.get("quality") == "exclude":
                    continue
                canon = canonicalize_url(item.get("url", ""))
                if canon and canon not in seen_urls:
                    seen_urls.add(canon)
                    fresh_jobs.append(item)
                    source_stats[label]["accepted"] += 1
        except Exception as exc:
            message = str(exc).splitlines()[0][:280]
            print(f"[수집 오류 - {label}] {message}")
            source_stats[label]["errors"].append(message)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not headed)
        context = browser.new_context(
            user_agent=USER_AGENT,
            viewport={"width": 1280, "height": 900},
            locale="ko-KR",
            timezone_id="Asia/Seoul",
        )
        page = context.new_page()

        if selected & {"사람인", "잡코리아"}:
            for kw in target_keywords:
                print(f"=== 키워드 수집 시작: {kw} ===")
                for label, fn in (("사람인", scrape_saramin), ("잡코리아", scrape_jobkorea)):
                    if label not in selected:
                        continue
                    collect(label, fn, page, kw, max_per_keyword)
                    human_delay(1.5, 3.0)

        if "점핏" in selected:
            for category in (1, 2, 3, 8):
                collect("점핏", scrape_jumpit, page, category, max_per_keyword)
                human_delay(1.5, 3.0)

        if "인크루트" in selected:
            for keyword in ("백엔드 신입", "프론트엔드 신입", "AI 개발 신입"):
                collect("인크루트", scrape_incruit, page, keyword, max_per_keyword)
                human_delay(1.5, 3.0)

        if "랠릿" in selected:
            collect("랠릿", scrape_rallit, page, max_per_keyword * 2)

        browser.close()

    existing_jobs = load_existing_jobs(output_path)
    status = {
        "checkedAt": now_kst_str(),
        "freshCount": len(fresh_jobs),
        "previousCount": len(existing_jobs),
        "sources": source_stats,
        "dataPreserved": not fresh_jobs and bool(existing_jobs),
    }
    status_path.parent.mkdir(parents=True, exist_ok=True)
    status_path.write_text(json.dumps(status, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if not fresh_jobs and existing_jobs:
        print(
            "[경고] 이번 실행에서 새로 수집된 공고가 0건입니다 "
            "(해외 IP 차단 또는 셀렉터 변경 가능성). 기존 공고 데이터를 유지합니다."
        )
        return

    merged = merge_jobs(existing_jobs, fresh_jobs)
    enrich_workplace_addresses(merged)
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
    parser.add_argument(
        "--status-output",
        type=Path,
        default=STATUS_FILE,
        help="사이트별 수집 상태 JSON 저장 경로",
    )
    parser.add_argument(
        "--sources", nargs="+", choices=("사람인", "잡코리아", "점핏", "인크루트", "랠릿"),
        help="선택한 사이트만 수집 (기본: 전체)",
    )
    args = parser.parse_args()
    main(
        headed=args.headed,
        keywords=args.keywords,
        max_per_keyword=args.max_per_keyword,
        output_path=args.output,
        status_path=args.status_output,
        sources=args.sources,
    )
