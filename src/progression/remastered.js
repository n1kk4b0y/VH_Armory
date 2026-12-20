const { entry, numeric } = require("./native");

async function readDefinitions(provider, errors) {
  const configs = {};
  if (!provider.readVaultNativeConfig) return configs;
  for (const name of ["abilities", "talents", "armory_snapshots", "prestige_powers_gui_styles", "prestige_powers", "greed/greed_challenges"]) {
    try {
      configs[name] = (await provider.readVaultNativeConfig(name))?.data;
    } catch (error) {
      errors.push({ file:name, message:error.message });
    }
  }
  return configs;
}

// SkillProgress stores points spent. Rebuild ranks using the server's per-tier prices.
function restoreTree(root, config) {
  if (!Array.isArray(root?.children)) return root;
  const definitions = new Map();
  function index(node) {
    if (node?.id) definitions.set(node.id, node);
    for (const key of ["skills", "specializations", "children"]) {
      if (Array.isArray(node?.[key])) node[key].forEach(index);
    }
  }
  index(config?.tree);
  function restore(node) {
    const def = definitions.get(node.id);
    const base = {id:node.id, name:def?.name, type:node.kind};
    if (node.kind === "grouped") return (node.children || []).flatMap(restore);
    if (node.kind === "specialized") return {...base, specializations:(node.children || []).flatMap(restore)};
    if (!(node.spent > 0 || node.unlocked)) return [];
    let remaining = node.spent;
    let rank = 0;
    for (const step of def?.tiers || []) {
      if (!Number.isInteger(step.learnPointCost) || step.learnPointCost < 0 || step.learnPointCost > remaining) break;
      remaining -= step.learnPointCost;
      rank++;
    }
    return {...base, tier:remaining === 0 && rank > 0 ? rank : null, spentPoints:node.spent ?? 0};
  }
  return {selected:root.selectedId, skills:root.children.flatMap(restore)};
}

function readGreed(data, challenges, config, uuid, snapshot) {
  const aligned = Array.isArray(data?.PlayerEntries) && data.PlayerEntries.length === data.GreedEntries?.length;
  const index = aligned ? data.PlayerEntries.findIndex(id => String(id).replaceAll("-", "").toLowerCase() === uuid.replaceAll("-", "").toLowerCase()) : -1;
  const tree = index >= 0 ? data.GreedEntries[index] : null;
  let tier = numeric(tree?.greedTier);
  // The mod resets pre-rework trees on load.
  if (tier != null && (tree.treeVersion ?? 0) < 1) tier = 0;
  const record = entry(challenges?.players, uuid)?.value;
  const rows = Array.isArray(config?.rows) ? config.rows : [];
  function status(id) {
    if (!record) return null;
    if (record.claimed?.includes(id)) return "claimed";
    if (record.finished?.includes(id)) return "finished";
    return Object.hasOwn(record.progress || {}, id) ? "started" : "pending";
  }
  return {
    tier:tier ?? numeric(snapshot?.data?.greedTier),
    source:tier != null ? "data/the_vault_PlayerGreedTree.dat" : snapshot?.source ?? null,
    claimedTierCrates:record?.claimedTierCrates ?? null,
    challenges:rows.filter(row => Number.isInteger(row?.tier) && typeof row.id === "string")
      .map(({id,tier,text}) => ({id,tier,text,status:status(id)}))
  };
}

module.exports = {readDefinitions, restoreTree, readGreed};
