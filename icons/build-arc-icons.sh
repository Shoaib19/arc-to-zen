#!/bin/zsh
# Builds the 3 icons that use Arc's logo (arc, googly-arc, party-arc) from YOUR copy of Arc.app.
# Arc's logo belongs to The Browser Company, so these aren't shipped in the repo.
# Needs /Applications/Arc.app, Xcode command line tools (swift + python3) and Pillow:
#   pip3 install --user pillow
set -euo pipefail
D="${0:A:h}"
ARC=/Applications/Arc.app
[[ -d $ARC ]] || { echo "Arc.app not found: skipping the Arc icons."; exit 0; }
command -v swift >/dev/null && command -v python3 >/dev/null || {
  echo "Need Xcode command line tools for the Arc icons: xcode-select --install"; exit 1; }
python3 -c "import PIL" 2>/dev/null || { echo "Need Pillow for the Arc icons: pip3 install --user pillow"; exit 1; }

T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/set"
swift "$D/src/render-app-icon.swift" "$ARC" "$T/set"
cp "$T/set/icon_512x512@2x.png" "$T/arc-base.png"
cp "$D/src/zen-base.png" "$T/"
(cd "$T" && python3 -I "$D/src/make.py")
python3 -I "$D/src/to_icns.py" "$T/arc-base.png" "$D/arc"
python3 -I "$D/src/to_icns.py" "$T/1-googly-arc.png" "$D/googly-arc"
python3 -I "$D/src/to_icns.py" "$T/2-party-arc.png" "$D/party-arc"
echo "Built Arc icons: arc, googly-arc, party-arc"
