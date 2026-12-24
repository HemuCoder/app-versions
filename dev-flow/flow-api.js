export const REPOSITORY = 'HemuCoder/DanaSkill';
export const BRANCH = 'borun/local-dev';
export const SKILL_DIR = 'dev-flow/';
export const FILE_PATH = `${SKILL_DIR}flow.json`;
const API_ROOT = `https://api.github.com/repos/${REPOSITORY}`;
export const API_URL = `${API_ROOT}/contents/${FILE_PATH}`;
export const fileWebUrl = path => `https://github.com/${REPOSITORY}/blob/${BRANCH}/${path}`;
export const FILE_WEB_URL = fileWebUrl(FILE_PATH);
export const HISTORY_WEB_URL = `https://github.com/${REPOSITORY}/commits/${BRANCH}/${FILE_PATH}`;
export const TOKEN_STORAGE_KEY = 'dev-flow.github-token';
export const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new?name=dev-flow%20%E9%85%8D%E7%BD%AE&description=%E6%9B%B4%E6%96%B0%20DanaSkill%20%E7%9A%84%20dev-flow%20%E9%85%8D%E7%BD%AE&target_name=HemuCoder&expires_in=366&contents=write';

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function stageRoles(stage) {
  return stage.roles === undefined ? [] : stage.roles;
}

export function flowsUsingRole(data, roleName) {
  return data.flows.filter(flow => flow.stages.some(stage => stageRoles(stage).includes(roleName))).map(flow => flow.name);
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

const isText = value => typeof value === 'string' && value.length > 0;
const isOptionalText = value => value === undefined || typeof value === 'string';

function validateModels(models) {
  const agents = Object.keys(models);
  if (!agents.length) invalidFlow();
  agents.forEach(agent => {
    const list = models[agent];
    if (!Array.isArray(list) || !list.length || !list.every(isText)) invalidFlow();
  });
}

function validateRoles(roles, models) {
  Object.values(roles).forEach(role => {
    if (!isRecord(role) || !isText(role.agent) || !isText(role.model) || !isOptionalText(role.note)) invalidFlow();
    if (!Object.prototype.hasOwnProperty.call(models, role.agent) || !models[role.agent].includes(role.model)) invalidFlow();
  });
}

function validateStage(stage, roles) {
  if (!isRecord(stage) || !isText(stage.name) || !isOptionalText(stage.note)) invalidFlow();
  if (stage.roles !== undefined && (!Array.isArray(stage.roles) || !stage.roles.every(name => Object.prototype.hasOwnProperty.call(roles, name)))) invalidFlow();
  if (stage.report !== undefined && (!isRecord(stage.report) || !isText(stage.report.name) || !isText(stage.report.example))) invalidFlow();
}

export function validateFlow(data) {
  if (!isRecord(data) || !isRecord(data.roles) || !Array.isArray(data.flows) || !data.flows.length || !isRecord(data.models)) invalidFlow();
  validateModels(data.models);
  validateRoles(data.roles, data.models);
  data.flows.forEach(flow => {
    if (!isRecord(flow) || !isText(flow.name) || !isOptionalText(flow.when) || !Array.isArray(flow.stages) || !flow.stages.length) invalidFlow();
    flow.stages.forEach(stage => validateStage(stage, data.roles));
  });
}

function requestFailed(response) {
  return Object.assign(new Error('GitHub request failed'), { status: response.status });
}

async function getJson(token, url) {
  const response = await fetch(url, { headers: authHeaders(token) });
  if (!response.ok) throw requestFailed(response);
  return response.json();
}

export async function fetchRemoteFlow(token) {
  const payload = await getJson(token, API_URL);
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

// dev-flow 目录下的全部文件，路径去掉 dev-flow/ 前缀；sha 用来按内容缓存
export async function fetchSkillTree(token) {
  const payload = await getJson(token, `${API_ROOT}/git/trees/${encodeURIComponent(BRANCH)}?recursive=1`);
  return payload.tree
    .filter(item => item.type === 'blob' && item.path.startsWith(SKILL_DIR))
    .map(item => ({ path: item.path.slice(SKILL_DIR.length), sha: item.sha }));
}

export async function fetchBlobText(token, sha) {
  const payload = await getJson(token, `${API_ROOT}/git/blobs/${sha}`);
  return decodeBase64Utf8(payload.content);
}

// 用 GitHub 自己的渲染器，页面上不引第三方脚本：页面里存着有写权限的 token
export async function renderMarkdown(token, text) {
  const response = await fetch('https://api.github.com/markdown', {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ text, mode: 'markdown', context: REPOSITORY })
  });
  if (!response.ok) throw requestFailed(response);
  return response.text();
}

export async function putRemoteFlow(token, data, sha, message) {
  const content = JSON.stringify(data, null, 2) + '\n';
  const response = await fetch(API_URL, {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify({ message, content: encodeBase64Utf8(content), sha })
  });
  if (!response.ok) throw requestFailed(response);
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
