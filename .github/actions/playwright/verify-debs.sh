#!/usr/bin/env bash
# Checks that every .deb file is the one that a signed Ubuntu index names (#718):
# the signature of each InRelease with the keyring, the SHA256 of each Packages index against the
# signed part of its InRelease, and the SHA256 of each .deb against the entry of its package,
# version and architecture in those indexes. An InRelease that the keyring does not verify, or
# whose Codename is not the one given (an index of another release), is skipped, so a .deb that
# only it names fails the check.
#
# What it does not prove: that an index is the newest. An older InRelease of the same release,
# signed by Ubuntu, still verifies, so whoever can write the cache could install older packages
# that Ubuntu once published. Only runs on main write the cache that pull requests read (GitHub's
# cache scopes), which is the accepted bound of that risk.
#
# Usage: verify-debs.sh <keyring> <codename> <lists dir> <.deb>...
# The lists dir holds apt's list files (`*_InRelease` and `*_Packages`, compressed or not, as in
# /var/lib/apt/lists). Exits 0 when every .deb is verified, 1 otherwise; the reason is on stderr.
set -euo pipefail

if [ "$#" -lt 4 ]; then
  echo "usage: verify-debs.sh <keyring> <codename> <lists dir> <.deb>..." >&2
  exit 2
fi
keyring=$1
codename=$2
lists=$3
shift 3

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# "<sha256> <package>_<version>_<architecture>" of every package in a verified index
declare -A signed=()
indexes=0
shopt -s nullglob
for release in "$lists"/*_InRelease; do
  if ! gpgv --keyring "$keyring" --output "$work/release" "$release" 2> "$work/gpgv"; then
    echo "skipped, not signed by the keyring: ${release##*/} ($(tail -n 1 "$work/gpgv" | sed 's/^gpgv: //'))" >&2
    continue
  fi
  release_codename="$(awk '$1 == "Codename:" { print $2; exit }' "$work/release")"
  if [ "$release_codename" != "$codename" ]; then
    echo "skipped, codename ${release_codename:-none} is not $codename: ${release##*/}" >&2
    continue
  fi
  prefix="${release%_InRelease}"
  for index in "$prefix"_*_Packages "$prefix"_*_Packages.*; do
    # <prefix>_main_binary-amd64_Packages[.lz4] -> main/binary-amd64/Packages
    name="${index#"$prefix"_}"
    name="${name%%_Packages*}"
    path="${name//_//}/Packages"
    expected="$(awk -v path="$path" '
      /^[^ ]/ { in_sha256 = ($0 == "SHA256:") ; next }
      in_sha256 && $3 == path { print $1 }' "$work/release")"
    /usr/lib/apt/apt-helper cat-file "$index" > "$work/Packages"
    actual="$(sha256sum < "$work/Packages" | cut -d' ' -f1)"
    if [ -z "$expected" ] || [ "$expected" != "$actual" ]; then
      echo "index does not match its signed InRelease: ${index##*/}" >&2
      exit 1
    fi
    while read -r sha256 id; do
      signed["$sha256 $id"]=1
    done < <(awk '
      /^Package: / { package = $2 }
      /^Version: / { version = $2 }
      /^Architecture: / { architecture = $2 }
      /^SHA256: / { print $2, package "_" version "_" architecture }' "$work/Packages")
    indexes=$((indexes + 1))
  done
done

if [ "$indexes" -eq 0 ]; then
  echo "no signed index in ${lists}" >&2
  exit 1
fi

failed=0
for deb in "$@"; do
  if ! fields="$(dpkg-deb --field "$deb" Package Version Architecture 2> /dev/null)"; then
    echo "not a valid .deb: ${deb##*/}" >&2
    failed=1
    continue
  fi
  id="$(awk '
    $1 == "Package:" { package = $2 }
    $1 == "Version:" { version = $2 }
    $1 == "Architecture:" { architecture = $2 }
    END { print package "_" version "_" architecture }' <<< "$fields")"
  sha256="$(sha256sum < "$deb" | cut -d' ' -f1)"
  if [ -z "${signed["$sha256 $id"]:-}" ]; then
    echo "not in a signed index: ${deb##*/} ($id)" >&2
    failed=1
  fi
done
if [ "$failed" -ne 0 ]; then
  exit 1
fi
echo "Verified $# .deb files against $indexes signed indexes"
