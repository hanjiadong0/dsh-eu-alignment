#!/usr/bin/env bash
# EU alignment: build the harness under another npm scope, without changing the source tree.
# The source keeps the upstream scope, so upstream syncs stay simple. This script copies one commit to a work
# folder, replaces the scope in every text file there, installs, builds, checks and packs every public package.
#
# Usage: scripts/eu/build-renamed.sh [<@new-scope>] <work-dir> [commit]   (default scope: scripts/eu/scope.env)
#        EU_PREBUILT_FROM_NPM=1 takes native packages that this host cannot build from upstream prebuilts (see below).
# Output: <work-dir>/packs/*.tgz and <work-dir>/packs/SHA256SUMS. Exit 1 when a packed manifest still names
# the old scope.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=scope.env
. "$here/scope.env"
scope=${1:-$EU_SCOPE}; work=${2:?work folder}; rev=${3:-HEAD}
old=@deepseek-ai
[[ $scope =~ ^@[a-z0-9][a-z0-9._-]*$ ]] || { echo "build-renamed: bad scope $scope" >&2; exit 2; }
src=$(git rev-parse --show-toplevel)
rm -rf "$work"; mkdir -p "$work/src" "$work/packs"
git -C "$src" archive "$rev" | tar -x -C "$work/src"
cd "$work/src"
# Text files only (grep -I skips binaries). The scope is replaced in every form: names, imports, regexes, checks.
# Packages of the old scope that come from the npm registry (not from this workspace) keep their names:
# they cannot be renamed without a copy. The script lists them, and the final check reports them.
external=$(grep -oE "^  .?$old/[a-z0-9._-]+@" pnpm-lock.yaml | sed -E "s/^ +.?//; s/@$//" | sort -u)
keep=$(printf "%s\n" $external | sed "s#^$old/##" | paste -sd"|" -)
echo "build-renamed: registry packages that keep $old: ${keep:-none}"
grep -rlI --exclude-dir=node_modules -e "$old" . | while IFS= read -r f; do
  if [ -n "$keep" ]; then sed -i -E "s#$old/($keep)([^a-z0-9._-]|$)#@@KEEP@@/\1\2#g; s#$old#$scope#g; s#@@KEEP@@#$old#g" "$f"
  else sed -i "s#$old#$scope#g" "$f"; fi
done
left=$( (grep -rlI --exclude-dir=node_modules -e "$old" . || true) | wc -l)
echo "build-renamed: scope replaced; text files still naming $old (registry packages only): $left"
# The build reads the commit hash: record the renamed tree as one local commit that names its source commit.
srcsha=$(git -C "$src" rev-parse "$rev")
git init -q . && git add -A && git -c user.name=build -c user.email=build@localhost -c core.hooksPath=/dev/null commit -qm "renamed build of $srcsha"
corepack pnpm install --frozen-lockfile --ignore-scripts
corepack pnpm run build --scope artifacts
# Pack each public workspace package (pnpm pack turns workspace: ranges into versions). A loop, because the
# workspace has dependency cycles that "pnpm -r exec" refuses.
corepack pnpm ls -r --depth -1 --json | node -e '
  const all = JSON.parse(require("fs").readFileSync(0, "utf8"))
  for (const p of all) if (!p.private) console.log(p.path)' > "$work/public-packages.txt"
# A native add-on for another platform cannot be packed here (its binary is built on that platform): listed, skipped.
: > "$work/not-packed.txt"
while IFS= read -r dir; do
  (cd "$dir" && corepack pnpm pack --pack-destination "$work/packs" >/dev/null 2>&1) || echo "${dir#$PWD/}" >> "$work/not-packed.txt"
done < "$work/public-packages.txt"
echo "build-renamed: not packed on this platform: $(wc -l < "$work/not-packed.txt") (see not-packed.txt)"
# Opt-in (EU_PREBUILT_FROM_NPM=1): a native package that cannot be built on this host is taken from the upstream
# package of the same name and version on the npm registry. npm verifies it against the registry's sha512. Only the
# scope in its text files changes; the binaries stay byte for byte. PREBUILT.txt records the source and the hashes.
if [ "${EU_PREBUILT_FROM_NPM:-0}" = 1 ] && [ -s "$work/not-packed.txt" ]; then
  : > "$work/packs/PREBUILT.txt"; still=$(mktemp)
  while IFS= read -r rel; do
    name=$(node -p "require('./$rel/package.json').name"); version=$(node -p "require('./$rel/package.json').version")
    upstream=${name/#$scope/$old}; tmp=$(mktemp -d)
    if (cd "$tmp" && npm pack "$upstream@$version" --json --ignore-scripts > pack.json 2>/dev/null); then
      integrity=$(node -p "require('$tmp/pack.json')[0].integrity"); file=$(node -p "require('$tmp/pack.json')[0].filename")
      mkdir "$tmp/x" && tar -xzf "$tmp/$file" -C "$tmp/x"
      grep -rlI -e "$old" "$tmp/x/package" | while IFS= read -r f; do sed -i "s#$old#$scope#g" "$f"; done
      (cd "$tmp/x/package" && npm pack --ignore-scripts --pack-destination "$work/packs" >/dev/null)
      bins=$(cd "$tmp/x/package" && find . -type f ! -name '*.md' ! -name 'package.json' ! -name 'LICENSE' | sort | xargs sha256sum | sed 's/^/    /')
      printf '%s@%s from %s@%s (npm integrity %s); binaries built by upstream CI, not rebuilt:\n%s\n' \
        "$name" "$version" "$upstream" "$version" "$integrity" "$bins" >> "$work/packs/PREBUILT.txt"
    else
      echo "$rel" >> "$still"
    fi
    rm -rf "$tmp"
  done < "$work/not-packed.txt"
  mv "$still" "$work/not-packed.txt"
  echo "build-renamed: native packages taken from upstream prebuilts: $(grep -c ' from ' "$work/packs/PREBUILT.txt") (see packs/PREBUILT.txt)"
fi
cd "$work/packs"
sha256sum *.tgz > SHA256SUMS
bad=0
for t in *.tgz; do
  names=$(tar -xOzf "$t" package/package.json | { grep -oE "\"$old/[a-z0-9._-]+\"" || true; } | tr -d \" | sort -u)
  for n in $names; do
    if printf "%s\n" $external | grep -qx "$n"; then echo "build-renamed: $t depends on registry package $n (old scope)"; else echo "build-renamed: $t still names $n" >&2; bad=1; fi
  done
done
echo "build-renamed: $(ls *.tgz | wc -l) packages packed into $work/packs"
exit $bad
