#!/usr/bin/env bash
# rdap.sh: are these names free as domains? Registry RDAP, so the answer is the registry's own.
#   rdap.sh [--tlds com,app] [--links] name [name ...]
# Prints one line per name: name  com: free|taken|unknown  app: ...
# --links adds the tap-to-check trademark links (EU TMview, WIPO Global Brand Database).
# Those registers block automated searches: never script them; the owner taps the links.
# A free domain today can be taken tomorrow; say the date with the result.
set -uo pipefail
TLDS="com,app"; LINKS=0; NAMES=()
while [ $# -gt 0 ]; do
  case "$1" in
    --tlds) TLDS="$2"; shift 2 ;;
    --links) LINKS=1; shift ;;
    -h|--help) sed -n 2,8p "$0"; exit 0 ;;
    *) NAMES+=("$1"); shift ;;
  esac
done
[ ${#NAMES[@]} -gt 0 ] || { echo "usage: rdap.sh [--tlds com,app] [--links] name [name ...]" >&2; exit 2; }
# generic user agent: never a personal detail in requests to outside services
UA="design-loop-rdap/0.1"
endpoint() {
  case "$1" in
    com|net) echo "https://rdap.verisign.com/$1/v1/domain/" ;;
    app|dev|page) echo "https://pubapi.registry.google/rdap/domain/" ;;
    *) echo "https://rdap.org/domain/" ;;
  esac
}
check() {
  local code
  code=$(curl -s -L -A "$UA" -o /dev/null -w '%{http_code}' --max-time 20 "$(endpoint "$2")$1.$2")
  case "$code" in
    404) echo "free" ;;
    200) echo "taken" ;;
    *) echo "unknown(HTTP $code)" ;;
  esac
}
urlenc() { python3 -I -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1]))' "$1"; }
echo "checked $(date -u +%Y-%m-%d)"
for n in "${NAMES[@]}"; do
  l=$(echo "$n" | tr 'A-Z' 'a-z' | tr -d ' ')
  line="$n"
  IFS=',' read -ra TS <<< "$TLDS"
  for t in "${TS[@]}"; do line="$line  $t: $(check "$l" "$t")"; done
  echo "$line"
  if [ $LINKS = 1 ]; then
    e=$(urlenc "$n")
    echo "  EU:   https://www.tmdn.org/tmview/#/tmview/results?page=1&pageSize=30&criteria=C&basicSearch=$e"
    echo "  WIPO: https://branddb.wipo.int/en/similarname/results?sort=score%20desc&rows=30&asStructure=%7B%22_id%22:%2201%22,%22boolean%22:%22AND%22,%22bricks%22:%5B%7B%22_id%22:%2202%22,%22key%22:%22brandName%22,%22value%22:%22$e%22,%22strategy%22:%22Simple%22%7D%5D%7D"
  fi
done
