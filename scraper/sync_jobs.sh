#!/bin/zsh
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_DIR"

# Python venv 탐색 (프로젝트 내부 .venv 우선, 없으면 기존 devprep-playwright-scraper .venv 사용)
if [[ -x "$REPO_DIR/scraper/.venv/bin/python" ]]; then
  PYTHON_BIN="$REPO_DIR/scraper/.venv/bin/python"
elif [[ -x "$HOME/devprep-playwright-scraper/.venv/bin/python" ]]; then
  PYTHON_BIN="$HOME/devprep-playwright-scraper/.venv/bin/python"
else
  echo "[오류] Playwright 가상환경을 찾을 수 없습니다."
  echo "설치: python3 -m venv scraper/.venv && scraper/.venv/bin/pip install -r scraper/requirements.txt && scraper/.venv/bin/playwright install chromium"
  exit 1
fi

echo "=========================================="
echo "[$(date '+%Y-%m-%d %H:%M:%S')] DevPrep Hub 로컬 Playwright 수집 시작"

"$PYTHON_BIN" "$REPO_DIR/scraper/scrape_jobs.py" "$@"

if git diff --quiet -- public/jobs_latest.json public/scrape_status.json && [[ -z "$(git ls-files --others --exclude-standard -- public/scrape_status.json)" ]]; then
  echo "변경된 공고 데이터가 없어 git push를 건너뜁니다."
else
  git add public/jobs_latest.json public/scrape_status.json
  git commit -m "chore(jobs): refresh listings and source health ($(date '+%Y-%m-%d %H:%M KST'))"
  git push origin main
  echo "완료: 공고 및 수집 상태 푸시 -> GitHub Pages 자동 재배포 시작"
fi
