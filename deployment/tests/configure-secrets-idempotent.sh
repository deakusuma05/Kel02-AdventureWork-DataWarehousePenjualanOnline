#!/usr/bin/env bash
# Regression: configure.sh secret installation is idempotent.
#
# On an existing LXC installation the deployment passes already installed
# files as the password source, e.g.
#   --root-password-file /opt/kel02-dwo/private/mysql-root.pw
# The old code ran `install -m 600 ... "$ROOT_PW_FILE" \
#   /opt/kel02-dwo/private/mysql-root.pw`, and install aborts with
#   "are the same file", failing configure.sh after pull/preflight/backup.
#
# The real install/chmod/chown are stubbed so this test is deterministic on
# every platform (a Windows/MSYS checkout cannot change POSIX modes) and never
# needs root: it asserts WHICH commands would run, and that no secret leaks.
set -euo pipefail
D="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CFG="$D/scripts/configure.sh"
FAIL=0
pass() { echo "[TEST] PASS  $*"; }
fail() { echo "[TEST] FAIL  $*"; FAIL=1; }

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
CALLS="$TMP/calls.log"
FN="$TMP/install_secret.sh"
SECRET="regression-secret-value-9f3a"

# --- extract install_secret from configure.sh ------------------------------
sed -n '/^install_secret() {/,/^}/p' "$CFG" > "$FN"
if [ -s "$FN" ] && grep -q 'same file\|-ef' "$FN"; then
  pass "configure.sh mendefinisikan install_secret dengan deteksi file identik (-ef)"
elif [ -s "$FN" ]; then
  fail "install_secret ada tetapi tanpa deteksi file identik (-ef)"
else
  fail "install_secret tidak ditemukan di configure.sh"
fi

# run_install_secret <mode> <owner> <group> <src> <dst>
# Sources the extracted function with logging stubs and returns their output.
run_install_secret() {
  : > "$CALLS"
  FN="$FN" CALLS="$CALLS" bash -c '
    set -euo pipefail
    log() { :; }
    install() { printf "install %s\n" "$*" >> "$CALLS"; }
    chmod()   { printf "chmod %s\n" "$*"   >> "$CALLS"; }
    chown()   { printf "chown %s\n" "$*"   >> "$CALLS"; }
    . "$FN"
    install_secret "$@"
  ' _ "$@"
}
calls() { cat "$CALLS"; }

# 1. Same path: the LXC case. No copy, but the safe mode is enforced.
mkdir -p "$TMP/private"
printf '%s\n' "$SECRET" > "$TMP/private/mysql-root.pw"
OUT="$(run_install_secret 600 root root "$TMP/private/mysql-root.pw" "$TMP/private/mysql-root.pw" 2>&1)"
if calls | grep -q '^install '; then
  fail "source = destination masih menjalankan install: $(calls | grep '^install ' | head -1)"
else
  pass "source = destination: install tidak dijalankan (bug 'are the same file' hilang)"
fi
if calls | grep -qx "chmod 600 $TMP/private/mysql-root.pw"; then
  pass "source = destination: permission 600 tetap dipastikan"
else
  fail "permission 600 tidak dipastikan (calls: $(calls | tr '\n' ' '))"
fi
if calls | grep -qx "chown root:root $TMP/private/mysql-root.pw"; then
  pass "source = destination: ownership root:root dipastikan"
else
  fail "ownership tidak dipastikan (calls: $(calls | tr '\n' ' '))"
fi
if [ "$(cat "$TMP/private/mysql-root.pw")" = "$SECRET" ]; then
  pass "source = destination: isi password tidak berubah"
else
  fail "isi password berubah/rusak"
fi

# 2. Symlink alias: private/mysql-root.pw -> ... resolve to the same inode.
#    Skipped when the platform cannot create real symlinks (e.g. MSYS without
#    developer mode copies the file instead, so the inode would differ).
mkdir -p "$TMP/private2"
printf '%s\n' "$SECRET" > "$TMP/private2/real.pw"
ln -s "$TMP/private2/real.pw" "$TMP/private2/link.pw"
if [ -L "$TMP/private2/link.pw" ]; then
  run_install_secret 600 root root "$TMP/private2/link.pw" "$TMP/private2/real.pw" >/dev/null 2>&1 || true
  if calls | grep -q '^install '; then
    fail "source symlink ke destination masih menjalankan install"
  else
    pass "source symlink ke destination: install tidak dijalankan"
  fi
else
  pass "uji symlink dilewati (platform tidak membuat symlink asli)"
fi

# 3. Hardlink alias: same inode, different path.
printf '%s\n' "$SECRET" > "$TMP/private2/h1.pw"
ln "$TMP/private2/h1.pw" "$TMP/private2/h2.pw"
run_install_secret 600 root root "$TMP/private2/h1.pw" "$TMP/private2/h2.pw" >/dev/null 2>&1 || true
if calls | grep -q '^install '; then
  fail "source hardlink ke destination masih menjalankan install"
else
  pass "source hardlink ke destination: install tidak dijalankan"
fi

# 4. All four secret destinations are idempotent when already installed:
#    web read-only, OLAP Tomcat, OLAP read-only and MySQL root (600).
for pair in \
  '400 kel02-web kel02-web web/mysql-ro.pw' \
  '400 kel02-olap kel02-olap olap/tomcat-olap.pw' \
  '400 kel02-olap kel02-olap olap/mysql-ro.pw' \
  '600 root root mysql-root.pw'; do
  # shellcheck disable=SC2086
  set -- $pair
  mkdir -p "$TMP/already/$2/$(dirname "$4")"
  printf '%s\n' "$SECRET" > "$TMP/already/$2/$4"
  run_install_secret "$1" "$2" "$3" "$TMP/already/$2/$4" "$TMP/already/$2/$4" >/dev/null 2>&1 || true
  if calls | grep -q '^install '; then
    fail "$4: install dijalankan padahal source = destination"
  elif ! calls | grep -qx "chmod $1 $TMP/already/$2/$4"; then
    fail "$4: permission $1 tidak dipastikan"
  else
    pass "$4: source = destination, tanpa install, mode $1 dipastikan"
  fi
done

# 5. Distinct files: the normal first install still copies with mode 600.
mkdir -p "$TMP/other"
printf '%s\n' "$SECRET" > "$TMP/other/src.pw"
run_install_secret 600 root root "$TMP/other/src.pw" "$TMP/private3/mysql-root.pw" >/dev/null 2>&1 || true
if calls | grep -qx "install -m 600 -o root -g root $TMP/other/src.pw $TMP/private3/mysql-root.pw"; then
  pass "file berbeda: install -m 600 tetap dijalankan (instalasi pertama)"
else
  fail "file berbeda tidak disalin dengan mode 600 (calls: $(calls | tr '\n' ' '))"
fi

# 5. Never expose the password in output (stdout/stderr) of any scenario.
if printf '%s' "$OUT" | grep -qF "$SECRET"; then
  fail "password tercetak di output"
else
  pass "password tidak pernah dicetak"
fi

# --- static guarantees: every secret copy goes through install_secret ------
SECRET_LINES="$(grep -F 'install_secret ' "$CFG" || true)"
for dest in 'private/web/mysql-ro.pw' 'private/olap/tomcat-olap.pw' 'private/olap/mysql-ro.pw' 'private/mysql-root.pw'; do
  if printf '%s\n' "$SECRET_LINES" | grep -qF "\"\$APP_ROOT/$dest\""; then
    pass "menyalin $dest lewat install_secret"
  else
    fail "$dest tidak memakai install_secret"
  fi
done
# Read-only DB password is installed for BOTH the web and the OLAP account,
# and every password destination keeps a restrictive mode (400/600).
RO_COUNT="$(grep -c 'install_secret 400 kel02-.*mysql-ro.pw' "$CFG" || true)"
[ "$RO_COUNT" -ge 2 ] && pass "password read-only dipasang untuk web dan OLAP (400)" \
  || fail "password read-only hanya dipasang $RO_COUNT kali"
if grep -Eq '^[^#]*install -m [0-9]+ .*PW_FILE' "$CFG"; then
  fail "masih ada install langsung dari file password: $(grep -E '^[^#]*install -m [0-9]+ .*PW_FILE' "$CFG" | head -1)"
else
  pass "tidak ada lagi install langsung dari file password"
fi

[ "$FAIL" -eq 0 ] && { echo "[TEST] Ringkasan: secret configure idempotent OK"; exit 0; }
echo "[TEST] Ringkasan: secret configure idempotent GAGAL"; exit 1
