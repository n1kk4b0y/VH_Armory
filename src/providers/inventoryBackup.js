const folder = 'data/the_vault_inventory_backups';

function latestCapture(names) {
  let latest = null;
  for (const name of names) {
    const match = /^(logout|vault_join)-(\d{1,12})\.dat$/.exec(name);
    if (!match) continue;
    const timestamp = Number(match[2]);
    if (!latest || timestamp > latest.timestamp || (timestamp === latest.timestamp && match[1] === 'logout')) {
      latest = { name, timestamp, kind: match[1] === 'logout' ? 'logout' : 'vault-entry' };
    }
  }
  return latest;
}

module.exports = { folder, latestCapture };
