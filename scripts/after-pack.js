const fs = require('fs');
const path = require('path');

// The .deb must be readable/executable by the normal user, not only root.
// v1.1.0 shipped /opt/Account Hub with restrictive permissions, so the
// installed command failed with "command not found" / "Permission denied".
function chmodRecursive(target) {
  const stat = fs.statSync(target);
  if (stat.isDirectory()) {
    fs.chmodSync(target, 0o755);
    for (const entry of fs.readdirSync(target)) {
      chmodRecursive(path.join(target, entry));
    }
  } else if (path.basename(target) === 'chrome-sandbox') {
    // Electron's Linux sandbox helper must be setuid root (mode 4755),
    // otherwise the app aborts on start.
    fs.chmodSync(target, 0o4755);
  } else {
    const executable = (stat.mode & 0o111) !== 0;
    fs.chmodSync(target, executable ? 0o755 : 0o644);
  }
}

exports.default = async function afterPack(context) {
  chmodRecursive(context.appOutDir);
};
