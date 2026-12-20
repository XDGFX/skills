#!/usr/bin/env bash
# Keep forked third-party skills in step with their upstream. Each fork folder holds an
# UPSTREAM file (repo, path, base commit); base is the upstream commit the fork last took in.
#
#   upstream-sync.sh check [fork]    list upstream commits past base, for one fork or all
#   upstream-sync.sh merge <fork>    three-way merge base -> upstream into the fork, move base
set -euo pipefail

forks="$(cd "$(dirname "$0")" && pwd)"
cache="${XDG_CACHE_HOME:-$HOME/.cache}/upstream-sync"
mkdir -p "$cache"

field() { sed -n "s/^$2=//p" "$1/UPSTREAM"; }

# Upstream commits touching the fork's path since base, newest first, as "sha subject".
# Exits 1 if upstream is unreachable, 3 if base is not among the last 50 commits.
pending() {
  local dir=$1 repo path base log
  repo=$(field "$dir" repo) path=$(field "$dir" path) base=$(field "$dir" base)
  log=$(gh api "repos/$repo/commits?path=$path&per_page=50" \
    --jq '.[] | .sha + " " + (.commit.message | split("\n")[0])') || return 1
  awk -v base="$base" '$1 == base { found = 1; exit } { print } END { exit !found * 3 }' <<<"$log"
}

# Whether the fork's path still exists on upstream's default branch: 0 yes, 2 gone, 1 unreachable.
path_exists() {
  local dir=$1 err
  err=$(gh api "repos/$(field "$dir" repo)/contents/$(field "$dir" path)" --silent 2>&1) && return 0
  case $err in *"Not Found"* | *404*) return 2 ;; *) return 1 ;; esac
}

check() {
  local only=${1:-} found=0 problems=0 unreachable=()
  for f in "$forks"/${only:-*}/UPSTREAM; do
    [ -e "$f" ] || { echo "No fork called $only" >&2; exit 1; }
    local dir name commits status
    dir=$(dirname "$f") name=$(basename "$dir")
    path_exists "$dir" && status=0 || status=$?
    case $status in
      1) unreachable+=("$name"); continue ;;
      2)
        problems=1
        echo "Forked skill '$name': $(field "$dir" path) is gone from $(field "$dir" repo). Renamed or removed upstream?"
        continue ;;
    esac
    commits=$(pending "$dir" 2>/dev/null) && status=0 || status=$?
    [ "$status" = 1 ] && { unreachable+=("$name"); continue; }
    if [ -n "$commits" ]; then
      found=1
      echo "Forked skill '$name' is $(wc -l <<<"$commits" | tr -d ' ') upstream commit(s) behind $(field "$dir" repo):"
      sed 's/^\([0-9a-f]\{10\}\)[0-9a-f]* /  \1 /' <<<"$commits"
    fi
    if [ "$status" = 3 ]; then
      problems=1
      echo "Forked skill '$name': base $(field "$dir" base | cut -c1-10) is not among the last 50 upstream commits, so the list may be incomplete."
    fi
  done
  if [ ${#unreachable[@]} -gt 0 ]; then
    echo "Could not reach upstream for: ${unreachable[*]}. Carry on without merging."
  fi
  if [ "$found" = 1 ]; then
    echo "Merge with: $forks/upstream-sync.sh merge <fork>, then resolve any conflict markers."
  elif [ "$problems" = 0 ] && [ ${#unreachable[@]} -eq 0 ]; then
    echo "Up to date with upstream."
  fi
}

merge() {
  local name=${1:?usage: upstream-sync.sh merge <fork>} dir repo path base head clone
  dir="$forks/$name"
  [ -f "$dir/UPSTREAM" ] || { echo "No fork called $name" >&2; exit 1; }
  if [ -n "$(git -C "$forks" status --porcelain -- "$dir")" ]; then
    echo "Commit or stash the changes in $dir first, so the merge can be reviewed and undone." >&2
    exit 1
  fi
  repo=$(field "$dir" repo) path=$(field "$dir" path) base=$(field "$dir" base)

  clone="$cache/${repo//\//__}"
  if [ -d "$clone" ]; then
    git -C "$clone" fetch -q origin
  else
    git clone -q --filter=blob:none --no-checkout "https://github.com/$repo.git" "$clone"
  fi
  # The newest commit touching the path, so check's walk back from upstream finds it as base.
  head=$(git -C "$clone" log -1 --format=%H origin/HEAD -- "$path")
  [ "$head" = "$base" ] && { echo "$name already matches upstream."; exit 0; }

  local conflicts=() file
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  while IFS=$'\t' read -r status file; do
    local rel=${file#"$path"/} ours="$dir/${file#"$path"/}"
    case $status in
      A)
        if [ -e "$ours" ]; then conflicts+=("$rel (added upstream and here)"); else
          mkdir -p "$(dirname "$ours")"
          git -C "$clone" show "$head:$file" >"$ours"
        fi ;;
      D)
        conflicts+=("$rel (deleted upstream; delete it here if nothing of ours needs it)") ;;
      *)
        git -C "$clone" show "$base:$file" >"$tmp/base"
        git -C "$clone" show "$head:$file" >"$tmp/theirs"
        [ -e "$ours" ] || { conflicts+=("$rel (changed upstream, deleted here)"); continue; }
        git merge-file -L fork -L "base ${base:0:10}" -L "upstream ${head:0:10}" \
          "$ours" "$tmp/base" "$tmp/theirs" || conflicts+=("$rel")
        ;;
    esac
  done < <(git -C "$clone" diff --no-renames --name-status "$base" "$head" -- "$path")

  sed -i '' "s/^base=.*/base=$head/" "$dir/UPSTREAM" 2>/dev/null || sed -i "s/^base=.*/base=$head/" "$dir/UPSTREAM"
  echo "Merged $name up to ${head:0:10}. Upstream changes, for context:"
  git -C "$clone" log --format='  %h %s' "$base..$head" -- "$path"
  if [ ${#conflicts[@]} -gt 0 ]; then
    echo "Needs resolving by hand:"
    printf '  %s\n' "${conflicts[@]}"
  fi
  echo "Review with: git -C $forks diff -- $name"
}

case ${1:-} in
  check) check "${2:-}" ;;
  merge) merge "${2:-}" ;;
  *) sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
