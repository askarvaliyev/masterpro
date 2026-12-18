#!/usr/bin/env bash
# Первичная проверка проекта одной командой:  bash scripts/first-run.sh
# Результат пишется в first-run.log — его последние строки можно отправить Claude для исправления ошибок.
export DATABASE_URL="${DATABASE_URL:-postgresql://user:pass@localhost:5432/db}"
export DIRECT_URL="${DIRECT_URL:-$DATABASE_URL}"
export AUTH_SECRET="${AUTH_SECRET:-first-run-dummy-secret-change-me-0123456789}"
LOG=first-run.log
: > "$LOG"
fail=0
step() {
  echo "=== $1 ===" | tee -a "$LOG"
  shift
  if "$@" >> "$LOG" 2>&1; then echo "OK" | tee -a "$LOG"; else echo "ОШИБКА" | tee -a "$LOG"; fail=1; fi
}
step "npm install"       npm install
step "prisma generate"   npx prisma generate
step "prisma validate"   npx prisma validate
step "tsc --noEmit"      npx tsc --noEmit
step "npm test"          npm test
step "npm run build"     npm run build
echo
if [ $fail -eq 0 ]; then echo "ВСЁ ПРОШЛО"; else echo "Есть ошибки. Покажите последние строки: tail -n 80 $LOG"; fi
