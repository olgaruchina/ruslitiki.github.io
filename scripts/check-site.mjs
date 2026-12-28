import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { readContent, ctaFor } from '../src/lib/content.mjs';
import {visibleArchive,youtubeVideoId} from '../src/lib/design.mjs';
import {HOME_BOOK_LIMIT,pastBooks} from '../src/lib/past-reads.mjs';
import {renderLlms} from '../src/lib/llms.mjs';
const root=path.resolve(process.argv[2] || 'dist');
const content=readContent();
const home=await fs.readFile(path.join(root,'index.html'),'utf8');
const privacy=await fs.readFile(path.join(root,'privacy/index.html'),'utf8');
const llms=await fs.readFile(path.join(root,'llms.txt'),'utf8');
const sitemap=await fs.readFile(path.join(root,'sitemap.xml'),'utf8');
const archive=visibleArchive(content);
const archiveFile=path.join(root,'past-reads/index.html');
const pages=[home,privacy];
assert.equal(sitemap.includes('https://www.ruslitiki.com/past-reads/'),!!archive,'The sitemap must follow archive visibility.');
assert.equal(await fs.access(archiveFile).then(()=>true,()=>false),!!archive,'Only a visible, populated archive should have a page.');
if(archive){
  const full=await fs.readFile(archiveFile,'utf8');
  pages.push(full);
  const books=pastBooks(archive);
  const bookMonths=html=>Array.from(html.matchAll(/<time datetime="(\d{4}-\d{2})"/g),match=>match[1]);
  assert.deepEqual(bookMonths(home),books.slice(0,HOME_BOOK_LIMIT).map(book=>book.month));
  assert.deepEqual(bookMonths(full),books.map(book=>book.month));
  assert.equal(home.includes('href="/past-reads/"'),books.length>HOME_BOOK_LIMIT,'The full archive link should appear when older books exist.');
  assert.equal((full.match(/<h1(?:\s|>)/g)||[]).length,1,'The archive needs a single page heading.');
  assert.ok(full.includes('rel="canonical" href="https://www.ruslitiki.com/past-reads/"'));
}
assert.equal(llms,renderLlms(content,'https://www.ruslitiki.com/'),'The AI overview must match the content being published.');
assert.ok(home.includes('rel="describedby" href="/llms.txt"'),'The AI overview discovery link is missing.');
for(const [,id] of llms.matchAll(/https:\/\/www\.ruslitiki\.com\/#([a-z][a-z0-9-]*)/g)){
  assert.equal([...home.matchAll(new RegExp(`\\sid="${id}"`,'g'))].length,1,`AI overview target ${id} must exist exactly once.`);
}
assert.equal((home.match(/<h1(?:\s|>)/g)||[]).length,1,'Homepage must have one H1.');
assert.ok(home.includes(ctaFor(content).url),'The active signup link is missing.');
assert.ok(home.includes(`<time datetime="${content.openingDate}"`),'The membership opening date is missing.');
assert.ok(!home.includes(`<time datetime="${content.readingDate}"`),'The reading start date should not appear on the page.');
assert.ok(!home.match(/<header class="masthead"[\s\S]*?<\/header>/)?.[0].includes('Membership is open'),'The masthead should not repeat the membership state.');
assert.ok(!home.includes('Fall in love with Russian classics, one book at a time.'),'The removed introduction must stay off the page.');
assert.ok(!home.includes('Russian literature, but make it fun'),'The removed opening heading must stay off the page.');
assert.ok(!home.includes('Russian literature, but make it accessible'),'The renamed opening heading must stay off the page.');
assert.ok(home.indexOf('data-part="book"')<home.indexOf('data-part="signup"'),'The document must present the book before signup.');
assert.match(home,/<h1 id="first-book-title"/,'The monthly book must be the primary page heading.');
assert.ok(home.includes('Joining the waitlist is free. Paid membership is a separate step through Patreon.'),'The membership explanation is missing or out of date.');
assert.ok(home.includes('https://www.ruslitiki.com/'),'Canonical origin is missing.');
assert.ok(!home.includes('mailto:') || Boolean(content.email),'Do not publish an unconfigured mailbox.');
assert.ok(!home.includes('/studio') && !home.includes('.studio'),'Editor must not ship on the public page.');
assert.ok(!home.includes('googletagmanager') && !home.includes('google-analytics'),'Unexpected tracking code.');
const menu=home.match(/<nav class="section-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
assert.ok(menu,'The section menu is missing.');
assert.match(home,/<a\b[^>]*href="#main"[^>]*class="wordmark/,'The wordmark must return to the main content.');
for(const [,id] of menu.matchAll(/href="#([a-z][a-z0-9-]*)"/g)){
  assert.equal([...home.matchAll(new RegExp(`\\sid="${id}"`,'g'))].length,1,`Menu target ${id} must exist exactly once.`);
}
const introduction=home.match(/<section id="meet-ruslitiki"[^>]*>([\s\S]*?)<\/section>/)?.[1];
assert.ok(introduction?.includes('<span id="how-the-club-works" class="section-anchor-legacy"'),'The How it works bookmark must land at the introduction video.');
assert.ok(home.includes('<section id="how-the-club-works-details"'),'The written explanation must retain a separate link.');
const videos=content.sections.filter(section=>section.type==='video' && section.visible);
const frames=[...home.matchAll(/<iframe\b([^>]*)>/g)];
assert.equal(frames.length,videos.length,'Only configured visible videos may render a player.');
for(const section of videos)assert.ok(home.includes(`https://www.youtube-nocookie.com/embed/${youtubeVideoId(section.videoUrl)}`),'Video must use the approved embed source.');
for(const [attributes] of frames)assert.ok(attributes.includes('loading="lazy"') && attributes.includes('referrerpolicy="strict-origin-when-cross-origin"'),'Video must load lazily and retain its referring origin.');
for(const html of pages){
  for(const [tag,href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/g)){
    if(href.startsWith('#') || href==='/' || href.startsWith('mailto:'))assert.ok(!tag.includes('target="_blank"'),'Page navigation must stay in the current tab.');
    else assert.ok(tag.includes('target="_blank"') && tag.includes('rel="noopener"'),`Link must open separately: ${href}`);
  }
  for(const match of html.matchAll(/(?:src|href)="(\/[^"?#]*)"/g)){
    const target=match[1];
    const file=path.join(root,target.endsWith('/') ? `${target}index.html` : target);
    assert.ok((await fs.stat(file)).isFile(),`Missing local asset/link: ${target}`);
  }
}
for(const entry of ['studio','scripts','content','.studio','.git']){
  assert.equal(await fs.access(path.join(root,entry)).then(()=>true,()=>false),false,`${entry} must not ship.`);
}
const scripts=[...home.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(match=>!match[1].includes('application/ld+json'));
assert.equal(scripts.length,1,'Public interactions should share one module.');
const scriptSource=scripts[0][1].match(/src="(\/[^"?#]+)"/)?.[1];
const script=scriptSource?await fs.readFile(path.join(root,scriptSource),'utf8'):scripts[0][2];
assert.ok(scripts[0][1].includes('type="module"') && script.includes('ruslitiki-navigation') && script.includes('ruslitiki-faq'),'The public script must provide the mobile drawer and FAQ animation.');
assert.ok(script.includes('ruslitiki-book-preview'),'The cover must open the book description.');
assert.ok(script.length<15000 && !home.includes('canvas-rich-tools') && !script.includes('canvas-rich-tools'),'The public page must not include the editor runtime.');
console.log('Built-page checks passed: content, AI overview, dates, canonical, links, assets, privacy boundary and isolated public interaction script.');
