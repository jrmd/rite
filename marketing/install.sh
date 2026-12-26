#!/bin/sh
set -eu

# Blood Rite CLI installer
# Installs the native `rite` binary onto ~/.local/bin (or $RITE_INSTALL_DIR).
# Works both from a local clone (`sh marketing/install.sh`) and via:
#   curl -fsSL https://blood-rite.org/install.sh | sh

RITE_INSTALL_DIR="${RITE_INSTALL_DIR:-$HOME/.local/bin}"
RITE_DATA_DIR="${RITE_DATA:-${XDG_DATA_HOME:-$HOME/.local/share}/rite}"
RITE_REPO="${RITE_REPO:-https://github.com/jrmd/rite}"
RITE_REF="${RITE_REF:-main}"

mkdir -p "$RITE_INSTALL_DIR" "$RITE_DATA_DIR"

TMP_CLONE=""
cleanup() {
  if [ -n "$TMP_CLONE" ] && [ -d "$TMP_CLONE" ]; then
    rm -rf "$TMP_CLONE"
  fi
}
trap cleanup EXIT

REPO_ROOT=""
if [ -n "${0:-}" ] && [ -f "$0" ]; then
  SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
  CANDIDATE=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
  if [ -f "$CANDIDATE/academy_cli/package.blood" ]; then
    REPO_ROOT="$CANDIDATE"
  fi
fi

if [ -z "$REPO_ROOT" ]; then
  TMP_CLONE=$(mktemp -d "${TMPDIR:-/tmp}/rite-install.XXXXXX")
  echo "Fetching Blood Rite from $RITE_REPO ($RITE_REF)..."
  if command -v git >/dev/null 2>&1; then
    git clone --depth 1 --branch "$RITE_REF" "$RITE_REPO.git" "$TMP_CLONE" >/dev/null 2>&1
    REPO_ROOT="$TMP_CLONE"
  else
    curl -fsSL "$RITE_REPO/archive/refs/heads/$RITE_REF.tar.gz" | tar -xz -C "$TMP_CLONE"
    REPO_ROOT=$(find "$TMP_CLONE" -mindepth 1 -maxdepth 1 -type d | head -n 1)
  fi
fi

if command -v blood >/dev/null 2>&1 && [ -f "$REPO_ROOT/academy_cli/package.blood" ]; then
  echo "Building rite with local Blood compiler..."
  (cd "$REPO_ROOT/academy_cli" && blood build academy.main -o "$RITE_INSTALL_DIR/rite")
  chmod +x "$RITE_INSTALL_DIR/rite"
elif [ -x "$REPO_ROOT/bin/rite" ]; then
  echo "Installing prebuilt rite binary to $RITE_INSTALL_DIR/rite..."
  cp "$REPO_ROOT/bin/rite" "$RITE_INSTALL_DIR/rite"
  chmod +x "$RITE_INSTALL_DIR/rite"
else
  echo "error: could not find the blood compiler or a prebuilt bin/rite." >&2
  echo "Install Blood from https://blood-lang.org/ then re-run this script." >&2
  exit 1
fi

if [ -f "$REPO_ROOT/challenges/manifest.json" ]; then
  echo "Installing challenge manifest to $RITE_DATA_DIR/challenges/manifest.json..."
  mkdir -p "$RITE_DATA_DIR/challenges"
  cp "$REPO_ROOT/challenges/manifest.json" "$RITE_DATA_DIR/challenges/manifest.json"
fi

if [ -d "$REPO_ROOT/dist" ]; then
  echo "Installing web bundle to $RITE_DATA_DIR/dist..."
  rm -rf "$RITE_DATA_DIR/dist"
  mkdir -p "$RITE_DATA_DIR/dist"
  cp -R "$REPO_ROOT/dist/." "$RITE_DATA_DIR/dist/"
fi

echo ""
echo "Installed: $RITE_INSTALL_DIR/rite"
echo "Data dir:  $RITE_DATA_DIR"
case ":$PATH:" in
  *":$RITE_INSTALL_DIR:"*)
    echo "Ready! Run: rite init my-rite && cd my-rite && rite open"
    ;;
  *)
    echo "Add it to your PATH:"
    echo "  export PATH=\"$RITE_INSTALL_DIR:\$PATH\""
    echo "Then run: rite init my-rite && cd my-rite && rite open"
    ;;
esac
