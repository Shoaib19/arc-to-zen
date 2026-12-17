#!/bin/zsh
# Apply the Arc-style tweaks to Zen (macOS). Quit Zen (Cmd+Q) first.
#   ./install.sh              install / re-apply
#   ./install.sh --uninstall  remove loader, scripts, icons and the update notifier
#                             (prefs, shortcuts and CSS stay; see README)
#   ZEN_PROFILE=/path/to/profile ./install.sh   use a specific profile instead of Zen's default
#
# Normally you never need to re-run this after a Zen update: chrome/JS/loader-keeper.sys.mjs
# restores the loader from inside Zen. If an update lands while Zen is closed, a macOS
# notification asks you to run this once.
set -euo pipefail

SRC="${0:A:h}"
APP="/Applications/Zen.app"
APP_RES="$APP/Contents/Resources"
ZEN_DIR="$HOME/Library/Application Support/zen"
LOADER="$SRC/vendor/fx-autoconfig"
SUPPORT="$HOME/Library/Application Support/proj_arc"
AGENT="com.projarc.zen-loader"
AGENT_PLIST="$HOME/Library/LaunchAgents/$AGENT.plist"

[[ -d "$APP" ]] || { echo "Zen not found at $APP" >&2; exit 1; }

# Zen's default profile: the [Install...] section of profiles.ini, else the profile marked Default=1.
if [[ -n "${ZEN_PROFILE:-}" ]]; then
  PROFILE="$ZEN_PROFILE"
else
  INI="$ZEN_DIR/profiles.ini"
  [[ -f "$INI" ]] || { echo "No Zen profile yet. Start Zen once, quit it, then re-run." >&2; exit 1; }
  REL=$(awk -F= '/^\[Install/{s=1;next} /^\[/{s=0} s&&$1=="Default"{print $2; exit}' "$INI")
  if [[ -z "$REL" ]]; then
    REL=$(awk -F= '/^\[/{p=""} $1=="Path"{p=$2} $1=="Default"&&$2=="1"&&p!=""{print p; exit}' "$INI")
  fi
  [[ -n "$REL" ]] || { echo "Couldn't find Zen's default profile. Set ZEN_PROFILE=/path/to/profile." >&2; exit 1; }
  [[ "$REL" == /* ]] && PROFILE="$REL" || PROFILE="$ZEN_DIR/$REL"
fi
[[ -d "$PROFILE" ]] || { echo "Profile folder not found: $PROFILE" >&2; exit 1; }
CACHE="$HOME/Library/Caches/zen/${PROFILE#$ZEN_DIR/}/startupCache"
echo "Zen profile: $PROFILE"

if pgrep -xq zen; then
  echo "Zen is running. Quit it (Cmd+Q) first, then re-run." >&2
  exit 1
fi

if [[ "${1:-}" == "--uninstall" ]]; then
  rm -f "$APP_RES/config.js" "$APP_RES/defaults/pref/config-prefs.js"
  if [[ -f "$SUPPORT/zen-original.icns" ]]; then
    cp "$SUPPORT/zen-original.icns" "$APP_RES/firefox.icns" && touch "$APP"
  fi
  rm -rf "$PROFILE/chrome/utils" "$PROFILE/chrome/JS" "$PROFILE/chrome/resources/loader" "$PROFILE/chrome/resources/icons"
  launchctl bootout "gui/$(id -u)/$AGENT" 2>/dev/null || true
  rm -f "$AGENT_PLIST"
  rm -rf "$SUPPORT"
  rm -rf "$CACHE"
  echo "Removed. Prefs (user.js), shortcuts and CSS were left in place, see README to remove them too."
  exit 0
fi

mkdir -p "$PROFILE/chrome/resources/loader" "$SUPPORT"

# 1. Prefs: symlink is fine, Zen only reads user.js.
ln -sf "$SRC/user.js" "$PROFILE/user.js"

# 2. Shortcuts: Zen rewrites this file itself, so copy (a symlink would be replaced).
#    Shortcuts changed in about:keyboard get overwritten by this copy.
cp "$SRC/customKeys.json" "$PROFILE/customKeys.json"

# 3. Styles: userContent.css (localhost frame), userChrome.css (sidebar swipe). Zen never writes these, so symlinks are safe.
ln -sf "$SRC/chrome/userContent.css" "$PROFILE/chrome/userContent.css"
ln -sf "$SRC/chrome/userChrome.css" "$PROFILE/chrome/userChrome.css"

# 4. Script loader (fx-autoconfig): 2 files in Zen.app + utils in the profile.
mkdir -p "$APP_RES/defaults/pref"
cp "$LOADER/program/config.js" "$APP_RES/config.js"
cp "$LOADER/program/defaults/pref/config-prefs.js" "$APP_RES/defaults/pref/config-prefs.js"
rm -rf "$PROFILE/chrome/utils"
cp -R "$LOADER/profile/chrome/utils" "$PROFILE/chrome/utils"
#    Copies loader-keeper.sys.mjs restores from after an update.
cp "$LOADER/program/config.js" "$LOADER/program/defaults/pref/config-prefs.js" "$PROFILE/chrome/resources/loader/"

# 5. Our scripts. Optional data built by tools/*.py from your Arc data (see README) is copied if present.
rm -rf "$PROFILE/chrome/JS"
cp -R "$SRC/chrome/JS" "$PROFILE/chrome/JS"
for f in arc-favicons.json arc-order.json; do
  if [[ -f "$SRC/data/$f" ]]; then cp "$SRC/data/$f" "$PROFILE/chrome/resources/"; fi
done

# 6. App icons (Tools > App Icon). The Arc-logo ones are built from your own Arc.app, if you have it.
if [[ -d /Applications/Arc.app && ! -f "$SRC/icons/arc.icns" ]]; then
  "$SRC/icons/build-arc-icons.sh" || echo "(Skipped the Arc icons; the other icons still work.)"
fi
[[ -f "$SUPPORT/zen-original.icns" ]] || cp "$APP_RES/firefox.icns" "$SUPPORT/zen-original.icns"
rm -rf "$PROFILE/chrome/resources/icons"
mkdir -p "$PROFILE/chrome/resources/icons"
cp "$SRC"/icons/*.icns "$SRC"/icons/*.png "$PROFILE/chrome/resources/icons/"

# 7. Update notifier (launchd can't read ~/Desktop or ~/Documents, so it lives in Application Support).
sed "s|__REPO__|$SRC|g" "$SRC/launchd/check-loader.sh" > "$SUPPORT/check-loader.sh"
chmod +x "$SUPPORT/check-loader.sh"
launchctl bootout "gui/$(id -u)/$AGENT" 2>/dev/null || true
mkdir -p "$HOME/Library/LaunchAgents"
sed "s|__SUPPORT__|$SUPPORT|g" "$SRC/launchd/$AGENT.plist" > "$AGENT_PLIST"
launchctl bootstrap "gui/$(id -u)" "$AGENT_PLIST"

# 8. Zen caches compiled scripts; clear so changes load.
rm -rf "$CACHE"

echo "Done. Start Zen."
