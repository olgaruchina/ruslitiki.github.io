import { labelsFor } from './labels.mjs';
import { prepareOpeningFields } from './opening.mjs';
import { sectionAnchors, publicSectionAnchors, hasHowItWorksVideoBookmark, materializeSectionAnchors } from './anchors.mjs';

export const DESIGN_OPTIONS = {
  composition: { split: 'Introduction beside the book', 'book-left': 'Book beside the introduction', stacked: 'One column', centered: 'Centred introduction' },
  width: { compact: 'Compact', standard: 'Standard', wide: 'Wide' },
  spacing: { compact: 'Compact', comfortable: 'Comfortable', airy: 'Airy' },
  logoSize: { small: 'Small', medium: 'Medium', large: 'Large' },
  headingSize: { modest: 'Modest', large: 'Large', display: 'Extra large' },
  headingFont: { literata: 'Literata — literary serif', golos: 'Golos Text — clean sans serif' },
  bodyFont: { golos: 'Golos Text — clean sans serif', literata: 'Literata — literary serif' },
  buttonStyle: { soft: 'Soft corners', square: 'Square', pill: 'Rounded', outline: 'Outline' },
  artworkPlacement: { 'below-title': 'Below the book title', 'above-title': 'Above the book title', 'below-note': 'Below the description' },
  artworkSize: { full: 'Full width', medium: 'Medium', small: 'Small' },
};
export const DESIGN_DEFAULTS = {
  composition:'split', width:'standard', spacing:'comfortable', logoSize:'large', headingSize:'large',
  headingFont:'literata', bodyFont:'golos', bodySize:18, buttonStyle:'soft',
  background:'#b4cdf6', ink:'#141321', accent:'#23156b', artworkPlacement:'below-title', artworkSize:'full', bookImprints:false,
};
export const PALETTES = {
  blue:{label:'Ruslitiki blue',background:'#b4cdf6',ink:'#141321',accent:'#23156b'},
  white:{label:'White & indigo',background:'#ffffff',ink:'#141321',accent:'#23156b'},
  night:{label:'Evening reading',background:'#161b2c',ink:'#f5f7fc',accent:'#c3d7ff'},
};
export const SECTION_OPTIONS = {
  divider:{auto:'Automatic',line:'Show line',none:'No line'},
  width:{reading:'Reading width',full:'Full width',narrow:'Narrow'},
  align:{left:'Left',center:'Centre',right:'Right'},
  tone:{plain:'Plain',panel:'Bordered',accent:'Accent colour'},
  layout:{single:'One column',columns:'Two text columns',split:'Heading beside text'},
  imageLayout:{left:'Image on the left',right:'Image on the right',above:'Image above text'},
  imageRatio:{auto:'Original proportions',landscape:'Landscape crop',square:'Square crop',portrait:'Portrait crop'},
  buttonKind:{primary:'Filled',outline:'Outline',text:'Text link'},
};
export const SECTION_TYPES = {text:'Text',image:'Image and text',video:'YouTube video',button:'Button',faq:'Question and answer',quote:'Quote',archive:'Past reads'};
export const MAX_SECTIONS = 24;

export function youtubeVideoId(value) {
  if(typeof value!=='string' || value.length>2000)return null;
  try{
    const url=new URL(value);
    if(url.protocol!=='https:' || url.username || url.password || url.port)return null;
    let id;
    if(url.hostname==='youtu.be')id=url.pathname.slice(1);
    else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)){
      id=url.pathname==='/watch'?url.searchParams.get('v'):url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)$/)?.[1];
    }else if(url.hostname==='www.youtube-nocookie.com')id=url.pathname.match(/^\/embed\/([^/]+)$/)?.[1];
    return /^[A-Za-z0-9_-]{11}$/.test(id || '')?id:null;
  }catch{return null;}
}

export function safeButtonUrl(value) {
  if(typeof value!=='string' || !value || value.length>2000 || /[\s<>\r\n]/.test(value))return false;
  if(/^#[a-z][a-z0-9-]*$/i.test(value) || /^\/(?:[a-z0-9_-]+\/)*$/i.test(value))return true;
  if(/^mailto:[^\s<>@?\r\n]+@[^\s<>@?\r\n]+\.[^\s<>@?\r\n]+$/i.test(value))return !/%/.test(value);
  try{const url=new URL(value);return url.protocol==='https:' && !url.username && !url.password;}catch{return false;}
}

export function normalizedSections(sections=[]) {
  return sections.map((section,index)=>({width:'reading',align:'left',tone:'plain',layout:'single',divider:'auto',...section,id:section.id || `section-${index+1}`}));
}
export function designFor(content) {
  const ids=normalizedSections(content.sections).map(section=>section.id);
  const existing=content.design?.blockOrder || ['opening',...ids];
  const valid=new Set(['opening',...ids]);
  const order=[...new Set(existing.filter(id=>valid.has(id)))];
  for(const id of valid)if(!order.includes(id))order.push(id);
  return {...DESIGN_DEFAULTS,...content.design,blockOrder:order};
}
const DEFAULT_MENU_LABELS={'meet-ruslitiki':'','how-the-club-works':'How it works',membership:'Membership',faq:'FAQs'};
export function navigationLabel(section) {
  return (section.navLabel??DEFAULT_MENU_LABELS[section.id]??'').trim();
}
export function sectionVisible(section) {
  return section?.visible && (section.type!=='archive' || section.books.some(book=>book.visible));
}
export function visibleArchive(content) {
  return normalizedSections(content.sections).find(section=>section.type==='archive' && sectionVisible(section));
}
export function pageNavigation(content) {
  const sections=new Map(normalizedSections(content.sections).map(section=>[section.id,section]));
  const anchors=publicSectionAnchors([...sections.values()]);
  const clubVideo=hasHowItWorksVideoBookmark([...sections.values()]);
  const labels=labelsFor(content);
  const visibleOrder=designFor(content).blockOrder.filter(id=>id==='opening' || sectionVisible(sections.get(id)));
  return visibleOrder.flatMap(id=>{
    if(id==='opening')return [{id:'first-book-title',label:labels.firstBookNav,blockId:'labels',field:'firstBookNav'}];
    const section=sections.get(id);
    const label=section.navLabel??navigationLabel(section);
    if(!label.trim())return [];
    return [{id:id==='how-the-club-works' && clubVideo?'how-the-club-works':anchors.get(id) ?? id,label,blockId:id,field:'navLabel'}];
  });
}
export function editableContent(content) {
  const draft=structuredClone(content);
  prepareOpeningFields(draft);
  if(draft.joinMode===undefined)draft.joinMode=draft.status==='coming-soon'?'waitlist':'patreon';
  draft.sections=normalizedSections(draft.sections);
  materializeSectionAnchors(draft);
  draft.design=designFor(draft);
  draft.labels=labelsFor(draft);
  return draft;
}
export function contrast(first,second) {
  const luminance=hex=>{
    const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(value=>value<=0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4);
    return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
  };
  const a=luminance(first),b=luminance(second);
  return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
}
export function validateDesign(content) {
  const errors=[];
  const input=content.design;
  if(input===undefined)return errors;
  if(!input || typeof input!=='object' || Array.isArray(input))return ['Layout & style: expected a group of settings.'];
  for(const key of Object.keys(input))if(!Object.hasOwn(DESIGN_DEFAULTS,key) && key!=='blockOrder')errors.push(`Layout & style: unknown setting “${key}”.`);
  for(const [key,choices] of Object.entries(DESIGN_OPTIONS))if(input[key]!==undefined && (typeof input[key]!=='string' || !Object.hasOwn(choices,input[key])))errors.push(`Layout & style: choose a supported ${key}.`);
  if(input.bodySize!==undefined && (!Number.isInteger(input.bodySize) || input.bodySize<16 || input.bodySize>22))errors.push('Text size: choose a whole number from 16 to 22.');
  if(Object.hasOwn(input,'bookImprints') && typeof input.bookImprints!=='boolean')errors.push('Background book drawings: choose on or off.');
  for(const key of ['background','ink','accent'])if(input[key]!==undefined && (typeof input[key]!=='string' || !/^#[0-9a-f]{6}$/i.test(input[key])))errors.push(`Colours: ${key} must be a six-digit hex colour, such as #b4cdf6.`);
  const design={...DESIGN_DEFAULTS,...input};
  if(['background','ink','accent'].every(key=>typeof design[key]==='string' && /^#[0-9a-f]{6}$/i.test(design[key]))){
    if(contrast(design.background,design.ink)<4.5)errors.push('Colours: text needs more contrast with the page background. Choose a darker text colour or a lighter background (or the reverse).');
    if(contrast(design.background,design.accent)<4.5)errors.push('Colours: the accent needs more contrast with the page background for readable outline buttons.');
  }
  if(input.blockOrder!==undefined){
    const expected=['opening',...normalizedSections(content.sections).map(section=>section.id)];
    if(!Array.isArray(input.blockOrder) || input.blockOrder.length!==expected.length || new Set(input.blockOrder).size!==expected.length || expected.some(id=>!input.blockOrder.includes(id)))errors.push('Page order: include the introduction and every content block exactly once.');
  }
  return errors;
}
export function designVariables(design) {
  const heading={literata:"'Literata',Georgia,serif",golos:"'Golos Text',system-ui,sans-serif"};
  const values={
    '--page-bg':design.background,'--ink':design.ink,'--indigo':design.accent,
    '--muted-ink':design.ink==='#141321' && design.background==='#b4cdf6'?'#434454':'color-mix(in srgb,var(--ink) 78%,var(--page-bg))',
    '--button-ink':contrast(design.accent,'#ffffff')>=contrast(design.accent,'#000000')?'#ffffff':'#000000',
    '--heading-font':heading[design.headingFont],'--body-font':heading[design.bodyFont],
    '--copy-size':`${design.bodySize/16}rem`,
    '--page-width':{compact:'1050px',standard:'1280px',wide:'1680px'}[design.width],
    '--logo-width':{small:'22.5rem',medium:'28rem',large:'34rem'}[design.logoSize],
    '--section-space':{compact:'clamp(1.75rem,3vw,3rem)',comfortable:'clamp(2.5rem,5vw,4.8rem)',airy:'clamp(3.5rem,7vw,6.5rem)'}[design.spacing],
    '--heading-size':{modest:'clamp(2.2rem,3.5vw,3rem)',large:'clamp(2.5rem,4.4vw,3.75rem)',display:'clamp(2.7rem,5.5vw,4.8rem)'}[design.headingSize],
    '--art-width':{small:'58%',medium:'78%',full:'100%'}[design.artworkSize],
  };
  return Object.entries(values).map(([key,value])=>`${key}:${value}`).join(';');
}

// Group only adjacent visible FAQ questions, without reordering any blocks.
export function groupedSections(content) {
  const sections=new Map(normalizedSections(content.sections).map(section=>[section.id,section]));
  const groups=[];
  for(const id of designFor(content).blockOrder){
    if(id!=='opening' && !sectionVisible(sections.get(id)))continue;
    const previous=groups.at(-1);
    if(sections.get(id)?.type==='faq' && previous?.[0]==='faq' && sections.get('faq')?.type==='text')previous.push(id);
    else groups.push([id]);
  }
  return groups;
}
