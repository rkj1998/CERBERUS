/* sidecar/workspace-candidates.js — Clean Cerberus workspace resolution & StarNet legacy discovery.
   Prioritizes Cerberus's own clean default path (~/.cerberus/workspace or CERBERUS_WORKSPACES) ahead of any
   upstream StarNet/Skynet folder so fresh launches start completely isolated without colliding with StarNet's
   files or agents, while exposing optional discovery for a 1-click "Import StarNet Workspace" action. */
'use strict';

const fsNative = require('node:fs');
const osNative = require('node:os');
const pathNative = require('node:path');

function normalize(value, path, platform) {
  let out = path.resolve(String(value || ''));
  const root = path.parse(out).root;
  while (out.length > root.length && /[\\/]$/.test(out)) out = out.slice(0, -1);
  return platform === 'win32' ? out.toLowerCase() : out;
}

function dedupePaths(list, path, platform) {
  const out = [];
  for (const item of list) {
    if (!item) continue;
    const resolved = path.resolve(String(item));
    if (!out.some((existing) => normalize(existing, path, platform) === normalize(resolved, path, platform))) {
      out.push(resolved);
    }
  }
  return out;
}

function defaultCerberusWorkspace(deps) {
  const d = deps || {};
  const path = d.path || pathNative;
  const env = d.env || process.env;
  const homedir = typeof d.homedir === 'function' ? d.homedir : () => osNative.homedir();

  // 1. Explicit Cerberus override always wins
  const explicitCerberus = String(env.CERBERUS_WORKSPACES || '').trim();
  if (explicitCerberus) return path.resolve(explicitCerberus);

  // 2. Explicit CERBERUS_HOME override
  const explicitHome = String(env.CERBERUS_HOME || '').trim();
  if (explicitHome) return path.resolve(path.join(explicitHome, 'workspace'));

  // 3. Legacy explicit env override (for isolated tests / scripts setting STARNET_WORKSPACES or SKYNET_WORKSPACES)
  const explicitLegacy = String(env.STARNET_WORKSPACES || env.SKYNET_WORKSPACES || '').trim();
  if (explicitLegacy) return path.resolve(explicitLegacy);

  // 4. Clean Cerberus default workspace path (~/.cerberus/workspace)
  const home = String(homedir() || '').trim();
  if (home) return path.resolve(path.join(home, '.cerberus', 'workspace'));

  const fallbackBase = env.LOCALAPPDATA || env.APPDATA || env.XDG_DATA_HOME || '.';
  return path.resolve(path.join(String(fallbackBase), 'Cerberus', 'workspace'));
}

function appDataBases(deps) {
  const d = deps || {};
  const path = d.path || pathNative;
  const env = d.env || process.env;
  const platform = String(d.platform || process.platform || '');
  const homedir = typeof d.homedir === 'function' ? d.homedir : () => osNative.homedir();
  const bases = [env.LOCALAPPDATA, env.APPDATA, env.XDG_DATA_HOME];
  const home = String(homedir() || '');
  if (home && platform === 'darwin') bases.push(path.join(home, 'Library', 'Application Support'));
  if (home) bases.push(path.join(home, '.local', 'share'));
  return bases.filter(Boolean);
}

function cerberusWorkspaceCandidates(deps) {
  const d = deps || {};
  const path = d.path || pathNative;
  const platform = String(d.platform || process.platform || '');
  const homedir = typeof d.homedir === 'function' ? d.homedir : () => osNative.homedir();
  const home = String(homedir() || '');
  const candidates = [];

  if (home) {
    candidates.push(path.join(home, '.cerberus', 'workspace'));
    candidates.push(path.join(home, '.cerberus', 'workspaces'));
  }
  for (const base of appDataBases(d)) {
    for (const app of ['Cerberus', 'ai.cerberus.harness']) {
      candidates.push(path.join(String(base), app, 'workspace'));
      candidates.push(path.join(String(base), app, 'workspaces'));
    }
  }
  return dedupePaths(candidates, path, platform);
}

function legacyStarNetCandidates(deps) {
  const d = deps || {};
  const path = d.path || pathNative;
  const platform = String(d.platform || process.platform || '');
  const candidates = [];
  for (const base of appDataBases(d)) {
    for (const app of ['StarNet', 'Skynet', 'ai.skynet.harness']) {
      candidates.push(path.join(String(base), app, 'workspaces'));
    }
  }
  return dedupePaths(candidates, path, platform);
}

function workspaceCandidates(deps) {
  const d = deps || {};
  const path = d.path || pathNative;
  const platform = String(d.platform || process.platform || '');
  return dedupePaths(
    cerberusWorkspaceCandidates(d).concat(legacyStarNetCandidates(d)),
    path,
    platform
  );
}

function inspectLegacyStarNetWorkspaces(deps) {
  const d = deps || {};
  const fs = d.fs || fsNative;
  const path = d.path || pathNative;
  const platform = String(d.platform || process.platform || '');
  const activeRoot = d.activeRoot ? normalize(d.activeRoot, path, platform) : '';
  const results = [];

  for (const dir of legacyStarNetCandidates(d)) {
    if (activeRoot && normalize(dir, path, platform) === activeRoot) continue;
    try {
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
      const entries = fs.readdirSync(dir);
      const hasRoster = fs.existsSync(path.join(dir, 'agent.roster.json'));
      const hasSave = fs.existsSync(path.join(dir, 'agent.save.json'));
      if (!hasRoster && !hasSave && entries.length === 0) continue;
      results.push({
        path: dir,
        hasRoster,
        hasSave,
        entryCount: entries.length,
      });
    } catch (_) {
      // ignore unreadable legacy directories
    }
  }
  return results;
}

module.exports = {
  normalize,
  defaultCerberusWorkspace,
  cerberusWorkspaceCandidates,
  legacyStarNetCandidates,
  workspaceCandidates,
  inspectLegacyStarNetWorkspaces,
};
