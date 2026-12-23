#!/bin/sh
# Refuses a commit that contains a private word.
#
# The words live in .git/info/denylist, one per line, which git never tracks.
# This script therefore never names what it blocks. No list means no check.
#
#   scripts/check-denylist.sh staged           added lines and paths in the index
#   scripts/check-denylist.sh message <file>   a commit message
#   scripts/check-denylist.sh history          every commit reachable from any ref
set -eu

list=$(git rev-parse --git-path info/denylist)
[ -s "$list" ] || exit 0
words=$(mktemp)
trap 'rm -f "$words"' EXIT
grep -v '^[[:space:]]*$' "$list" > "$words" || exit 0

# Lockfile digests are random text and can contain a short word by chance.
matches() { grep -v 'integrity' | grep -iF -f "$words" >/dev/null; }

refuse() {
  echo "denylist: $1 contains a private word (see .git/info/denylist)" >&2
  exit 1
}

case "${1:-}" in
  staged)
    git diff --cached --name-only --diff-filter=d -z | tr '\0' '\n' | matches && refuse "a staged path"
    git diff --cached --name-only --diff-filter=d -z | tr '\0' '\n' | while IFS= read -r path; do
      if git diff --cached -U0 --text -- ":(top,literal)$path" | grep '^+' | matches; then
        echo "  $path" >&2
        exit 1
      fi
    done || refuse "a staged file"
    ;;
  message)
    matches < "$2" && refuse "the commit message" ;;
  history)
    git log --all --format='%an %ae %cn %ce %B' -p --text | matches && refuse "the history"
    git log --all --name-only --format= | matches && refuse "a path in the history" ;;
  *)
    echo "usage: $0 staged | message <file> | history" >&2
    exit 2 ;;
esac
exit 0
