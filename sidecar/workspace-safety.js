/* sidecar/workspace-safety.js — identify canonical user-data roots that DEV/QA must never mutate. */
'use strict';

const { normalize, workspaceCandidates } = require('./workspace-candidates.js');

function classifyWorkspace(root, deps) {
  const d = deps || {};
  const path = d.path;
  const env = d.env || {};
  const platform = String(d.platform || '');
  const homedir = typeof d.homedir === 'function' ? d.homedir : function () { return ''; };
  if (!path || typeof path.resolve !== 'function' || typeof path.join !== 'function') {
    throw new Error('workspace-safety: an injected path is required');
  }
  const candidates = workspaceCandidates({ path: path, env: env, platform: platform, homedir: homedir });
  const actual = normalize(root, path, platform);
  for (const candidate of candidates) {
    if (actual === normalize(candidate, path, platform)) {
      return { protected: true, root: path.resolve(String(root)), matched: path.resolve(candidate) };
    }
  }
  return { protected: false, root: path.resolve(String(root)), matched: '' };
}

module.exports = { classifyWorkspace: classifyWorkspace, workspaceCandidates: workspaceCandidates };
