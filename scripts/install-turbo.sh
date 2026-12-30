#!/bin/sh
set -eu

version=${1:-}
if [ -z "${version}" ]; then
  version=$(bun -e 'const p=JSON.parse(await Bun.file("/tmp/package.json").text()); console.log(p.devDependencies.turbo)')
fi

case ${version} in
  ""|*[!0-9.]*)
    echo "turbo must be pinned to an exact numeric version, got: ${version}" >&2
    exit 1
    ;;
esac

case $(uname -m) in
  x86_64)
    target=x86_64-unknown-linux-musl
    ;;
  aarch64|arm64)
    target=aarch64-unknown-linux-musl
    ;;
  *)
    echo "Unsupported architecture: $(uname -m)" >&2
    exit 1
    ;;
esac

archive="turbo-${version}-${target}.tar.gz"
release="https://github.com/vercel/turborepo/releases/download/v${version}"
tmp_dir=$(mktemp -d)
trap 'rm -rf "${tmp_dir}"' EXIT HUP INT TERM

cd "${tmp_dir}"
curl -fsSL "${release}/SHA256SUMS" -o SHA256SUMS
curl -fsSL "${release}/${archive}" -o "${archive}"
awk -v name="${archive}" '$2 == name && NF == 2 { print }' SHA256SUMS > turbo-checksum
[ "$(wc -l < turbo-checksum)" -eq 1 ]
sha256sum -c turbo-checksum
[ "$(tar -tzf "${archive}")" = turbo ]
tar -xzf "${archive}" -C /usr/local/bin turbo
chmod 755 /usr/local/bin/turbo
