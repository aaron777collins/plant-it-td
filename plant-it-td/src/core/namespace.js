// PIT = Plant It Tower Defense! global namespace. Every file attaches to it.
// Convention: one file = one sub-namespace (PIT.util, PIT.garden, PIT.td.towers …).
// Files are concatenated in build.manifest.json order, so a file may only use
// namespaces defined by files listed ABOVE it at load time (anything at call time is fine).
'use strict';
window.PIT = window.PIT || {};
PIT.VERSION = '0.1.0';
PIT.SAVE_VERSION = 1;           // bump + add a migration in storage.js when the save shape changes
PIT.DEBUG = /[?&]debug\b/.test(location.search);
PIT.td = PIT.td || {};
PIT.ui = PIT.ui || {};
PIT.ui.screens = PIT.ui.screens || {};
