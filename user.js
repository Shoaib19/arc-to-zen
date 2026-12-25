// proj_arc — Zen tweaks to make it feel like Arc.
// Linked into the Zen profile; Zen applies these on every startup.

// Ctrl+Tab -> previously used tab (Arc behaviour), not next tab in sidebar order.
// Quick tap = jump to last tab; hold Ctrl and keep tapping Tab = go further back.
user_pref("browser.ctrlTab.sortByRecentlyUsed", true);
// Show unloaded tabs in the Ctrl+Tab tray too (like Arc). Zen hides them by default, so after a
// restart or once tab-archive unloads tabs, the tray had only 1-2 entries.
user_pref("zen.ctrlTab.show-pending-tabs", true);

// Cmd+W on a pinned tab / Favorite: unload it, keep it pinned, reset it to its pinned URL and switch
// to the most recent open tab (Arc behaviour). chrome/JS/ctrltab-hide-closed.uc.js keeps it out of Ctrl+Tab.
user_pref("zen.pinned-tab-manager.close-shortcut-behavior", "reset-unload-switch");

// Cmd+click / middle-click a link: open it in a background tab and stay on the current page (Arc behaviour).
user_pref("browser.tabs.loadInBackground", true);

// Load chrome/userContent.css (yellow frame on localhost pages).
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);

// Two-finger swipe over the empty area below the tabs: removes one drag source; chrome/userChrome.css does the rest.
// Zen makes that area a window-drag handle; on macOS drag regions swallow trackpad swipes.
// Trade-off: can't move the window by grabbing that empty area (top bar still works).
user_pref("zen.view.draggable-sidebar", false);
