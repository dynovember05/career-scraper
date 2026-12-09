# DevPrep Hub

[라이브 대시보드](https://dynovember05.github.io/career-scraper/) · [GitHub 저장소](https://github.com/dynovember05/career-scraper)

소새울역 통근권의 신입·인턴 웹/백엔드/AI 개발 공고를 관리하는 개인 대시보드입니다. 사람인·잡코리아·점핏·인크루트·랠릿의 공개 검색 목록을 로컬 macOS Playwright로 확인하고, GitHub Pages에 정적 데이터와 React 화면을 배포합니다.

## 운영 구조

- `scraper/scrape_jobs.py`: 5개 사이트 수집, 재시도, 개발 직무·지역·경력 필터, URL 중복 제거, 기존 공고 병합. 수집 0건이면 기존 공고를 보존합니다.
- `public/jobs_latest.json`: 공고 목록. `public/scrape_status.json`: 마지막 실행의 사이트별 수집 건수와 오류. 오류가 있어도 다른 출처는 계속 수집합니다.
- `scraper/sync_jobs.sh`: 로컬 수집 후 변경된 두 JSON을 `main`에 커밋·푸시합니다. 등록된 macOS `launchd`가 매일 08:00 KST에 실행합니다. 맥북 전원이 꺼져 있으면 실행되지 않습니다.
- `.github/workflows/deploy.yml`: `main` 푸시 시 Vite 빌드 후 GitHub Pages 배포. `.github/workflows/scrape.yml`: 해외 IP 차단을 점검하는 수동 진단용이며 데이터는 푸시하지 않습니다.

## 실행

```bash
npm ci
npm run dev
python3 -m venv scraper/.venv
scraper/.venv/bin/pip install -r scraper/requirements.txt
scraper/.venv/bin/playwright install chromium
scraper/.venv/bin/python scraper/scrape_jobs.py
```

기존 Playwright 가상환경이 있으면 `scraper/sync_jobs.sh`가 이를 자동 사용합니다. 수동 운영은 `scraper/sync_jobs.sh`를 실행하면 됩니다. 로그는 `scraper/sync.log`에 남습니다.

특정 출처만 점검할 때는 `scraper/.venv/bin/python scraper/scrape_jobs.py --sources 랠릿`처럼 실행합니다. 다른 출처의 마지막 수집 상태는 유지됩니다.

## 데이터 읽는 법

- `목록 기준 적합`은 검색 카드에 보이는 제목·경력·근무지만 사용한 1차 분류입니다. `자격 확인 필요`는 원문을 확인해야 합니다. 마감일이 날짜로 확인되는 공고는 마감 시 목록에서 기본적으로 숨기며, 토글로 다시 볼 수 있습니다.
- 공고 목록의 `프로젝트 연관 높음`·`직무 방향 일치`·`요건 확인 먼저`는 이력서의 프로젝트·클라우드 실무 경험과 **공고 제목·경력 표기**를 비교한 1차 연관도입니다. 상세 직무기술서 전체를 읽은 평가나 합격 확률이 아닙니다. 상세 화면의 `내 판단` 점수는 직접 수정할 수 있으며 자동 표시와 별개로 저장됩니다.
- 소새울역 통근 등급과 시간대는 **지역명 기반 추정**입니다. 상세 주소·출근 시각을 반영한 실측 시간이 아닙니다. 확인한 통근 시간은 공고별 메모에 기록합니다.
- 잡코리아·점핏·랠릿 공고에서 상세 근무지 주소가 명시된 경우 주소를 수집합니다. Google Maps Embed API 키가 설정되면 상세 화면에 소새울역 출발 대중교통 경로와 조회 시점의 소요 시간을 지도 안에 표시합니다. 이 지도 결과는 지역명 기반 추정치와 별개이며, 출근 시간대에 따라 달라집니다. 정확한 주소가 없는 공고에는 경로 지도를 표시하지 않습니다.
- 잡플래닛 기업 평점·리뷰 수와 전체 직원 평균 연봉은 회사명을 대조해 공개 페이지에서 수동 확인한 일부 회사에만 표시합니다. 각 수치에는 출처 링크와 확인 날짜가 있습니다. `전체 직원 평균 연봉`은 국민연금 데이터이며 **개발 직군 또는 신입 연봉이 아닙니다**. 회사별 개발 직군 연봉이 공개 화면에서 확인되지 않으면 `공개 수치 확인 불가`로 표시합니다. 잡플래닛 자동 수집은 하지 않습니다.
- 지원 상태·체크리스트·평점 메모 등 개인 데이터는 브라우저에 먼저 저장됩니다. Supabase 이메일 로그인 후에는 본인 계정의 DB에도 동기화됩니다. 로그인 전이나 동기화 오류 시에는 로컬 데이터와 JSON 백업/복원을 계속 사용할 수 있습니다.

## Supabase 연결

1. `supabase/migrations/20261209042553_create_user_dashboards.sql`이 원격 DB에 적용되어 있습니다. 사용자별 RLS 정책이 포함되어 있습니다.
2. Authentication → URL Configuration의 Site URL은 `https://dynovember05.github.io/career-scraper/`이며, Redirect URL에는 배포 주소와 `http://localhost:5173/`가 등록되어 있습니다. 설정은 `supabase/config.toml`에 기록되어 있습니다.
3. 저장소의 GitHub Actions 변수 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`를 설정합니다. 로컬 개발 시 `.env.example`을 참고해 `.env.local`을 만듭니다.
4. 사이트에서 도구·설정 → 메모 동기화에 이메일을 입력해 로그인합니다. 기존 브라우저 메모와 클라우드 메모는 공고별 수정 시각을 기준으로 병합됩니다.

시크릿 키와 DB 비밀번호는 프런트엔드, GitHub Actions 빌드 변수, 저장소에 넣지 않습니다.

## 대중교통 지도 삽입

Google Cloud에서 결제를 설정하고 Maps Embed API를 활성화한 뒤, 이 API에만 허용된 브라우저 키를 발급합니다. 웹사이트 제한에 `https://dynovember05.github.io/*`와 로컬 테스트가 필요하면 `http://localhost:5173/*`를 등록합니다. GitHub Actions 변수 `GOOGLE_MAPS_EMBED_KEY`에 키를 저장하면 다음 배포부터 주소가 확인된 공고에 지도가 표시됩니다. 로컬 개발에서는 `.env.local`의 `VITE_GOOGLE_MAPS_EMBED_KEY`를 사용합니다. 이 키는 브라우저에 노출되므로 반드시 웹사이트와 API 제한을 모두 설정합니다.

지도 내부의 소요 시간과 노선은 Google이 표시합니다. 이를 대시보드의 별도 텍스트·필터로 사용하려면 Routes API 같은 구조화된 경로 API가 추가로 필요합니다.

## 검증

```bash
python3 -m unittest discover -s scraper -p 'test_*.py'
npm run build
```
