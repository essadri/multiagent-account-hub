#!/bin/bash
# Account Hub post-install: make the app usable by the normal user.
# Fixes from real install test on Ubuntu:
# - /opt/AccountHub must be readable/executable by everyone (not root-only)
# - chrome-sandbox must be setuid root 4755 or Electron aborts on start
# - desktop entry + icon must be readable or the app hides from the apps menu
chmod -R a+rX /opt/AccountHub || true
chown root:root /opt/AccountHub/chrome-sandbox || true
chmod 4755 /opt/AccountHub/chrome-sandbox || true
chmod 644 /usr/share/applications/multiagent-account-hub.desktop || true
chmod 644 /usr/share/icons/hicolor/512x512/apps/multiagent-account-hub.png || true
chmod 644 /usr/share/icons/hicolor/scalable/apps/multiagent-account-hub.svg || true
chmod -R a+rX /usr/share/icons/hicolor || true

if type update-alternatives 2>/dev/null >&1; then
    if [ -L '/usr/bin/multiagent-account-hub' -a -e '/usr/bin/multiagent-account-hub' -a "`readlink '/usr/bin/multiagent-account-hub'`" != '/etc/alternatives/multiagent-account-hub' ]; then
        rm -f '/usr/bin/multiagent-account-hub'
    fi
    update-alternatives --install '/usr/bin/multiagent-account-hub' 'multiagent-account-hub' '/opt/AccountHub/multiagent-account-hub' 100 || ln -sf '/opt/AccountHub/multiagent-account-hub' '/usr/bin/multiagent-account-hub'
else
    ln -sf '/opt/AccountHub/multiagent-account-hub' '/usr/bin/multiagent-account-hub'
fi

if hash update-desktop-database 2>/dev/null; then
    update-desktop-database /usr/share/applications || true
fi
if hash gtk-update-icon-cache 2>/dev/null; then
    gtk-update-icon-cache -f /usr/share/icons/hicolor || true
fi
