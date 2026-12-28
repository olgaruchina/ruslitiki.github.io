import { readFileSync } from 'node:fs';
import { validateRichContent } from './rich-fields.mjs';
import { resolve } from 'node:path';
import { validateDesign, SECTION_OPTIONS, SECTION_TYPES, MAX_SECTIONS, normalizedSections, safeButtonUrl, youtubeVideoId } from './design.mjs';
import { LABEL_FIELDS, labelsFor } from './labels.mjs';
import { validateSectionAnchors } from './anchors.mjs';
import { purchaseLink, validMonth } from './past-reads.mjs';

export const LIMITS = { heading: 100, description: 180, introduction: 400, bookNote: 300, membershipPrice: 80 };
const own = (o, key) => Object.hasOwn(o, key);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function instagramProfile(value) {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value);
    const username = url.pathname.match(/^\/([a-zA-Z0-9_.]{1,30})\/?$/)?.[1];
    if (url.protocol !== 'https:' || !['instagram.com', 'www.instagram.com'].includes(url.hostname) || url.username || url.password || url.port || !username || ['p','reel','reels','stories','explore','accounts','direct'].includes(username.toLowerCase())) return null;
    return { handle: `@${username}`, url: `https://www.instagram.com/${username}/` };
  } catch { return null; }
}

export function validateContent(data, {draft = false} = {}) {
  const errors = [];
  const string = (value, label, max, required = true) => {
    if (typeof value !== 'string' || (required && !value.trim()) || value.length > max) {
      errors.push(`${label}: enter ${required ? '1' : '0'}–${max} characters.`);
    }
  };
  const keys = (obj, allowed, label) => {
    if (!record(obj)) { errors.push(`${label}: expected a group of fields.`); return false; }
    for (const key of Object.keys(obj)) if (!allowed.includes(key)) errors.push(`${label}: unknown field “${key}”.`);
    return true;
  };
  const https = (value, label, required = true, hosts = []) => {
    if ((value === undefined || value === '') && !required) return;
    try {
      if (typeof value !== 'string') throw new Error();
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password || (hosts.length && !hosts.includes(url.hostname))) throw new Error();
    } catch { errors.push(`${label}: enter a valid HTTPS link${hosts.length ? ` on ${hosts.join(' or ')}` : ''}.`); }
  };
  if (!keys(data, ['brand','status','joinMode','heading','introHeading','description','hostInstagramUrl','introduction','signupHeading','signupBenefits','waitlistNote','membershipPrice','openingDate','readingDate','waitlistUrl','patreonUrl','email','instagramUrl','logo','logoPresentation','book','sections','seo','design','labels','richText'], 'Website')) return errors;
  if (own(data,'labels') && keys(data.labels,Object.keys(LABEL_FIELDS),'Page labels')) {
    for (const [key,field] of Object.entries(LABEL_FIELDS)) if (own(data.labels,key)) string(data.labels[key],field.title,field.max,!draft);
  }
  string(data.brand, 'Club name', 40);
  if(own(data,'heading'))string(data.heading, 'Legacy main heading', LIMITS.heading, false);
  if(own(data,'introHeading'))string(data.introHeading, 'Legacy introduction heading', LIMITS.heading, false);
  string(data.description, 'Club description', LIMITS.description);
  string(data.introduction, 'Introduction', LIMITS.introduction, false);
  for(const [key,label,max] of [['signupHeading','Join section heading',150],['signupBenefits','What members receive',2400],['waitlistNote','Waitlist explanation',600]])if(own(data,key))string(data[key],label,max,false);
  if (own(data, 'membershipPrice')) string(data.membershipPrice, 'Membership price', LIMITS.membershipPrice, false);
  if (!['coming-soon','membership-open','reading'].includes(data.status)) errors.push('Choose a valid membership state.');
  if (own(data,'joinMode') && !['waitlist','patreon'].includes(data.joinMode)) errors.push('Join button: choose the waitlist or Patreon.');
  for (const [key,label] of [['openingDate','Membership opening'],['readingDate','Reading start']]) {
    const value = data[key];
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) errors.push(`${label}: use a valid calendar date.`);
  }
  if (data.openingDate > data.readingDate) errors.push('Membership must open on or before the reading start.');
  https(data.waitlistUrl, 'Waitlist');
  https(data.patreonUrl, 'Patreon', joinModeFor(data)==='patreon', ['patreon.com','www.patreon.com']);
  https(data.instagramUrl, 'Instagram', true, ['instagram.com','www.instagram.com']);
  if (own(data, 'hostInstagramUrl') && data.hostInstagramUrl !== '' && !instagramProfile(data.hostInstagramUrl)) errors.push('Host Instagram: paste an HTTPS Instagram profile link, or leave it empty.');
  string(data.email, 'Email', 254, false);
  if (data.email && !/^[^\s<>@\r\n]+@[^\s<>@\r\n]+\.[^\s<>@\r\n]+$/.test(data.email)) errors.push('Enter a working email address, or leave the field empty.');
  if (typeof data.logo !== 'string' || !/^\/images\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/.test(data.logo)) errors.push('Logo: choose a PNG, JPEG or WebP in the image library.');
  if (!['original-banner','image'].includes(data.logoPresentation)) errors.push('Choose the logo presentation.');
  if (keys(data.book, ['title','author','note','description','showArtwork','coverImage','coverWidth','coverHeight'], 'First book')) {
    string(data.book.title, 'Book title', 120);
    string(data.book.author, 'Author', 100);
    string(data.book.note, 'Book note', LIMITS.bookNote);
    if(own(data.book,'description'))string(data.book.description,'Book description',6000,false);
    if (own(data.book,'showArtwork') && typeof data.book.showArtwork !== 'boolean') errors.push('Book illustration: visibility must be on or off.');
    if (own(data.book,'coverImage') && data.book.coverImage !== '' && (typeof data.book.coverImage !== 'string' || !/^\/images\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/.test(data.book.coverImage))) errors.push('Book cover: upload a PNG, JPEG or WebP image.');
    for (const key of ['coverWidth','coverHeight']) if (own(data.book,key) && (!Number.isInteger(data.book[key]) || data.book[key]<1 || data.book[key]>12000)) errors.push('Book cover: choose an image no larger than 12,000 pixels on either side.');
  }
  if (!Array.isArray(data.sections) || data.sections.length > MAX_SECTIONS) errors.push(`Use at most ${MAX_SECTIONS} additional sections.`);
  else data.sections.forEach((section, i) => {
    const label = `Section ${i+1}`;
    if (!keys(section, ['id','anchor','type','heading','body','lead','visible','width','align','tone','layout','divider','imageLayout','imageRatio','image','imageAlt','imageWidth','imageHeight','caption','sourceUrl','attribution','buttonLabel','buttonUrl','buttonKind','videoUrl','navLabel',...(section?.type==='archive'?['books']:[])], label)) return;
    const mustComplete=!draft && section.visible===true;
    const emptyImageBlock=section.type==='image' && section.image==='' && [section.heading,section.body,section.imageAlt,section.caption??'',section.buttonLabel??'',section.buttonUrl??'',section.sourceUrl??''].every(value=>typeof value==='string' && !value.trim());
    if(mustComplete && emptyImageBlock)errors.push(`${label}: this Image and text block is empty. Complete it, hide it, or remove it before publishing.`);
    const required=mustComplete && !emptyImageBlock;
    if (typeof section.type!=='string' || !Object.hasOwn(SECTION_TYPES,section.type)) errors.push(`${label}: choose a supported block type.`);
    if (own(section,'id') && (typeof section.id!=='string' || !/^[a-z][a-z0-9-]{0,60}$/.test(section.id) || ['opening','labels','main','canvas-content','first-book-title'].includes(section.id))) errors.push(`${label}: invalid block identifier.`);
    if(own(section,'navLabel'))string(section.navLabel,`${label} menu label`,32,false);
    string(section.heading, `${label} heading`, 150, required && section.type!=='button');
    if(own(section,'lead'))string(section.lead,`${label} lead`,150,false);
    string(section.body, `${label} text`, 1400, required && !['text','image','video','button','archive'].includes(section.type));
    if (typeof section.visible !== 'boolean') errors.push(`${label}: visibility must be on or off.`);
    for(const [key,choices] of Object.entries(SECTION_OPTIONS))if(own(section,key) && (typeof section[key]!=='string' || !Object.hasOwn(choices,section[key])))errors.push(`${label}: choose a supported ${key}.`);
    if(section.type==='archive'){
      if(!Array.isArray(section.books)){errors.push('Past reads: expected a list of books.');return;}
      const ids=new Set();
      section.books.forEach((book,index)=>{
        const name='Past read '+(index+1);
        if(!keys(book,['id','title','month','coverImage','coverWidth','coverHeight','patreonUrl','visible'],name))return;
        if(typeof book.id!=='string' || !/^b[a-z0-9]{1,40}$/.test(book.id) || ids.has(book.id))errors.push(name+': invalid or duplicate book identifier.');
        ids.add(book.id);
        if(typeof book.visible!=='boolean')errors.push(name+': visibility must be on or off.');
        const show=mustComplete && book.visible;
        string(book.title,name+' title',120,show);
        if((show || book.month!=='') && !validMonth(book.month))errors.push(name+': choose the month and year.');
        if(book.coverImage===''){
          if(show)errors.push(name+': choose a cover or hide this book.');
        }else if(typeof book.coverImage!=='string' || !/^\/images\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/.test(book.coverImage)){
          errors.push(name+': upload a PNG, JPEG or WebP cover.');
        }
        if([book.coverWidth,book.coverHeight].some(n=>!Number.isInteger(n) || n<(book.coverImage?1:0) || n>12000))errors.push(name+': choose a cover up to 12,000 pixels on each side.');
        if((show || book.patreonUrl!=='') && !purchaseLink(book.patreonUrl))errors.push(name+': paste the Patreon collection or product link for this book.');
      });
    }
    if(section.type==='image'){
      const emptyImage=section.image==='';
      if(emptyImage){if(required)errors.push(`${label}: choose an image for this Image and text block, or hide it before publishing.`);}
      else if(typeof section.image!=='string' || !/^\/images\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/.test(section.image))errors.push(`${label}: upload a PNG, JPEG or WebP image.`);
      string(section.imageAlt,`${label} image description`,300,required);
      const dimensions=[section.imageWidth,section.imageHeight];
      if(dimensions.some(value=>Number.isInteger(value) && value>12000))errors.push(`${label}: choose an image no larger than 12,000 pixels on either side.`);
      else if(dimensions.some(value=>!Number.isInteger(value) || value<(emptyImage?0:1)))errors.push(`${label}: the image size could not be read. Choose the image again.`);
      string(section.caption??'',`${label} caption`,300,false);
      https(section.sourceUrl,`${label} image source`,false);
    }
    if(section.type==='quote')string(section.attribution??'',`${label} attribution`,150,false);
    if(section.type==='video'){
      const value=section.videoUrl??'';
      if((value!=='' || (!draft && section.visible)) && !youtubeVideoId(value))errors.push(`${label} video: paste a valid YouTube video link, or keep the section hidden until it is ready.`);
    }
    if(section.type==='button' || own(section,'buttonLabel') || own(section,'buttonUrl')){
      const buttonRequired=mustComplete && (section.type==='button' || !!section.buttonLabel || !!section.buttonUrl);
      string(section.buttonLabel??'',`${label} button label`,70,buttonRequired);
      const url=section.buttonUrl??'';
      if((buttonRequired || url!=='') && !safeButtonUrl(url))errors.push(`${label} button: enter an HTTPS link, an email link, or a page/section link.`);
    }
  });
  if(Array.isArray(data.sections) && data.sections.every(record)){
    const ids=normalizedSections(data.sections).map(section=>section.id);
    if(new Set(ids).size!==ids.length)errors.push('Each content block needs a unique identifier.');
    if(data.sections.filter(section=>section.type==='archive').length>1)errors.push('Add books to the existing Past reads section.');
    errors.push(...validateSectionAnchors(normalizedSections(data.sections)));
    errors.push(...validateDesign(data));
  }
  if (keys(data.seo, ['title','description'], 'Search listing')) {
    string(data.seo.title, 'Search title', 100);
    string(data.seo.description, 'Search description', 240);
  }
  errors.push(...validateRichContent(data));
  return errors;
}

export function selectedImagePaths(data) {
  const images=new Set([data.logo]);
  if(data.book.coverImage)images.add(data.book.coverImage);
  for(const section of data.sections){
    if(!section.visible)continue;
    if(section.type==='image' && section.image)images.add(section.image);
    if(section.type==='archive')for(const book of section.books)if(book.visible && book.coverImage)images.add(book.coverImage);
  }
  return [...images];
}

export function bookCoverFor(book) {
  if (book.coverImage) return book.coverImage;
  if (book.title.trim().toLowerCase()==='dead souls' && book.author.trim().toLowerCase()==='nikolai gogol') return '/images/dead-souls-vintage-cover.jpg';
  return null;
}

export function bookArtworkVisible(book) {
  return book.showArtwork!==false && !!(bookCoverFor(book) || (book.title.trim().toLowerCase()==='eugene onegin' && book.author.trim().toLowerCase()==='alexander pushkin'));
}

export function readContent(file = process.env.RUSLITIKI_CONTENT_FILE || resolve('content/site.json')) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const errors = validateContent(data);
  if (errors.length) throw new Error(errors.join('\n'));
  return data;
}

export function joinModeFor(data) {
  return data.joinMode==='waitlist' || data.joinMode==='patreon' ? data.joinMode : data.status==='coming-soon' ? 'waitlist' : 'patreon';
}

export function ctaFor(data) {
  const labels=labelsFor(data);
  return joinModeFor(data) === 'waitlist'
    ? { label: labels.waitlistCta, url: data.waitlistUrl }
    : { label: labels.patreonCta, url: data.patreonUrl };
}

export function formatDate(iso) {
  return new Intl.DateTimeFormat('en-GB', { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' }).format(new Date(`${iso}T12:00:00Z`));
}
