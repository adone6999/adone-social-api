// Renders every route to static HTML after `vite build`, so each page is a real
// file with its full content: fast first paint, readable by search engines and
// by Play Store policy checks, and no server rewrites needed for known pages.
// Old links such as /privacy-policy.html are written out as files too.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const { render, pages, appShell } = await import(pathToFileURL(path.join(root, 'dist-ssr', 'entry-server.js')).href)

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const origin = new URL(pages.find((p) => p.path === '/').canonical).origin

function head(page) {
  const ogImage = `${origin}/og-image.png`
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="AdOne" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:image" content="${esc(ogImage)}" />`,
  ]
  if (page.canonical) {
    tags.push(`<meta property="og:url" content="${esc(page.canonical)}" />`)
    tags.push(`<link rel="canonical" href="${esc(page.canonical)}" />`)
  }
  if (page.noindex) tags.push('<meta name="robots" content="noindex, nofollow" />')
  return tags.join('\n    ')
}

function write(file, html) {
  const out = path.join(dist, file)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, html)
}

for (const page of pages) {
  const html = template
    .replace('<!--app-head-->', head(page))
    .replace('<div id="root">', `<div id="root" data-rendered="${page.path}">`)
    .replace('<!--app-html-->', render(page.path))
  for (const file of page.files) write(file, html)
}

// Client-rendered routes (AdOne Social, dynamic detail URLs, unknown paths)
// get a clean shell: no pre-rendered homepage body and no canonical URL.
write(
  'app.html',
  template
    .replace('<!--app-head-->', head(appShell))
    .replace('<!--app-html-->', ''),
)

// Every indexable page at its canonical, pretty URL (the .html aliases stay
// available but point their canonical tag at these).
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  // noindex pages (the hidden account-deletion flow) stay out of the sitemap.
  ...pages
    .filter((page) => page.canonical && !page.noindex)
    .map((page) => `  <url><loc>${esc(page.canonical)}</loc></url>`),
  '</urlset>',
  '',
].join('\n')
write('sitemap.xml', sitemap)

fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true })
console.log(`prerendered ${pages.length} pages + app shell`)
