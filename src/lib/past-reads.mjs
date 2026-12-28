const monthFormatter = new Intl.DateTimeFormat('en', {month:'long', year:'numeric', timeZone:'UTC'});
export const HOME_BOOK_LIMIT = 3;
export const validMonth = value => typeof value==='string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
export const monthLabel = value => validMonth(value) ? monthFormatter.format(new Date(value+'-01T00:00:00Z')) : '';
export const bookTitleField = book => 'book.'+book.id+'.title';

export function pastBooks(section) {
  return section.books.filter(book=>book.visible).sort((a,b)=>b.month.localeCompare(a.month));
}

// A general membership link would send a reader to the wrong checkout.
export function purchaseLink(value) {
  if(typeof value!=='string' || value.length>2000 || /[\s<>\\]/.test(value))return null;
  try {
    const url=new URL(value);
    if(url.protocol!=='https:' || !['www.patreon.com','patreon.com'].includes(url.hostname) || url.username || url.password || url.port)return null;
    if(!/^\/(?:collection\/\d+|(?:(?:c\/)?[\w.-]+\/)?(?:shop|posts|collections)\/[^/]+)\/?$/.test(url.pathname))return null;
    return url.href;
  } catch { return null; }
}

function newPastBook(content,copyCurrent=false) {
  const book=copyCurrent ? content.book : {};
  const id='b'+crypto.randomUUID().replaceAll('-','');
  return {
    id, title:book.title ?? '', month:copyCurrent ? content.readingDate.slice(0,7) : '',
    coverImage:book.coverImage || '', coverWidth:book.coverWidth || 0, coverHeight:book.coverHeight || 0,
    patreonUrl:'', visible:true,
  };
}

export function addPastBook(content,section,copyCurrent=false) {
  if(copyCurrent){
    const existing=section.books.find(book=>book.month===content.readingDate.slice(0,7) && book.title.trim()===content.book.title.trim());
    if(existing)return existing;
  }
  const book=newPastBook(content,copyCurrent);
  section.books.unshift(book);
  const formatting=copyCurrent && content.richText?.['opening:book.title'];
  if(formatting)content.richText[section.id+':'+bookTitleField(book)]=structuredClone(formatting);
  return book;
}
