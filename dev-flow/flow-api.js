export const REPOSITORY = 'HemuCoder/DanaSkill';
export const BRANCH = 'borun/local-dev';
export const FILE_PATH = 'dev-flow/flow.json';
export const API_URL = `https://api.github.com/repos/${REPOSITORY}/contents/${FILE_PATH}`;
export const FILE_WEB_URL = `https://github.com/${REPOSITORY}/blob/${BRANCH}/${FILE_PATH}`;
export const HISTORY_WEB_URL = `https://github.com/${REPOSITORY}/commits/${BRANCH}/${FILE_PATH}`;
export const TOKEN_STORAGE_KEY = 'dev-flow.github-token';
export const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new?name=dev-flow%20%E9%85%8D%E7%BD%AE&description=%E6%9B%B4%E6%96%B0%20DanaSkill%20%E7%9A%84%20dev-flow%20%E9%85%8D%E7%BD%AE&target_name=HemuCoder&expires_in=366&contents=write';

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function stageRoles(stage) {
  return stage.roles === undefined ? [] : stage.roles;
}

export function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

function decodeBase64Utf8(value) {
  const binary = atob(value.replace(/\n/g, ''));
  const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function encodeBase64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function authHeaders(token, includeJson = false) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    ...(includeJson ? { 'Content-Type': 'application/json' } : {})
  };
}

function invalidFlow() {
  throw new Error('配置格式不正确');
}

export function validateFlow(data) {
  if (!isRecord(data) || !Array.isArray(data.stages) || !isRecord(data.models)) invalidFlow();
  const agents = Object.keys(data.models);
  if (!agents.length) invalidFlow();
  agents.forEach(agent => {
    const models = data.models[agent];
    if (!Array.isArray(models) || !models.length || models.some(m => typeof m !== 'string' || !m)) invalidFlow();
  });
  data.stages.forEach(stage => {
    if (!isRecord(stage) || typeof stage.name !== 'string' || !stage.name) invalidFlow();
    if (stage.note !== undefined && typeof stage.note !== 'string') invalidFlow();
    if (stage.roles !== undefined && !Array.isArray(stage.roles)) invalidFlow();
    stageRoles(stage).forEach(role => {
      if (!isRecord(role) || typeof role.name !== 'string' || !role.name || typeof role.agent !== 'string' || typeof role.model !== 'string') invalidFlow();
      if (!Object.prototype.hasOwnProperty.call(data.models, role.agent) || !data.models[role.agent].includes(role.model)) invalidFlow();
      if (role.note !== undefined && typeof role.note !== 'string') invalidFlow();
    });
  });
}

export async function fetchRemoteFlow(token) {
  const response = await fetch(API_URL, { headers: authHeaders(token) });
  if (!response.ok) throw Object.assign(new Error('GitHub request failed'), { status: response.status });
  const payload = await response.json();
  if (!isRecord(payload) || typeof payload.content !== 'string' || typeof payload.sha !== 'string' || !payload.sha) invalidFlow();
  let data;
  try {
    data = JSON.parse(decodeBase64Utf8(payload.content));
  } catch {
    invalidFlow();
  }
  validateFlow(data);
  return { data, sha: payload.sha };
}

export async function putRemoteFlow(token, data, sha, message) {
  const content = JSON.stringify(data, null, 2) + '\n';
  const response = await fetch(API_URL, {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify({ message, content: encodeBase64Utf8(content), sha })
  });
  if (!response.ok) throw Object.assign(new Error('GitHub request failed'), { status: response.status });
  const payload = await response.json();
  const contentInfo = isRecord(payload.content) ? payload.content : {};
  const commitInfo = isRecord(payload.commit) ? payload.commit : {};
  const nextSha = typeof contentInfo.sha === 'string' && contentInfo.sha ? contentInfo.sha : sha;
  const commitUrl = typeof commitInfo.html_url === 'string'
    ? commitInfo.html_url
    : (typeof contentInfo.html_url === 'string' ? contentInfo.html_url : '');
  return { sha: nextSha, commitUrl };
}

export function commitMessage(changes) {
  const summary = changes.map(role => `${role.name} 改用 ${role.agent}/${role.model}`).join('，');
  return `chore(dev-flow): ${summary}`;
}

const STATUS_ERROR_BUILDERS = {
  401: action => `token 无效或已过期。<a href="${TOKEN_URL}" target="_blank" rel="noreferrer">创建新 token ↗</a> 后粘贴新 token，再${action}。`,
  403: () => 'token 没有 DanaSkill 的写入权限，请在 token 设置里只选 DanaSkill 并授予 Contents 写入权限。',
  404: () => '找不到配置文件或仓库，请确认 token 已授权 DanaSkill。',
  409: () => '文件在别处被改过。请重新载入最新内容，再确认一次改动。',
  422: () => 'GitHub 拒绝了这次提交，请检查配置内容后重试。'
};

export function errorMessage(error, action) {
  if (error && error.message === '配置格式不正确') return error.message;
  const builder = error && STATUS_ERROR_BUILDERS[error.status];
  if (builder) return builder(action);
  return `网络请求失败，请检查连接后重试${action === '载入' ? '' : '生效'}。`;
}
