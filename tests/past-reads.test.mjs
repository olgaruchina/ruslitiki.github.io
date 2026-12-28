import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateContent,selectedImagePaths} from '../src/lib/content.mjs';
import {readContent} from './fixtures/legacy-content.mjs';
import {editableContent,groupedSections,pageNavigation,visibleArchive} from '../src/lib/design.mjs';
import {insertSection} from '../src/lib/canvas-model.mjs';
import {addPastBook,bookTitleField,monthLabel,pastBooks,purchaseLink} from '../src/lib/past-reads.mjs';
import {setCanvasRichText,pruneRichText} from '../src/lib/rich-fields.mjs';
import {fromPlainText} from '../src/lib/rich-text.mjs';
import {renderLlms} from '../src/lib/llms.mjs';

function fixture(){
  const content=editableContent(readContent());
  const section=insertSection(content,'archive','faq','past-reads');
  const book=addPastBook(content,section);
  Object.assign(book,{title:'Previous book',month:'2026-09',coverImage:'/images/cover.jpg',coverWidth:600,coverHeight:900,patreonUrl:'https://www.patreon.com/collection/123'});
  return {content,section,book};
}

test('a copy keeps the month, custom cover and title formatting when the monthly book changes',()=>{
  const {content,section}=fixture();
  Object.assign(content.book,{coverImage:'/images/october.jpg',coverWidth:555,coverHeight:888});
  const title=content.book.title;
  const doc=fromPlainText(title);doc.blocks[0].runs[0].bold=true;
  setCanvasRichText(content,'opening','book.title',title,doc);
  const copy=addPastBook(content,section,true);
  assert.equal(copy.month,'2026-10');assert.equal(copy.patreonUrl,'');
  assert.equal(addPastBook(content,section,true),copy);
  assert.equal(section.books.length,2);
  assert.deepEqual(validateContent(content,{draft:true}),[]);
  assert.match(validateContent(content)[0],/Patreon/);
  copy.patreonUrl='https://www.patreon.com/collection/456';
  Object.assign(content.book,{title:'The next book',coverImage:'/images/next.jpg'});
  content.readingDate='2026-11-01';pruneRichText(content);
  const key=section.id+':'+bookTitleField(copy);
  assert.deepEqual(content.richText[key],doc);
  assert.equal(copy.title,title);assert.equal(copy.coverImage,'/images/october.jpg');
  assert.deepEqual(validateContent(content),[]);
  assert.ok(selectedImagePaths(content).includes('/images/october.jpg'));
  const next=fromPlainText('Edited title');next.blocks[0].runs[0].italic=true;
  assert.equal(setCanvasRichText(content,section.id,bookTitleField(copy),'Edited title',next),true);
  section.books.reverse();
  assert.equal(pastBooks(section)[0].title,'Edited title');
  assert.deepEqual(validateContent(JSON.parse(JSON.stringify(content))),[]);
  section.books.pop();pruneRichText(content);
  assert.ok(!content.richText?.[key]);
});

test('the archive and menu disappear together when every book is hidden',()=>{
  const {content,section,book}=fixture();
  const hasLink=()=>pageNavigation(content).some(item=>item.id==='past-reads');
  const hasSection=()=>groupedSections(content).flat().includes('past-reads');
  const overview=()=>renderLlms(content,'https://www.ruslitiki.com/');
  assert.ok(hasLink() && hasSection());
  assert.equal(visibleArchive(content).id,section.id);
  assert.ok(overview().includes('https://www.ruslitiki.com/past-reads/'));
  assert.match(overview(),/Previous book.*collection\/123.*September 2026/);
  assert.equal(insertSection(content,'archive'),null);
  book.visible=false;
  assert.equal(visibleArchive(content),undefined);
  assert.ok(!overview().includes('/past-reads/'));
  assert.ok(!hasLink() && !hasSection() && !overview().includes(book.patreonUrl));
  assert.ok(!selectedImagePaths(content).includes(book.coverImage));
  book.visible=true;section.visible=false;
  assert.equal(visibleArchive(content),undefined);
  assert.ok(!hasLink() && !hasSection() && !overview().includes(book.patreonUrl));
  section.visible=true;section.books=[];
  assert.equal(visibleArchive(content),undefined);
  assert.ok(!hasLink() && !hasSection());
});

test('past reads keep unfinished entries in drafts and validate the published fields',()=>{
  const {content,section}=fixture();
  const blank=addPastBook(content,section);
  assert.deepEqual(validateContent(content,{draft:true}),[]);
  assert.equal(validateContent(content).length,4);
  blank.visible=false;assert.deepEqual(validateContent(content),[]);
  for(const bad of [{coverImage:'/images/../x.jpg'},{coverWidth:12001},{id:section.books[1].id},{month:'2026-13'},{title:'x'.repeat(121)},{patreonUrl:'javascript:bad()'}]){
    const invalid=structuredClone(content);
    Object.assign(invalid.sections.at(-1).books[0],bad);
    assert.ok(validateContent(invalid,{draft:true}).length);
  }
  assert.equal(monthLabel('2027-01'),'January 2027');
  assert.equal(monthLabel('2027-00'),'');
});

test('links are specific to a Patreon collection, post or product',()=>{
  for(const url of ['https://www.patreon.com/collection/2519162','https://patreon.com/collection/2345124?view=more','https://www.patreon.com/books_olgaruchina/shop/onegin-123'])assert.equal(purchaseLink(url),url);
  for(const url of ['',null,'https://patreon.com','https://www.patreon.com/c/books_olgaruchina/membership','http://www.patreon.com/collection/123','https://www.patreon.com.example.net/collection/2345124','https://reader@patreon.com/collection/123','https://patreon.com/collection/abc','javascript:alert(1)'])assert.equal(purchaseLink(url),null);
});
