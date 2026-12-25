import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {book, dayGap, features, logURL, nameGroups, resolveLog} from '../web/logbook-model.mjs';

function row(id, name, date, region='NS') {
  return {id,name,date,region,event:'Stranded',place:'Example',details:{}};
}
const erg = features[0].ids.map((id,i) => row(id,'Erg',['1917-12-06','1943-07-06','1943-08-24'][i]));

test('Only repeated Nova Scotia names, case folded, stable order, undated last',()=>{
  const rows = [row('b','Bell', ''), row('a','BELL','1905-01-01'), row('c','Bell','1905-01-01'),
    row('d','Unknown','1890'),row('e','Unknown','1891'),row('f','Bell','1892','ON'),
    row('g','Bell.','1893'), row('h','Béll','1894')];
  const groups = nameGroups(rows);
  assert.deepEqual([...groups.keys()],['bell']);
  assert.deepEqual(groups.get('bell').map(r=>r.id),['a','c','b']);
  assert.equal(book(groups,'bell').stages.length,3);
  assert.equal(rows[0].id,'b');
});
test('Intervals require valid complete civil dates in order',()=>{
  assert.equal(dayGap(erg[1].date,erg[2].date),49);
  assert.equal(dayGap('2000-02-28','2000-03-01'),2);
  assert.equal(dayGap('2001-02-29','2001-03-01'),null);
  assert.equal(dayGap('1943','1943-08-24'),null);
  assert.equal(dayGap('1943-08-24','1943-07-06'),null);
});
test('The tug account distinguishes source reports from the recoveries',()=>{
  const groups = nameGroups([...erg].reverse());
  const selected = book(groups,'erg');
  assert.equal(selected.stages.length,5);
  assert.deepEqual(selected.stages.flatMap(step=>step.row ? [step.row] : []),erg);
  assert.match(selected.intro,/49 days/);
  for (const altered of [erg.slice(0,2),[...erg,row('new','Erg','1950-01-01')],erg.map(r=>({...r,id:'changed'}))]) {
    const result = book(nameGroups(altered),'erg');
    assert.equal(result.preset,undefined);
    assert.equal(result.stages.length,altered.length);
  }
});
test('Names with punctuation round-trip, unavailable or invalid links get a labelled fallback',()=>{
  const group = nameGroups([...erg,row('a','A & B','1768'),row('b','A & B','1784')]);
  const url = new URL(logURL('a & b',1),'https://coolcode.ca/shipwrecks/');
  const selected = resolveLog(group,url.searchParams);
  assert.equal(selected.selected.key,'a & b');
  assert.equal(selected.index,1);
  assert.equal(selected.missing,false);
  for(const query of ['log=gone&entry=2','log=erg&entry=9','log=erg&entry=1.2','log=__proto__','entry=-1']) {
    const state = resolveLog(group,new URLSearchParams(query));
    assert.ok(state.missing);
    assert.equal(state.index,0);
  }
  assert.equal(resolveLog(new Map(),new URLSearchParams()),null);
});

test('A reviewed sample keeps the two Parisians distinct and all nine A. W. Perry entries',()=>{
  const sample = JSON.parse(readFileSync(new URL('./fixtures/logbook.json',import.meta.url)));
  const groups = nameGroups(sample.rows);
  for (const preset of features) assert.equal(book(groups,preset.key).preset,preset);
  const parisian = book(groups,'parisian');
  assert.deepEqual(parisian.records.map(r=>r.details.Hull),['Wood','Steel']);
  assert.equal(book(groups,'a. w. perry').stages.length,9);
  assert.deepEqual(book(groups,'erg').records.map(r=>r.details['Official Number']),['134463','134462',undefined]);
  delete parisian.records[0].details.Hull;
  assert.equal(book(groups,'parisian').preset,undefined);
});
