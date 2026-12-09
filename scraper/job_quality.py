"""공고의 직무·지역·마감일을 보수적으로 분류한다.

검색 키워드는 직무 증거로 사용하지 않는다. 원문 상세를 읽지 않은 목록은
`review`일 수 있으며 `matched`도 지원자격 검증을 뜻하지 않는다.
"""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta


DEVELOPER = re.compile(
    r"개발자?|엔지니어|engineer|developer|프론트엔드|백엔드|풀스택|full.?stack|"
    r"software|소프트웨어|SW\b|S/W|programmer|프로그래머|devops|데브옵스|"
    r"데이터\s*엔지니어|머신러닝|machine learning|LLM|RAG|MLOps|QA\s*(?:자동화|개발)",
    re.I,
)
NON_DEVELOPER = re.compile(
    r"마케터|마케팅|영업|제휴|공인중개|강사|교사|교수|간호|의사|바리스타|"
    r"영상|모션그래퍼|디자이너|촬영|기자|HRBP|인사|총무|회계|사무직|"
    r"행정|포장|생산직|기획자?|사업\s*(?:담당|운영)|데이터\s*가공|데이터\s*검수|3D\s*모델링",
    re.I,
)
POSSIBLE_AI = re.compile(r"AI|에이전트|agent|자동화|클라우드|데이터", re.I)
EXPLICIT_FRESH = re.compile(r"신입|인턴|경력무관|경력\s*무관|무관", re.I)
EXPERIENCE_ONLY = re.compile(r"경력\s*[1-9]\d*\s*(?:년|~|－|-|↑|이상)|[1-9]\d*\s*년\s*이상", re.I)
DATE_PART = re.compile(r"(?<!\d)(\d{1,2})\s*[./-]\s*(\d{1,2})(?!\d)")
FULL_DATE = re.compile(r"(20\d{2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2})")

ALLOWED_AREAS = (
    "강서구", "양천구", "구로구", "금천구", "영등포구", "마포구", "서대문구",
    "동작구", "관악구", "용산구", "중구", "종로구", "강남구", "서초구",
    "부천", "광명",
)
OUTSIDE_AREAS = (
    "송파구", "강동구", "성동구", "광진구", "성북구", "동대문구", "은평구",
    "노원구", "도봉구", "강북구", "중랑구", "성남", "분당", "의정부", "평택",
    "수원", "안양", "고양", "화성", "동탄", "과천", "인천", "세종", "충북", "충남", "전남", "전북",
    "경남", "경북", "부산", "대구", "대전", "울산", "제주", "강원", "광주광역시",
)


def location_quality(location: str) -> str:
    loc = (location or "").strip()
    if not loc or loc == "위치 미상":
        return "review"
    if any(name in loc for name in OUTSIDE_AREAS):
        return "exclude"
    if any(name in loc for name in ALLOWED_AREAS):
        return "matched"
    if loc.startswith("서울") or loc.startswith("경기"):
        return "review"
    return "exclude"


def classify_job(title: str, career: str, location: str) -> tuple[str, str]:
    title = (title or "").strip()
    career = (career or "").strip()
    if not title:
        return "exclude", "제목 없음"
    if NON_DEVELOPER.search(title):
        return "exclude", "비개발 직무 표현"
    if "과장급" in title:
        return "exclude", "관리자급 경력 직무"
    if EXPERIENCE_ONLY.search(title) and not EXPLICIT_FRESH.search(title):
        return "exclude", "경력 필수 제목"
    if EXPERIENCE_ONLY.search(career) and not EXPLICIT_FRESH.search(career):
        return "exclude", "경력 필수 조건"
    area = location_quality(location)
    if area == "exclude":
        return "exclude", "희망 통근권 밖"
    if not DEVELOPER.search(title):
        if POSSIBLE_AI.search(title):
            return "review", "개발 업무 여부 확인 필요"
        return "exclude", "개발 직무 근거 없음"
    if area == "review":
        return "review", "정확한 근무지 확인 필요"
    if not EXPLICIT_FRESH.search(title) and not EXPLICIT_FRESH.search(career):
        return "review", "신입 지원 여부 확인 필요"
    if " 외" in location:
        return "review", "근무지 또는 실제 경력 요건 확인 필요"
    return "matched", "목록 기준 적합 · 원문 확인 필요"


def parse_deadline(value: str, reference: date) -> str | None:
    text = (value or "").strip()
    if not text or any(x in text for x in ("상시", "채용시", "미정", "협의")):
        return None
    full = FULL_DATE.search(text)
    if full:
        try:
            return date(*map(int, full.groups())).isoformat()
        except ValueError:
            return None
    part = DATE_PART.search(text)
    if not part:
        return None
    month, day = map(int, part.groups())
    year = reference.year
    if month < reference.month - 6:
        year += 1
    elif month > reference.month + 6:
        year -= 1
    try:
        return date(year, month, day).isoformat()
    except ValueError:
        return None


def remaining_label(text: str, reference: date) -> str:
    match = re.search(r"D-(\d+)", text, re.I)
    if match:
        return (reference + timedelta(days=int(match.group(1)))).isoformat()
    if re.search(r"D-day", text, re.I):
        return reference.isoformat()
    return ""


def is_expired(job: dict, reference: date) -> bool:
    if job.get("deadlineDate"):
        try:
            return date.fromisoformat(job["deadlineDate"]) < reference
        except ValueError:
            pass
    scraped = str(job.get("scrapedAt", ""))[:10]
    try:
        scraped_date = date.fromisoformat(scraped)
    except ValueError:
        scraped_date = reference
    parsed = parse_deadline(str(job.get("deadline", "")), scraped_date)
    return bool(parsed and parsed < reference.isoformat())
