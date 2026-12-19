#!/usr/bin/env bash
# Đẩy mã Apps Script của monyz lên Google bằng clasp (tài khoản sở hữu thư viện).
#
#   bash apps_script/push.sh library            # đẩy thư viện (bản HEAD)
#   bash apps_script/push.sh dev                # đẩy shim vào file DEV, gọi thư viện bản HEAD (developmentMode)
#   bash apps_script/push.sh template <version> # đẩy shim vào Template gốc, ghim thư viện ở <version>
#   bash apps_script/push.sh release "<mô tả>"  # đẩy thư viện + tạo version mới + ghim template vào version đó
#   bash apps_script/push.sh copies <version>    # đẩy shim + ghim <version> cho mọi bản sao đăng ký ở apps_script/copies/*
#   bash apps_script/push.sh copy <tên> <version> # như trên, chỉ một bản sao
#   bash apps_script/push.sh register <tên> <scriptId> # đăng ký bản sao (Script ID lấy ở URL trình Apps Script của file)
#
# shim/ là nguồn duy nhất của mã trong file Sheets; dev/src và template/src chỉ là bản build (gitignore).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
LIB_ID="$(sed -n 's/.*"scriptId": *"\([^"]*\)".*/\1/p' "$HERE/library/.clasp.json")"
TZ_NAME="Asia/Ho_Chi_Minh"

build_shim() { # $1 = dev|template|copies/<tên>, $2 = version thư viện, $3 = developmentMode true|false
  local dir="$HERE/$1/src"
  rm -rf "$dir"
  mkdir -p "$dir"
  cp "$HERE"/shim/*.gs "$dir"/
  [ -n "$(ls "$HERE"/shim/*.html 2>/dev/null)" ] && cp "$HERE"/shim/*.html "$dir"/
  cat > "$dir/appsscript.json" <<EOF
{
  "timeZone": "$TZ_NAME",
  "dependencies": {
    "libraries": [
      {
        "userSymbol": "monyz",
        "libraryId": "$LIB_ID",
        "version": "$2",
        "developmentMode": $3
      }
    ]
  },
  "webapp": {
    "executeAs": "USER_ACCESSING",
    "access": "ANYONE"
  },
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8"
}
EOF
}

latest_version() {
  (cd "$HERE/library" && clasp list-versions 2>/dev/null) | sed -n 's/^\([0-9][0-9]*\) - .*/\1/p' | sort -n | tail -1
}

case "${1:-}" in
  library)
    (cd "$HERE/library" && clasp push -f)
    ;;
  dev)
    v="$(latest_version)"
    build_shim dev "${v:-1}" true
    (cd "$HERE/dev" && clasp push -f)
    ;;
  template)
    v="${2:?cần số version thư viện, xem: (cd apps_script/library && clasp versions)}"
    build_shim template "$v" false
    (cd "$HERE/template" && clasp push -f)
    ;;
  release)
    desc="${2:?cần mô tả version}"
    (cd "$HERE/library" && clasp push -f && clasp version "$desc")
    v="$(latest_version)"
    # Web App chung (dashboard, T262/T310): trỏ deployment cố định sang version vừa tạo, link người dùng giữ nguyên.
    webapp_id="$(sed -n "s|^var MONYZ_WEBAPP_URL = 'https://script.google.com/macros/s/\([^/]*\)/exec';|\1|p" "$HERE/library/Version.gs")"
    if [ -n "$webapp_id" ]; then (cd "$HERE/library" && clasp deploy -i "$webapp_id" -V "$v" -d "$desc"); fi
    build_shim template "$v" false
    (cd "$HERE/template" && clasp push -f)
    echo "Template gốc đã ghim thư viện version $v. Nhớ cập nhật bảng phiên bản trong apps_script/README.md."
    ;;
  register)
    name="${2:?cần tên bản sao}"
    sid="${3:?cần Script ID (Tiện ích mở rộng → Apps Script, lấy đoạn giữa /projects/ và /edit)}"
    mkdir -p "$HERE/copies/$name"
    printf '{\n  "scriptId": "%s",\n  "rootDir": "src"\n}\n' "$sid" > "$HERE/copies/$name/.clasp.json"
    echo "Đã đăng ký $name ($sid). Đẩy thử: bash apps_script/push.sh copy $name <version>"
    ;;
  copy)
    name="${2:?cần tên bản sao (thư mục trong apps_script/copies/)}"
    v="${3:?cần số version thư viện}"
    [ -f "$HERE/copies/$name/.clasp.json" ] || { echo "Chưa đăng ký: apps_script/copies/$name/.clasp.json"; exit 1; }
    build_shim "copies/$name" "$v" false
    (cd "$HERE/copies/$name" && clasp push -f)
    ;;
  copies)
    v="${2:?cần số version thư viện}"
    found=0
    for f in "$HERE"/copies/*/.clasp.json; do
      [ -f "$f" ] || continue
      name="$(basename "$(dirname "$f")")"
      echo "== $name -> thư viện version $v"
      build_shim "copies/$name" "$v" false
      (cd "$HERE/copies/$name" && clasp push -f)
      found=1
    done
    [ "$found" = 1 ] || echo "Chưa có bản sao nào trong apps_script/copies/ (xem docs/release.md)."
    ;;
  *)
    sed -n '2,12p' "$0"
    exit 1
    ;;
esac
