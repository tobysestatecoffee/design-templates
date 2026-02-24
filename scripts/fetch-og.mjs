/**
 * fetch-og.mjs
 * 
 * Reads templates.yml, fetches Open Graph metadata from each Canva URL,
 * and writes a cached JSON file at og-cache.json.
 * 
 * Usage:
 *   node scripts/fetch-og.mjs          # Fetches only new/uncached URLs
 *   node scripts/fetch-og.mjs --force  # Re-fetches all URLs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import yaml from 'js-yaml';
import * as cheerio from 'cheerio';
import pLimit from 'p-limit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TEMPLATES_PATH = path.join(ROOT, 'templates.yml');
const CACHE_PATH = path.join(ROOT, 'og-cache.json');

const CONCURRENCY = 3;
const FETCH_TIMEOUT = 15000; // 15 seconds
const DELAY_BETWEEN = 500;  // polite delay between batches

const forceRefresh = process.argv.includes('--force');

// ── Helpers ────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function extractOG(html) {
  const $ = cheerio.load(html);
  const getMeta = (property) =>
    $(`meta[property="${property}"]`).attr('content') ||
    $(`meta[name="${property}"]`).attr('content') ||
    '';

  return {
    ogTitle: getMeta('og:title') || $('title').text() || '',
    ogDescription: getMeta('og:description') || getMeta('description') || '',
    ogImage: getMeta('og:image') || '',
  };
}

async function fetchOGData(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
      },
      redirect: 'follow',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    const og = extractOG(html);

    return {
      ...og,
      fetchedAt: new Date().toISOString(),
      error: null,
    };
  } catch (err) {
    console.warn(`  ⚠  Failed to fetch OG for: ${url}`);
    console.warn(`     ${err.message}`);
    return {
      ogTitle: '',
      ogDescription: '',
      ogImage: '',
      fetchedAt: new Date().toISOString(),
      error: err.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

// ── Main ───────────────────────────────────────────────────────────────

async function main() {
  console.log('📦  Reading templates.yml …');
  const yamlContent = fs.readFileSync(TEMPLATES_PATH, 'utf8');
  const data = yaml.load(yamlContent);
  const templates = data.templates || [];
  console.log(`   Found ${templates.length} template(s).`);

  // Load existing cache
  let cache = {};
  if (fs.existsSync(CACHE_PATH) && !forceRefresh) {
    try {
      cache = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
      console.log(`   Loaded existing cache with ${Object.keys(cache).length} entries.`);
    } catch {
      console.warn('   ⚠  Could not parse existing cache; starting fresh.');
    }
  }

  // Determine which URLs need fetching
  const urlsToFetch = templates
    .map((t) => t.url)
    .filter((url) => forceRefresh || !cache[url] || cache[url].error);

  if (urlsToFetch.length === 0) {
    console.log('✅  All URLs are cached. Nothing to fetch.');
  } else {
    console.log(`🔄  Fetching OG data for ${urlsToFetch.length} URL(s) (concurrency: ${CONCURRENCY}) …`);

    const limit = pLimit(CONCURRENCY);

    const tasks = urlsToFetch.map((url, i) =>
      limit(async () => {
        if (i > 0 && i % CONCURRENCY === 0) {
          await sleep(DELAY_BETWEEN);
        }
        console.log(`   [${i + 1}/${urlsToFetch.length}] ${url.substring(0, 80)}…`);
        const result = await fetchOGData(url);
        cache[url] = result;
      })
    );

    await Promise.all(tasks);
  }

  // Write cache
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
  console.log(`💾  Wrote og-cache.json (${Object.keys(cache).length} entries).`);
  console.log('🎉  Done!');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
