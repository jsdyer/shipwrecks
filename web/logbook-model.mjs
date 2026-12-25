// Keep a report distinct from a vessel. The same spelling alone is not an identity key.
export function nameGroups(rows) {
  const buckets = new Map();
  for (const row of rows) {
    if (row.region !== 'NS') continue;
    const name = row.name.trim().toLowerCase();
    if (!name || name === 'unknown') continue;
    if (!buckets.has(name)) buckets.set(name, []);
    buckets.get(name).push(row);
  }
  const groups = [...buckets].filter(([, list]) => list.length > 1);
  for (const [, list] of groups) {
    list.sort((a,b) => (a.date || 'z').localeCompare(b.date || 'z') || a.id.localeCompare(b.id));
  }
  return new Map(groups.sort(([a],[b]) => a.localeCompare(b, 'en-CA')));
}

export function dayGap(a, b) {
  const timestamps = [a,b].map(d => {
    if (!/^\d{4}-\d\d-\d\d$/.test(d)) return NaN;
    const t = Date.parse(d + 'T00:00:00Z');
    return Number.isFinite(t) && new Date(t).toISOString().startsWith(d) ? t : NaN;
  });
  const days = (timestamps[1] - timestamps[0]) / 86400000;
  return days >= 0 ? days : null;
}

// Keep editorial explanations attached to the reviewed rows, never their list positions alone.
export const features = [
  {
    key:'erg', label:'Erg',
    ids:['7a158e6f161bbec9','02fb3a8593f7189f','9c1adc736342fb4b'],
    title:'How could one tug sink three times?',
    intro: ([, july, august]) => 'The Halifax tug had two names. Its last two sinkings came just ' +
      dayGap(july.date, august.date) + ' days apart.',
    stages: ([first, second, third]) => [
      {row:first, date:first.date, label:'Sank', scene:'down', title:'The tug was still called Sambro',
        text:'The Halifax Explosion sank the steam tug. Nova Scotia lists this first sinking under the name it would carry years later.'},
      {date:'1927', label:'Raised', scene:'up', title:'A new engine and a new name',
        text:'Shipyard workers raised the tug, fitted a diesel engine and put it back to work as Erg. It carried people and equipment to ships under repair.'},
      {row:second, date:second.date, label:'Collision', scene:'down', title:'A collision in Bedford Basin',
        text:'A Norwegian freighter struck Erg while the tug was carrying shipyard workers. The tug sank. Nineteen of the 24 people aboard died.'},
      {date:'July 1943', label:'Raised', scene:'lift', title:'A second recovery',
        text:'A floating crane raised Erg about two weeks after the collision. This time the hull was too badly damaged to repair.'},
      {row:third, date:third.date, label:'Scuttled', scene:'down', title:'The third sinking was deliberate',
        text:'Workers sank the damaged tug in Bedford Basin. The steam whistle had been saved. In 2003, a relative of one of the men who died sounded it at the Maritime Museum of the Atlantic.'}
    ]
  },
  {
    key:'parisian', label:'Parisian', ids:['0f6856075bd51345','9ded624066c34ee2'],
    check: ([a,b]) => a.details.Hull === 'Wood' && b.details.Hull === 'Steel' &&
      a.details['Vessel Type'] === 'Schooner' && b.details['Vessel Type'] === 'Steamer',
    title:'Were both ships the same Parisian?',
    intro: () => 'Look at what the hulls were made of. This time two vessels shared a name.',
    stages: ([a,b]) => [
      {row:a, date:a.date, label:'Stranded', scene:'sail', title:'A wooden schooner',
        text:'This Parisian stranded near White Head Light. The register lists a sailing vessel with a wooden hull.'},
      {row:b, date:b.date, label:'Collision', scene:'liner', title:'A steel steamer',
        text:'The Parisian in the Halifax Harbour collision was a steamer with a steel hull. Both the date and the vessel have changed.'}
    ]
  },
  {
    key:'a. w. perry', label:'A. W. Perry',
    ids:['92c5a4d41bb10070','f121ebea15541a86','7aae20e02004a21c','dd6a73b913ac25d3','a852333159513643',
      '8ae068132e0af46f','7bcbccebf59eafd2','d98a79481bfb1d5d','013d669687ff3a1a'],
    check: list => list.filter(r => r.details['Type of event']?.toLowerCase() === 'total loss').length === 1 &&
      list.at(-1).details['Type of event'] === 'Total Loss',
    title:'Nine reports for one steamship?',
    intro: () => 'The archive records an engine failure and even a bump against a wharf. Only the last report lists a total loss.'
  }
];

export function book(groups, name, presets=features) {
  const records = groups.get(name);
  if (!records) return null;
  const preset = presets.find(f => f.key === name && f.ids.length === records.length &&
    records.every((r,i) => r.id === f.ids[i]) && (!f.check || f.check(records)));
  const stages = preset?.stages?.(records) || records.map(row => ({
    row, date:row.date, label:row.event || 'No event label', scene:preset?.key === 'a. w. perry' ? 'liner' : 'harbour',
    title:row.place || 'Location unavailable',
    text:[row.details['Vessel Type'], row.details.Hull && row.details.Hull+' hull',
      row.details['Type of event']].filter(Boolean).join(' · ') || 'The register gives few details for this entry.',
    note:row.details.Remarks?.length <= 100 ? row.details.Remarks : ''
  }));
  return {records, stages, preset, key:name, name:records[0].name,
    title:preset?.title || records[0].name + ' appears ' + records.length + ' times',
    intro:preset?.intro(records) || 'Compare the dates, vessel types and hulls. A shared name alone cannot tell us how many ships there were.'};
}

export function resolveLog(groups, params) {
  const requested = params.get('log');
  const pos = params.get('entry');
  const selected = book(groups,requested) || book(groups,'erg') || book(groups,groups.keys().next().value);
  if (!selected) return null;
  const valid = groups.has(requested) && /^[1-9]\d*$/.test(pos) && +pos <= selected.stages.length;
  return {selected, index:valid ? +pos-1 : 0, missing:(requested !== null && requested !== selected.key) || (pos !== null && !valid)};
}

export function logURL(key, index) {
  return '?' + new URLSearchParams({log:key, entry:index+1}) + '#logbook';
}
