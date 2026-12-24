import { fetchSkillTree, fetchBlobText, renderMarkdown } from './flow-api.js';

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/;

// GitHub 的渲染器会把开头的 frontmatter 画成分隔线加大标题，所以先拆出来单独展示
function splitFrontmatter(text) {
  const match = text.match(FRONTMATTER);
  if (!match) return { meta: [], body: text };
  const meta = match[1].split('\n')
    .map(line => line.match(/^([\w-]+):\s*(.*)$/))
    .filter(Boolean)
    .map(([, key, value]) => [key, value]);
  return { meta, body: text.slice(match[0].length) };
}

function reportPage(css, fragment) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style>`
    + '<style>body{padding:22px 26px 32px}</style></head>'
    + `<body><div class="r">${fragment}</div></body></html>`;
}

// 读 DanaSkill 里 dev-flow 目录的文件。内容按 sha 缓存，同一个 sha 的内容永远不变，不用失效
export function createSkillFiles(getToken) {
  let treeRequest = null;
  const texts = new Map();
  const markdowns = new Map();

  function remember(map, key, load) {
    if (!map.has(key)) {
      const request = load();
      request.catch(() => map.delete(key));
      map.set(key, request);
    }
    return map.get(key);
  }

  function tree() {
    if (!treeRequest) {
      treeRequest = fetchSkillTree(getToken());
      treeRequest.catch(() => { treeRequest = null; });
    }
    return treeRequest;
  }

  async function entry(path) {
    const found = (await tree()).find(item => item.path === path);
    if (!found) throw Object.assign(new Error('找不到文件'), { status: 404 });
    return found;
  }

  async function read(path) {
    const { sha } = await entry(path);
    return remember(texts, sha, () => fetchBlobText(getToken(), sha));
  }

  async function markdown(path) {
    const { sha } = await entry(path);
    return remember(markdowns, sha, async () => {
      const { meta, body } = splitFrontmatter(await read(path));
      return { meta, html: await renderMarkdown(getToken(), body) };
    });
  }

  async function report(path) {
    const [css, fragment] = await Promise.all([read('report/kit.css'), read(path)]);
    return reportPage(css, fragment);
  }

  return { tree, entry, read, markdown, report, reset: () => { treeRequest = null; } };
}
