# DevPrep Hub

사람인·잡코리아 신입/채용형 인턴 공고를 **Playwright + GitHub Actions**로 매일 자동 수집하고, **React(Vite) + GitHub Pages** 대시보드에서 통근 조건(소새울역 기준)·기업 평점·스펙 매칭·체크리스트·면접 노트를 한곳에서 관리하는 개인 취업 준비 웹 서비스입니다.

## 프로젝트 구조

```text
devprep-hub/
├── .github/workflows/
│   ├── scrape.yml          # 매일 오전 8시(KST) Playwright 자동 수집 & 커밋
│   └── deploy.yml          # main 푸시 / 수집 완료 시 GitHub Pages 자동 배포
├── public/
│   └── jobs_latest.json    # 자동 수집된 최신 공고 데이터
├── scraper/
│   ├── requirements.txt
│   └── scrape_jobs.py      # 사람인·잡코리아 Playwright 수집기 (URL 중복 제거/병합)
└── src/                    # React + TypeScript + Tailwind CSS 대시보드
```

## 1. 로컬 실행

### 프론트엔드 실행
```bash
npm install
npm run dev
```
브라우저에서 `http://localhost:5173` 접속 시 `public/jobs_latest.json`을 자동으로 불러옵니다.
지원 상태, 통근 시간, 잡코리아/잡플래닛 평점, 스펙 매칭, 체크리스트, 면접 답변 초안은 브라우저 `localStorage`에 자동 저장됩니다.

### Playwright 수집기 로컬 실행
```bash
python3 -m venv scraper/.venv
source scraper/.venv/bin/activate
pip install -r scraper/requirements.txt
playwright install chromium

# 헤드리스 실행 (결과는 public/jobs_latest.json에 병합 저장)
python scraper/scrape_jobs.py

# 브라우저 창을 띄워 동작 확인
python scraper/scrape_jobs.py --headed
```

## 2. GitHub 저장소 연결 & 자동 배포 설정

- 저장소: `https://github.com/dynovember05/career-scraper`
- 배포 주소 (GitHub Pages): `https://dynovember05.github.io/career-scraper/`

1. 로컬 변경 사항 푸시:
   ```bash
   git add .
   git commit -m "chore: update"
   git push origin main
   ```
2. **GitHub Pages 활성화:**
   - [Settings → Pages](https://github.com/dynovember05/career-scraper/settings/pages) → **Build and deployment → Source**를 **GitHub Actions**로 선택
3. **GitHub Actions 권한 확인:**
   - [Settings → Actions → General](https://github.com/dynovember05/career-scraper/settings/actions) → **Workflow permissions**가 **Read and write permissions**인지 확인 (워크플로우 파일에도 `contents: write`가 명시되어 있습니다)

## 3. 해외 IP 차단 여부 테스트 (`Run workflow`)

1. GitHub 저장소 **Actions** 탭 → 좌측 **Daily Job Scraper** 클릭
2. 우측 **Run workflow** 버튼 클릭 → 실행 로그에서 **Run job scraper** 단계 확인:
   - `[사람인] 'AI 에이전트' 감지된 공고: N건` / `[잡코리아] ... 감지된 공고: N건` 확인
   - 만약 해외(GitHub Actions Ubuntu 러너) IP에서 특정 사이트가 차단되어 0건이 나오더라도 기존 `public/jobs_latest.json`을 덮어쓰지 않고 보존하도록 안전장치가 적용되어 있습니다.
3. 수집 완료 후 커밋이 생성되면 **Deploy to GitHub Pages** 워크플로우가 이어서 자동 실행되어 사이트가 갱신됩니다.
