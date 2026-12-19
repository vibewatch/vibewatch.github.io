import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const containerId = process.env.GOOGLE_TAG_MANAGER_ID?.trim();
const outputRoot = path.resolve(process.argv[2] || '.');
const repoName = process.env.GITHUB_REPOSITORY?.split('/').pop()
  || path.basename(process.cwd());

if (containerId && !/^GTM-[A-Z0-9]+$/.test(containerId)) {
  console.error(`Invalid GOOGLE_TAG_MANAGER_ID: ${containerId}`);
  process.exit(1);
}
if (!fs.existsSync(outputRoot)) {
  console.error(`Output directory does not exist: ${outputRoot}`);
  process.exit(1);
}

function allHtmlFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...allHtmlFiles(fullPath));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) files.push(fullPath);
  }
  return files;
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('base64');
}

function createCustom404(outputRoot, name) {
  const notFoundPath = path.join(outputRoot, '404.html');
  const indexPath = path.join(outputRoot, 'index.html');
  const home = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
  if (fs.existsSync(notFoundPath)) {
    const existing = fs.readFileSync(notFoundPath, 'utf8');
    const generic = /There isn.t a GitHub Pages site here|Page not found.*GitHub Pages|404: This page could not be found|The page you requested could not be found\./i.test(existing);
    const body = existing.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, ' ').replace(/\s+/g, ' ');
    const homepageTitle = (home.match(/<title[^>]*>([^<]+)/i) || [])[1];
    const pageTitle = (existing.match(/<title[^>]*>([^<]+)/i) || [])[1];
    const looksLikeHome = homepageTitle && pageTitle === homepageTitle && !/\b404\b|not found|not in the archive|out of bounds|走出了页面|没有找到这个页面/i.test(body);
    if (!generic && !looksLikeHome && !/data-vibewatch-404/i.test(existing) && (/404|not found|not in the archive|out of bounds|走出了页面|没有找到这个页面/i.test(body) || existing !== home)) {
      return false;
    }
  }

  const title = (home.match(/<meta\s+property=["']og:site_name["']\s+content=["']([^"']+)/i) || home.match(/<meta\s+name=["']application-name["']\s+content=["']([^"']+)/i) || home.match(/<title[^>]*>([^<]+)/i) || [])[1] || name;
  const brand = title.replace(/\s+[|—·–-]\s+.*$/, '').replace(/&amp;/g, '&').trim() || name;
  const theme = (home.match(/<meta\s+name=["']theme-color["']\s+content=["']([^"']+)/i) || [])[1] || '';
  const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const safeBrand = escape(brand);
  const hash = [...name].reduce((value, character) => ((value * 33) ^ character.charCodeAt(0)) >>> 0, 5381);
  const hue = hash % 360;
  const rgb = /^#[0-9a-f]{6}$/i.test(theme) ? [1, 3, 5].map((i) => Number.parseInt(theme.slice(i, i + 2), 16)) : [];
  const brightness = rgb.length ? rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 : 0;
  const useTheme = brightness >= 65 && brightness <= 210;
  const accent = useTheme ? theme : `hsl(${hue} 75% 58%)`;
  const accentSoft = useTheme ? theme : `hsl(${hue} 70% 70%)`;
  const links = [...home.matchAll(/<link[^>]+rel=["'](?:stylesheet|preconnect|icon)["'][^>]*>/gi)].map((m) => m[0]).filter((link) => !/canonical/i.test(link)).join('\n');
  const light = /(?:color-scheme|prefers-color-scheme)[^;]{0,30}light|class=["'][^"']*\blight\b/i.test(home);
  const html = `<!doctype html>
<html lang="${home.match(/<html[^>]+lang=["']([^"']+)/i)?.[1] || 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>404 — ${safeBrand}</title>
  ${links}
  <style>
    :root { color-scheme: ${light ? 'light' : 'dark'}; --accent: ${accent}; --accent-soft: ${accentSoft}; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: ${light ? '#f5f6f8' : '#070b13'}; color: ${light ? '#101827' : '#eef3fa'}; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    body::before { content: ''; position: fixed; inset: 0; background: radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--accent) 20%, transparent), transparent 58%); pointer-events: none; }
    main { position: relative; width: min(680px, calc(100% - 40px)); text-align: center; padding: 48px 24px; }
    .code { margin: 0 0 12px; color: var(--accent); font-size: clamp(96px, 22vw, 180px); font-weight: 800; line-height: .78; letter-spacing: -.09em; text-shadow: 0 18px 60px color-mix(in srgb, var(--accent) 28%, transparent); }
    h1 { margin: 18px 0 10px; font-size: clamp(24px, 5vw, 38px); }
    p { margin: 0 auto 28px; max-width: 520px; color: ${light ? '#475467' : '#b8c2d0'}; line-height: 1.7; }
    a { display: inline-flex; align-items: center; min-height: 48px; padding: 0 22px; border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent); border-radius: 999px; color: ${light ? '#101827' : '#fff'}; background: color-mix(in srgb, var(--accent) 18%, ${light ? '#fff' : '#0b1018'}); text-decoration: none; font-weight: 700; transition: transform .16s ease, border-color .16s ease, background .16s ease; }
    a:hover { transform: translateY(-2px); border-color: var(--accent-soft); background: color-mix(in srgb, var(--accent) 28%, #0b1018); }
  </style>
</head>
<body data-vibewatch-404="${escape(name)}">
  <main>
    <div class="code">404</div>
    <h1>${safeBrand}</h1>
    <p>The page you requested could not be found.</p>
    <a href="/">Back to ${safeBrand}</a>
  </main>
</body>
</html>
`;
  fs.writeFileSync(notFoundPath, html);
  return true;
}

function addCspDomains(html) {
  return html.replace(/<meta\s+http-equiv=["']Content-Security-Policy["']\s+content=["']([^"']+)["']\s*\/?>/gi, (full, policy) => {
    let directives = new Map();
    for (const part of policy.split(';').map((value) => value.trim()).filter(Boolean)) {
      const match = /^([a-z0-9-]+)\s+(.+)$/.exec(part);
      if (match) directives.set(match[1], match[2].split(/\s+/));
      else directives.set(part, []);
    }

    const add = (name, values) => {
      const current = new Set(directives.get(name) || []);
      for (const value of values) current.add(value);
      directives.set(name, [...current]);
    };

    const gtmDomains = ['https://*.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.google.com'];
    add('script-src', gtmDomains);
    add('connect-src', gtmDomains);
    add('img-src', gtmDomains);
    add('frame-src', gtmDomains);

    const initHash = sha256(`window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':new Date().getTime(),'event':'gtm.js'});`);
    const scriptSources = new Set(directives.get('script-src') || []);
    if (![...scriptSources].some((value) => value === "'unsafe-inline'")) {
      scriptSources.add(`'sha256-${initHash}'`);
      directives.set('script-src', [...scriptSources]);
    }

    const nextPolicy = [...directives]
      .map(([name, values]) => values.length ? `${name} ${values.join(' ')}` : name)
      .join('; ');
    return full.replace(/content=["'][^"']+["']/, `content="${nextPolicy}"`);
  });
}

const initScript = `window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':new Date().getTime(),'event':'gtm.js'});`;
createCustom404(outputRoot, repoName);
let changed = 0;
for (const file of allHtmlFiles(outputRoot)) {
  if (!containerId) continue;
  let html = fs.readFileSync(file, 'utf8');
  if (html.includes(`googletagmanager.com/gtm.js?id=${containerId}`)) continue;

  html = addCspDomains(html);
  const headInjection = `<script>${initScript}</script><script async src="https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}&l=dataLayer"></script>`;
  if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${headInjection}</head>`);
  else html = `${headInjection}${html}`;

  const noscript = `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(containerId)}&l=dataLayer" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`;
  if (/<body\b[^>]*>/i.test(html)) html = html.replace(/<body\b[^>]*>/i, (tag) => `${tag}${noscript}`);
  else html = `${noscript}${html}`;

  fs.writeFileSync(file, html);
  changed++;
}

if (containerId) console.log(`Injected ${containerId} into ${changed} HTML file(s) under ${outputRoot}.`);
