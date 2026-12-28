import { ctaFor, formatDate, instagramProfile, joinModeFor, bookArtworkVisible } from './content.mjs';
import {signupHeadingFor,signupBenefitsFor,waitlistNoteFor,bookDescriptionFor} from './opening.mjs';
import { designFor, normalizedSections, sectionVisible, youtubeVideoId } from './design.mjs';
import { pastBooks, monthLabel } from './past-reads.mjs';
import { labelsFor } from './labels.mjs';
import { publicSectionAnchors } from './anchors.mjs';

// Editor fields are plain text. Keep their punctuation from creating Markdown links or headings.
const text = value => String(value ?? '').trim().replace(/\s+/g, ' ').replace(/[\\`*_[\]<>#!|]/g, '\\$&');
const link = (label, url, note = '') => `- [${text(label)}](<${url.replace(/</g, '%3C').replace(/>/g, '%3E')}>)${note ? `: ${text(note)}` : ''}`;

export function renderLlms(content, site) {
  const labels=labelsFor(content);
  const absolute = value => new URL(value, site).href;
  const sections = new Map(normalizedSections(content.sections).map(section => [section.id, section]));
  const anchors = publicSectionAnchors([...sections.values()]);
  const lines = [
    `# ${text(content.brand)}`, '',
    `> ${text(content.description)}`, '',
    ...(content.introduction?.trim()?[text(content.introduction),'']:[]),
    `Membership opening date: ${formatDate(content.openingDate)}.`,
    '',
    '## Website', '',
    link(content.brand, absolute('/'), 'Official book club website.'), '',
    '## Book club', '',
  ];
  for (const id of designFor(content).blockOrder) {
    if (id === 'opening') {
      const bookCopy=[...new Set([content.book.note,bookArtworkVisible(content.book)?bookDescriptionFor(content.book):''].filter(Boolean))].join(' ');
      lines.push(link(labels.bookLabel, absolute('/#first-book-title'), `${content.book.title} ${labels.authorPrefix} ${content.book.author}. ${bookCopy}`));
      if(signupHeadingFor(content))lines.push('',text(signupHeadingFor(content)));
      if(signupBenefitsFor(content))lines.push('',text(signupBenefitsFor(content)));
      continue;
    }
    const section = sections.get(id);
    if (!sectionVisible(section)) continue;
    const details = [section.lead,section.body];
    if (section.type === 'quote' && section.attribution) details.push(`Attribution: ${section.attribution}`);
    if (section.type === 'image' && section.caption) details.push(section.caption);
    const destination=section.type==='archive'?'/past-reads/':`/#${anchors.get(id)}`;
    lines.push(link(section.heading || section.buttonLabel, absolute(destination), details.filter(Boolean).join(' ')));
    if(section.type==='archive')for(const book of pastBooks(section)){
      lines.push(link(book.title,book.patreonUrl,[monthLabel(book.month),labels.pastReadCta].filter(Boolean).join('. ')));
    }
    if (section.type === 'video' && section.videoUrl) lines.push(link(`${section.heading} — YouTube video`, `https://www.youtube.com/watch?v=${youtubeVideoId(section.videoUrl)}`));
    if (section.buttonLabel && section.buttonUrl) lines.push(link(section.buttonLabel, absolute(section.buttonUrl)));
  }
  const cta = ctaFor(content);
  lines.push('', '## Join and contact', '');
  if (content.membershipPrice?.trim()) lines.push(`Membership price: ${text(content.membershipPrice)}.`, '');
  lines.push(link(cta.label, absolute(cta.url)), link('Instagram', absolute(content.instagramUrl)));
  if(joinModeFor(content)==='waitlist' && waitlistNoteFor(content))lines.push('',text(waitlistNoteFor(content)));
  const hostProfile = instagramProfile(content.hostInstagramUrl);
  if (hostProfile) lines.push(link(hostProfile.handle, hostProfile.url, 'Book club host on Instagram.'));
  if (content.email) lines.push(link(labels.contact, absolute(`mailto:${content.email}`)));
  lines.push('', '## Optional', '', link(labels.privacy, absolute('/privacy/'), 'How the website and waitlist handle personal information.'), '');
  return lines.join('\n');
}
