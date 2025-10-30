import axios from 'axios';
import * as cheerio from 'cheerio';
import sanitizeHtml from 'sanitize-html';
import ejs from 'ejs';
import fs from 'fs';
import path from 'path';
import slugify from 'slugify';

const url = process.env.URL;
if (!url) {
  console.error('Missing URL env var');
  process.exit(1);
}

function absolutify(u, base) {
  if (!u) return null;
  try { return new URL(u, base).href; } catch { return u; }
}

function pick($, selectors) {
  for (const s of selectors) {
    const el = $(s).first();
    if (el && el.length && el.text().trim()) return el.text().trim();
    if (el && el.length && el.attr && el.attr('content')) return el.attr('content').trim();
  }
  return '';
}

function extractArticle(html, baseUrl) {
  const $ = cheerio.load(html);
  $('img').each((_, img) => {
    const el = $(img);
    const ds = el.attr('data-src') || el.attr('data-original') || el.attr('data-image') || el.attr('data-lazy-src');
    if (ds && !el.attr('src')) el.attr('src', ds);
  });

  const title = pick($, ['meta[property="og:title"]','meta[name="twitter:title"]','h1','title']);
  const dek   = pick($, ['meta[property="og:description"]','meta[name="description"]','.dek, .subhead, .article__dek']);
  const author= pick($, ['meta[name="author"]','[itemprop="author"]','.byline, .c-byline, .article__byline, .byline-name']);
  const pub   = pick($, ['meta[property="article:published_time"]','time[datetime]','time']);

  let bodyEl = $('[itemprop="articleBody"]').first();
  if (!bodyEl.length) bodyEl = $('article').first();
  if (!bodyEl.length) bodyEl = $('.article-body, .article__content, .c-article-body, .story-content, .story-body').first();
  if (!bodyEl.length) {
    const paras = [];
    $('p').each((_, p) => {
      const t = $(p).text().trim();
      if (t && t.length > 60) paras.push(`<p>${$(p).html()}</p>`);
    });
    bodyEl = { html: () => paras.join('\n') };
  }

  bodyEl.find && bodyEl.find('a').each((_, a) => {
    const el = $(a);
    el.attr('href', absolutify(el.attr('href'), baseUrl));
  });
  bodyEl.find && bodyEl.find('img').each((_, img) => {
    const el = $(img);
    el.attr('src', absolutify(el.attr('src'), baseUrl));
  });

  const raw = bodyEl.html ? bodyEl.html() : '';
  const clean = sanitizeHtml(raw || '', {
    allowedTags: ['p','h2','h3','strong','em','a','img','ul','ol','li','blockquote','figure','figcaption','br','span','b','i'],
    allowedAttributes: { a:['href','title','target','rel'], img:['src','alt','title','width','height'], span:['class','style'] },
    transformTags: {
      a: (t, attrs) => ({ tagName:'a', attribs:{ href:absolutify(attrs.href, baseUrl), target:'_blank', rel:'noopener noreferrer' } }),
      img: (t, attrs) => ({ tagName:'img', attribs:{ src:absolutify(attrs.src, baseUrl), alt:attrs.alt || '' } })
    },
    allowedSchemes: ['http','https','mailto']
  });

  const hero = $('meta[property="og:image"]').attr('content') ||
               $('meta[name="twitter:image"]').attr('content') ||
               $('figure img').first().attr('src') ||
               $('img').first().attr('src');

  return { title: title || 'Untitled', dek, author, pub, hero: hero ? absolutify(hero, baseUrl) : null, body: clean };
}

const resp = await axios.get(url, { headers: { 'User-Agent': 'RetroBoston/PagesAction' }, timeout: 20000 });
const article = extractArticle(resp.data, url);
const slug = slugify(article.title, { lower: true, strict: true }).slice(0, 80) || 'story';

const outDir = path.join('site','stories');
fs.mkdirSync(outDir, { recursive: true });

const template = fs.readFileSync(path.join('templates','story.ejs'), 'utf8');
const html = ejs.render(template, { ...article, sourceUrl: url });

const outPath = path.join(outDir, `${slug}.html`);
fs.writeFileSync(outPath, html, 'utf8');

// Maintain a simple manifest for the index page
const manifestPath = path.join('site','stories','manifest.json');
let manifest = [];
try { manifest = JSON.parse(fs.readFileSync(manifestPath,'utf8')); } catch {}
// Avoid duplicates by path
const rel = `stories/${slug}.html`;
if (!manifest.find(m => m.path === rel)) {
  manifest.unshift({ title: article.title, path: rel });
  manifest = manifest.slice(0, 200);
}
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

console.log('Generated:', outPath);
