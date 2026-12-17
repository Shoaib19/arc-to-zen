#!/bin/zsh
# Sandboxed headless test Zen: copy of the real profile WITHOUT passwords, cookies, site data or
# extensions; network blocked via a dead proxy. Driven over Marionette (mn.py) on port 28282.
#   testzen.sh start    fresh copy of the real profile + current proj_arc scripts
#   testzen.sh resume   restart on the existing test copy
#   testzen.sh stop
# Env: NOORDER=1 skips the one-time pinned-order script; NOARCICONS=1 drops the Arc-logo icons;
#      ZEN_PROFILE / SANDBOX override the source profile / sandbox folder.
# Never touches your running Zen, but it runs the same Zen.app (the loader-keeper may write to it).
D="${0:A:h}"
SRC="${D:h:h}"
S="${SANDBOX:-${TMPDIR:-/tmp}/zen-sandbox}"
ZEN_DIR="$HOME/Library/Application Support/zen"
if [[ -n "${ZEN_PROFILE:-}" ]]; then P="$ZEN_PROFILE"; else
  REL=$(awk -F= '/^\[Install/{s=1;next} /^\[/{s=0} s&&$1=="Default"{print $2; exit}' "$ZEN_DIR/profiles.ini")
  P="$ZEN_DIR/$REL"
fi
T=$S/testprofile
mkdir -p $S
stop() {
  for pid in $(pgrep -f "profile $T"); do kill $pid 2>/dev/null; done
  for i in {1..40}; do pgrep -qf "profile $T" || return 0; sleep 0.5; done
}
if [[ $1 == stop ]]; then stop; exit 0; fi
stop
if [[ $1 != resume ]]; then
  rm -rf $T; mkdir -p $T
  rsync -a --exclude storage --exclude 'cookies.sqlite*' --exclude 'logins*' --exclude key4.db \
    --exclude extensions --exclude extensions.json --exclude parent.lock --exclude lock \
    --exclude gmp-widevinecdm --exclude 'webappsstore*' --exclude user.js --exclude chrome "$P/" $T/
  mkdir -p $T/chrome/resources/loader
  cp -R $SRC/vendor/fx-autoconfig/profile/chrome/utils $T/chrome/
  cp -R $SRC/chrome/JS $T/chrome/
  [[ -n $NOORDER ]] && rm -f $T/chrome/JS/pinned-order-arc.uc.js
  cp $SRC/chrome/userContent.css $T/chrome/
  [[ -f $SRC/chrome/userChrome.css ]] && cp $SRC/chrome/userChrome.css $T/chrome/
  for f in arc-favicons.json arc-order.json; do [[ -f $SRC/data/$f ]] && cp $SRC/data/$f $T/chrome/resources/; done
  mkdir -p $T/chrome/resources/icons && cp $SRC/icons/*.icns $SRC/icons/*.png $T/chrome/resources/icons/
  [[ -n $NOARCICONS ]] && rm -f $T/chrome/resources/icons/{arc,googly-arc,party-arc}.*
  [[ -f "$P/chrome/resources/fetched-favicons.json" ]] && cp "$P/chrome/resources/fetched-favicons.json" $T/chrome/resources/
  cp $SRC/vendor/fx-autoconfig/program/config.js $SRC/vendor/fx-autoconfig/program/defaults/pref/config-prefs.js $T/chrome/resources/loader/
  cat $SRC/user.js $D/test-prefs.js > $T/user.js
fi
MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1 MOZ_HEADLESS=1 MOZ_HEADLESS_WIDTH=1440 MOZ_HEADLESS_HEIGHT=900 \
  /Applications/Zen.app/Contents/MacOS/zen -no-remote -profile $T --marionette --remote-allow-system-access > $S/testzen.log 2>&1 &
for i in {1..60}; do nc -z 127.0.0.1 28282 2>/dev/null && { echo up; exit 0; }; sleep 0.5; done
echo "failed to start"; tail -20 $S/testzen.log; exit 1
