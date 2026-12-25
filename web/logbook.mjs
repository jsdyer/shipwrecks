import {features, nameGroups, resolveLog, book, logURL} from './logbook-model.mjs';

const $ = id => document.getElementById('log-' + id);
const date = new Intl.DateTimeFormat('en-CA', {month:'short', year:'numeric', day:'numeric', timeZone:'UTC'});
const displayDate = value => /^\d{4}-\d\d-\d\d$/.test(value)
  ? date.format(new Date(value+'T00:00:00Z')) : value || 'Undated';
function button(label, handler) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.onclick = handler;
  return el;
}
function span(text) {
  const el = document.createElement('span');
  el.textContent = text;
  return el;
}

export function mountLog(rows, meta, openRecord) {
  const panel = document.getElementById('logbook');
  const groups = nameGroups(rows);
  if (!groups.size) return;
  let active, pos;
  const shortcuts = [];
  for (const preset of features) {
    if (!groups.has(preset.key)) continue;
    const control = button(preset.label, () => choose(book(groups,preset.key),0));
    control.id = 'log-' + (preset.key === 'a. w. perry' ? 'perry' : preset.key);
    control.dataset.name = preset.key;
    shortcuts.push(control);
    $('examples').append(control);
  }
  $('count').textContent = 'Explore all '+groups.size.toLocaleString('en-CA')+' repeated names';
  for (const [name, records] of groups) {
    $('select').add(new Option(records[0].name + ' · ' + records.length + ' records', name));
  }
  $('source').href = meta.source;
  $('map').href = meta.mapItem;
  $('edition').textContent = 'Nova Scotia data updated '+displayDate(meta.sourceUpdated?.slice(0,10))+
    '. Checked '+displayDate(meta.checked?.slice(0,10))+' UTC.';

  function show(index, write=true) {
    const {key, stages, preset} = active;
    if (!stages[index]) return;
    pos = index;
    const step = stages[index];
    $('art').dataset.scene = step.scene;
    $('when').textContent = [displayDate(step.date),step.label].join(' · ');
    $('heading').textContent = step.title;
    $('text').textContent = step.text;
    $('note').textContent = step.note || '';
    $('note').hidden = !step.note;
    $('record').hidden = !step.row;
    $('record').onclick = step.row ? () => openRecord(step.row) : null;
    $('museum').hidden = preset?.key !== 'erg';
    $('counter').textContent = (pos+1)+' of '+stages.length;
    $('prev').disabled = $('first').disabled = pos === 0;
    $('next').textContent = pos === stages.length-1 ? 'Replay' : 'Next →';
    const list = $('list');
    Array.from(list.children).forEach((elem,i) => elem.setAttribute('aria-pressed', String(i===pos)));
    const chosen = list.children[pos];
    if (list.scrollHeight > list.clientHeight) {
      const diff = chosen.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (diff < 0 || diff + chosen.offsetHeight > list.clientHeight)
        list.scrollTop += diff - (list.clientHeight - chosen.offsetHeight)/2;
    }
    if (list.scrollWidth > list.clientWidth) {
      const diff = chosen.getBoundingClientRect().left - list.getBoundingClientRect().left;
      if (diff < 0 || diff + chosen.offsetWidth > list.clientWidth)
        list.scrollLeft += diff - (list.clientWidth - chosen.offsetWidth)/2;
    }
    $('link').href = logURL(key,pos);
    if (write) {
      $('info').hidden = true;
      history.replaceState(null,'',$('link').getAttribute('href'));
    }
  }

  function choose(entry, index, write = true) {
    active = entry;
    const {key, preset, stages, records} = entry;
    const tug = preset?.key === 'erg';
    $('title').textContent = entry.title;
    $('finding').textContent = entry.intro;
    $('name').textContent = entry.name + ' · ' + records.length + ' records';
    $('select').value = key;
    for (const b of shortcuts) b.setAttribute('aria-pressed', String(b.dataset.name === key));
    $('list').replaceChildren(...stages.map((step,i) => {
      const b = button('',() => show(i));
      b.append(span(String(i+1)),span(displayDate(step.date)),span(step.label));
      b.setAttribute('aria-label', [i+1,displayDate(step.date),step.label,step.title].join(' · '));
      return b;
    }));
    $('summary').textContent = 'Compare the '+records.length+' records and check sources';
    $('evidence').replaceChildren(...records.map(row => {
      const b = button('',() => openRecord(row));
      const d = row.details;
      b.append(span(displayDate(row.date)+' · '+(row.event || 'No event label')),
        span([row.place,d['Vessel Type'],d.Hull].filter(Boolean).join(' · ')),
        span('Official no. '+(d['Official Number'] || 'unavailable')),
        span(row.mapId ? 'Map row '+row.mapId+' · Open' : 'Open report'));
      return b;
    }));
    $('erg-notes').hidden = !tug;
    if (tug) {
      const ids = records.slice(0,2).map(r => r.details['Official Number']);
      $('caution').textContent = ids.every(id => /^\d+$/.test(id)) && ids[0] !== ids[1]
        ? 'The first two official numbers differ by '+Math.abs(Number(ids[0])-Number(ids[1]))+
          '. We follow the museum history and keep both values as published.' : '';
    }
    show(index,write);
  }

  $('select').onchange = () => choose(book(groups,$('select').value),0);
  $('first').onclick = () => show(0);
  $('prev').onclick = () => show(pos-1);
  $('next').onclick = () => show((pos+1) % active.stages.length);
  const read = (event) => {
    const params = new URLSearchParams(location.search);
    if (location.hash !== '#logbook' && (location.hash || !params.has('log'))) return;
    const state = resolveLog(groups,params);
    panel.hidden = false;
    $('info').hidden = !state.missing;
    choose(state.selected,state.index,false);
    if (event) $('title').focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  };
  const start = book(groups,'erg');
  $('open').textContent = (start?.preset?.title || 'Explore repeated vessel names') + ' ↓';
  $('open').hidden = false;
  $('open').onclick = e => {
    e.preventDefault();
    if (location.hash !== '#logbook') history.pushState(null,'',active ? logURL(active.key,pos) : '#logbook');
    read(e);
  };
  window.addEventListener('hashchange',read);
  read();
}
