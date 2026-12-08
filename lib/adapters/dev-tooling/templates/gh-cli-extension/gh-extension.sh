#!/usr/bin/env bash
# افزونهٔ gh: فایل اجرایی هم‌نام مخزن. توسط Adapter به gh-<slug> تغییر نام می‌یابد.
set -euo pipefail
if ! command -v gh >/dev/null 2>&1; then
  echo "gh CLI نصب نیست. https://cli.github.com" >&2
  exit 1
fi
cmd="${1:-help}"
case "$cmd" in
  --help|-h|help)
    cat <<'USAGE'
استفاده: gh {{SLUG}} [--help|--version|prs]
  prs   فهرست PRهای باز من با وضعیت review
USAGE
    exit 0 ;;
  --version|-v) echo "gh-{{SLUG}} 1.0.0"; exit 0 ;;
  prs)
    gh pr list --author "@me" --json number,title,reviewDecision \
      --jq '.[] | "\(.number) \(.reviewDecision // "PENDING") \(.title)"'
    exit 0 ;;
  *) echo "دستور ناشناخته: $cmd" >&2; exit 2 ;;
esac
