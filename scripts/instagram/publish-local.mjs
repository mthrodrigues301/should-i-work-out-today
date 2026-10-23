#!/usr/bin/env node

/**
 * Publishes one prepared Instagram carousel from this computer.
 *
 * Credentials stay in .instagram.local.env (ignored by Git). Meta requires
 * public HTTPS image URLs, so the images are read from the isolated
 * instagram-assets branch, never from main.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const root = path.resolve(import.meta.dirname, "../..");
const defaultEnvFile = path.join(root, ".instagram.local.env");
const stateFile = path.join(root, ".instagram-publications.local.json");
const allowedSlots = new Set(["en", "bi", "pt"]);

function saoPauloDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function usage(message) {
  if (message) console.error(`Error: ${message}`);
  console.log(`\nUsage:\n  node scripts/instagram/publish-local.mjs --slot en [--date YYYY-MM-DD] [--dry-run]\n  node scripts/instagram/publish-local.mjs --slot en [--date YYYY-MM-DD] --confirm\n\nOptions:\n  --slot en|bi|pt     Carousel language to publish (required)\n  --date YYYY-MM-DD   Prepared batch date; defaults to today in São Paulo\n  --dry-run           Validate the remote assets without publishing\n  --confirm           Send the post to Instagram\n  --retry             Continue a manually reviewed, incomplete local attempt\n  --env PATH          Local credentials file (default: .instagram.local.env)\n`);
  process.exitCode = message ? 1 : 0;
}

function parseArgs(argv) {
  const options = { date: saoPauloDate(), dryRun: false, confirm: false, retry: false, envFile: defaultEnvFile };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--help" || argument === "-h") return { help: true };
    if (argument === "--dry-run") { options.dryRun = true; continue; }
    if (argument === "--confirm") { options.confirm = true; continue; }
    if (argument === "--retry") { options.retry = true; continue; }
    if (["--slot", "--date", "--env"].includes(argument)) {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${argument} needs a value`);
      index += 1;
      if (argument === "--slot") options.slot = value;
      if (argument === "--date") options.date = value;
      if (argument === "--env") options.envFile = path.resolve(root, value);
      continue;
    }
    throw new Error(`Unknown option ${argument}`);
  }
  if (!allowedSlots.has(options.slot)) throw new Error("Use --slot en, --slot bi, or --slot pt");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(options.date)) throw new Error("Use --date in YYYY-MM-DD format");
  if (!options.dryRun && !options.confirm) throw new Error("Use --dry-run to inspect or --confirm to publish");
  if (options.dryRun && options.confirm) throw new Error("Choose either --dry-run or --confirm");
  return options;
}

function parseEnv(source) {
  const values = {};
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator < 1) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    values[key] = value;
  }
  return values;
}

async function readConfig(envFile) {
  let source;
  try {
    source = await readFile(envFile, "utf8");
  } catch {
    throw new Error(`Credentials file not found: ${path.relative(root, envFile) || ".instagram.local.env"}. Copy .instagram.local.env.example to .instagram.local.env and fill it locally.`);
  }
  const env = parseEnv(source);
  const token = env.INSTAGRAM_ACCESS_TOKEN;
  const accountId = env.INSTAGRAM_ACCOUNT_ID || "17841426213015781";
  const graphHost = (env.INSTAGRAM_GRAPH_HOST || "https://graph.facebook.com").replace(/\/$/, "");
  const graphVersion = env.INSTAGRAM_GRAPH_API_VERSION || "v25.0";
  const assetBaseUrl = (env.INSTAGRAM_ASSET_BASE_URL || "").replace(/\/$/, "");
  if (!token || /^(replace|paste|your|example)/i.test(token)) throw new Error("INSTAGRAM_ACCESS_TOKEN is missing in the local credentials file");
  if (!/^https:\/\/graph\.facebook\.com$/i.test(graphHost)) throw new Error("INSTAGRAM_GRAPH_HOST must be https://graph.facebook.com for a Facebook Login token");
  if (!/^\d+$/.test(accountId)) throw new Error("INSTAGRAM_ACCOUNT_ID must be a numeric Instagram account ID");
  if (!/^https:\/\//.test(assetBaseUrl)) throw new Error("INSTAGRAM_ASSET_BASE_URL must be an HTTPS URL");
  return { token, accountId, graphHost, graphVersion, assetBaseUrl };
}

async function fetchManifest(assetBaseUrl, date, slot) {
  const manifestUrl = `${assetBaseUrl}/social/instagram/daily/${date}/manifest.json`;
  const response = await fetch(manifestUrl, { headers: { "cache-control": "no-cache" } });
  if (!response.ok) throw new Error(`Prepared assets for ${date} are not publicly available (HTTP ${response.status})`);
  const manifest = await response.json();
  const post = manifest?.posts?.find(item => item.language === slot);
  if (!post || !Array.isArray(post.files) || post.files.length < 2 || !post.caption) {
    throw new Error(`Prepared ${slot} carousel for ${date} is invalid`);
  }
  const imageUrls = post.files.map(file => `${assetBaseUrl}/social/instagram/daily/${date}/${file}`);
  await Promise.all(imageUrls.map(async imageUrl => {
    const imageResponse = await fetch(imageUrl, { method: "HEAD" });
    const contentType = imageResponse.headers.get("content-type") || "";
    if (!imageResponse.ok || !contentType.startsWith("image/")) {
      throw new Error(`Prepared image is not publicly available: ${imageUrl}`);
    }
  }));
  return { manifestUrl, post, imageUrls };
}

async function loadState() {
  try { return JSON.parse(await readFile(stateFile, "utf8")); }
  catch (error) {
    if (error.code === "ENOENT") return { publications: {} };
    throw new Error("The local publication record cannot be read; fix it before publishing to avoid duplicates");
  }
}

async function saveState(state) {
  await mkdir(path.dirname(stateFile), { recursive: true });
  const temporary = `${stateFile}.tmp`;
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, stateFile);
}

function recordKey(date, slot) { return `${date}:${slot}`; }
function pause(milliseconds) { return new Promise(resolve => setTimeout(resolve, milliseconds)); }

async function graphPost(config, pathPart, parameters) {
  const response = await fetch(`${config.graphHost}/${config.graphVersion}/${pathPart}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...parameters, access_token: config.token })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) throw new Error(body?.error?.message || `Meta API returned HTTP ${response.status}`);
  return body;
}

async function graphGet(config, pathPart, parameters) {
  const url = new URL(`${config.graphHost}/${config.graphVersion}/${pathPart}`);
  for (const [key, value] of Object.entries({ ...parameters, access_token: config.token })) url.searchParams.set(key, value);
  const response = await fetch(url);
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) throw new Error(body?.error?.message || `Meta API returned HTTP ${response.status}`);
  return body;
}

async function waitForContainer(config, containerId) {
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const state = await graphGet(config, containerId, { fields: "status_code,status" });
    if (state.status_code === "FINISHED") return;
    if (state.status_code === "ERROR" || state.status_code === "EXPIRED") throw new Error(`Instagram could not prepare the carousel (${state.status_code})`);
    await pause(1500);
  }
  throw new Error("Instagram is still preparing the carousel. The attempt was retained locally for manual review and will not retry itself.");
}

async function run() {
  let options;
  try { options = parseArgs(process.argv.slice(2)); }
  catch (error) { usage(error.message); return; }
  if (options.help) { usage(); return; }

  let previewConfig;
  if (options.dryRun) {
    try {
      const source = await readFile(options.envFile, "utf8");
      const env = parseEnv(source);
      previewConfig = { assetBaseUrl: (env.INSTAGRAM_ASSET_BASE_URL || "").replace(/\/$/, "") };
    } catch {
      throw new Error("For a dry run, create .instagram.local.env with INSTAGRAM_ASSET_BASE_URL first");
    }
  } else {
    previewConfig = await readConfig(options.envFile);
  }

  const { manifestUrl, post, imageUrls } = await fetchManifest(previewConfig.assetBaseUrl, options.date, options.slot);
  if (options.dryRun) {
    console.log(`Ready for review: ${options.date} / ${options.slot}`);
    console.log(`${imageUrls.length} slides • ${post.caption.length} caption characters`);
    console.log(`Manifest: ${manifestUrl}`);
    for (const imageUrl of imageUrls) console.log(imageUrl);
    return;
  }

  const state = await loadState();
  const key = recordKey(options.date, options.slot);
  const existing = state.publications[key];
  if (existing?.state === "published") throw new Error(`This carousel was already published locally on ${existing.publishedAt}${existing.permalink ? `: ${existing.permalink}` : ""}`);
  if (existing?.state === "waiting" || existing?.state === "publishing") {
    throw new Error("A prior attempt may have reached Instagram's final publication step. It is blocked for manual reconciliation and cannot be retried by this script.");
  }
  if (existing && !options.retry) throw new Error(`A previous ${existing.state} attempt exists. Review .instagram-publications.local.json, then use --retry only if no post was published.`);

  state.publications[key] = { state: "preparing", startedAt: new Date().toISOString(), date: options.date, slot: options.slot, manifestUrl };
  await saveState(state);
  console.log(`Preparing ${options.date} / ${options.slot} (${imageUrls.length} slides)…`);

  try {
    const children = [];
    for (const imageUrl of imageUrls) {
      const child = await graphPost(previewConfig, previewConfig.accountId, { image_url: imageUrl, is_carousel_item: "true" });
      if (!child.id) throw new Error("Instagram did not return a carousel item ID");
      children.push(child.id);
    }
    const parent = await graphPost(previewConfig, previewConfig.accountId, { media_type: "CAROUSEL", children: children.join(","), caption: post.caption });
    if (!parent.id) throw new Error("Instagram did not return a carousel ID");
    state.publications[key] = { ...state.publications[key], state: "waiting", containerId: parent.id };
    await saveState(state);

    await waitForContainer(previewConfig, parent.id);
    state.publications[key] = { ...state.publications[key], state: "publishing" };
    await saveState(state);
    const published = await graphPost(previewConfig, `${previewConfig.accountId}/media_publish`, { creation_id: parent.id });
    if (!published.id) throw new Error("Instagram did not return a published media ID");
    const media = await graphGet(previewConfig, published.id, { fields: "permalink" }).catch(() => ({}));
    state.publications[key] = { ...state.publications[key], state: "published", mediaId: published.id, permalink: media.permalink, publishedAt: new Date().toISOString() };
    await saveState(state);
    console.log(`Published ${options.date} / ${options.slot}${media.permalink ? `: ${media.permalink}` : ""}`);
  } catch (error) {
    const active = state.publications[key];
    if (active?.state === "preparing") {
      state.publications[key] = { ...active, state: "failed", failedAt: new Date().toISOString(), error: error.message };
      await saveState(state);
    }
    throw error;
  }
}

run().catch(error => {
  console.error(`Publication stopped: ${error.message}`);
  process.exitCode = 1;
});
