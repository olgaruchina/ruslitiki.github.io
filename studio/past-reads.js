import { monthLabel, purchaseLink, validMonth } from '/past-reads.mjs';

function element(tag,text){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
}
function field(label,control){
  const wrapper=element('label',label);
  wrapper.append(control);
  return wrapper;
}

// Separate controls work in browsers without a month picker, including older Macs.
function monthControls(book,readingDate,update){
  const row=element('div');row.className='past-month';
  const month=element('select'),year=element('select');
  month.add(new Option('Choose month',''));
  for(let index=1;index<=12;index++){
    const value=String(index).padStart(2,'0');
    month.add(new Option(monthLabel('2000-'+value).split(' ')[0],value));
  }
  const reference=Number(readingDate.slice(0,4)) || new Date().getFullYear();
  const chosen=validMonth(book.month)?Number(book.month.slice(0,4)):reference;
  for(let i=Math.max(reference+2,chosen);i>=Math.min(2026,chosen);i--)year.add(new Option(String(i),String(i)));
  month.value=book.month.slice(5);year.value=String(chosen);
  function change(){book.month=month.value?year.value+'-'+month.value:'';update();}
  month.addEventListener('change',change);year.addEventListener('change',change);
  row.append(field('Month',month),field('Year',year));
  return row;
}

export function renderPastBooks(container,content,{change,upload,remove,format,show}){
  const opened=new Set([...container.querySelectorAll('details[open]')].map(item=>item.id));
  container.replaceChildren();
  const section=content.sections.find(item=>item.type==='archive');
  if(!section)return;
  if(!section.visible){
    const unhide=element('button','Show Past reads on the page');
    unhide.type='button';unhide.addEventListener('click',show);container.append(unhide);
  }
  for(const book of [...section.books].sort((a,b)=>(b.month || 'new').localeCompare(a.month || 'new'))){
    const card=element('details');card.className='past-entry';card.id='past-'+book.id;card.open=opened.has(card.id);
    const summary=element('summary');
    if(book.coverImage){
      const image=element('img');image.src='/media/'+book.coverImage.split('/').pop();image.alt='';
      summary.append(image);
    }
    const heading=element('span'),name=element('strong'),meta=element('small');
    heading.append(name,meta);summary.append(heading);card.append(summary);
    const title=element('input');title.value=book.title;title.maxLength=120;title.dataset.pastTitle='';
    const edit=element('button','Format title on page');edit.type='button';edit.className='text-button';
    edit.addEventListener('click',()=>format(book));
    const url=element('input');url.type='url';url.maxLength=2000;url.value=book.patreonUrl;url.placeholder='https://www.patreon.com/collection/…';
    const link=field('Patreon purchase link',url);
    const hint=element('small');link.append(hint);
    function refresh(){
      name.textContent=book.title.trim() || 'Untitled book';
      const valid=!!purchaseLink(book.patreonUrl);
      const missing=!book.title.trim()?'Add a title':!book.month?'Choose a month':!book.coverImage?'Choose a cover':!valid?'Add a purchase link':'';
      meta.textContent=[monthLabel(book.month),!book.visible?'Hidden':missing].filter(Boolean).join(' · ');
      hint.textContent=url.value && !valid?'Use the Patreon link for this book’s collection or product.':'Paste the link for this book, separate from the club membership link.';
      url.setAttribute('aria-invalid',String(!!url.value && !valid));
      edit.hidden=!book.visible || !section.visible;
    }
    const update=()=>{refresh();change();};
    title.addEventListener('input',()=>{book.title=title.value;update();});
    url.addEventListener('input',()=>{book.patreonUrl=url.value.trim();update();});
    const imageInput=element('input');imageInput.type='file';imageInput.accept='image/png,image/jpeg,image/webp';
    imageInput.addEventListener('change',()=>{if(imageInput.files[0])upload(imageInput.files[0],book);});
    const cover=field(book.coverImage?'Replace cover':'Choose a cover',imageInput);
    cover.append(element('small','PNG, JPEG or WebP up to 2 MB.'));
    const visibility=element('input');visibility.type='checkbox';visibility.checked=book.visible;
    visibility.addEventListener('change',()=>{book.visible=visibility.checked;update();});
    const toggle=element('label');toggle.append(visibility,'Show on page');
    const discard=element('button','Remove book');discard.type='button';discard.addEventListener('click',()=>remove(book));
    const actions=element('div');actions.className='section-controls';actions.append(toggle,discard);
    const titleLabel=field('Book title',title);titleLabel.className='past-title';
    card.append(titleLabel,edit,monthControls(book,content.readingDate,update),link,cover,actions);
    refresh();container.append(card);
  }
}
