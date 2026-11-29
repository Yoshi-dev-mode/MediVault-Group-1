'use strict';
const byId = id => document.getElementById(id);
const notice = byId('status');
const form = byId('form');
const select = byId('patient-select');
const storageKey = 'medivault-fictional-v1';
const fields = ['age', 'sys', 'dia', 'pulse', 'oxygen', 'sugar', 'bmi'];
const demo = [
  ['Elena Santos', 1, 118, 76, 72, 98, 94, 22.4],
  ['Marco Reyes', 2, 128, 82, 80, 97, 106, 26.1],
  ['Isabel Cruz', 3, 114, 72, 68, 99, 91, 21.7],
  ['Paolo Mendoza', 4, 122, 79, 76, 98, 102, 25.3],
  ['Nina Garcia', 5, 116, 74, 70, 99, 95, 23.2],
  ['Rafael Lim', 6, 132, 84, 82, 96, 111, 27.5]
].map(([name, offset, sys, dia, pulse, oxygen, sugar, bmi], index) => {
  const time = new Date();
  time.setDate(time.getDate() - offset + 1);
  return { id: 'p' + index, name, visits: [{ id: 'v' + index, date: time.toISOString(), sys, dia, pulse, oxygen, sugar, bmi }] };
});
let patients = demo;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved)) patients = saved;
} catch { /* The demo still works when browser storage is unavailable. */ }
let currentPatient;
let editing;
const dateFormat = new Intl.DateTimeFormat(undefined, {dateStyle:'medium'});
const formatDate = date => dateFormat.format(new Date(date));
const bp = visit => visit.sys != null || visit.dia != null ? (visit.sys ?? '—') + '/' + (visit.dia ?? '—') : '—';
const unit = (value, label) => value == null ? '—' : value + ' ' + label;
const newest = visits => [...visits].sort((a, b) => b.date.localeCompare(a.date));
function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value != null) element.textContent = value;
  if (className) element.className = className;
  return element;
}

const pressureCategories = ['critical', 'normal', 'other', 'missing'];
const pressureFilters = [...document.querySelectorAll('[data-bp-filter]')];
let pressureFilter = '';
function pressureCategory(visit) {
  const { age, sys, dia } = visit ?? {};
  if ((Number.isFinite(age) && age < 18) || !Number.isFinite(sys) || !Number.isFinite(dia)) return 'missing';
  if (sys > 180 || dia > 120) return 'critical';
  if (sys >= 90 && sys < 120 && dia >= 60 && dia < 80) return 'normal';
  return 'other';
}
const pressureSegments = pressureCategories.map(category => node('span', null, category));
byId('analytics-bar').replaceChildren(...pressureSegments);
for (const button of pressureFilters) {
  button.onclick = () => {
    const category = button.dataset.bpFilter;
    pressureFilter = pressureFilter === category ? '' : category;
    render();
  };
}
function renderPressureAnalytics(records) {
  const counts = Object.fromEntries(pressureCategories.map(category => [category, 0]));
  for (const { visit } of records) counts[pressureCategory(visit)]++;
  pressureCategories.forEach((category, index) => {
    byId('bp-' + category).textContent = counts[category];
    pressureSegments[index].setAttribute('style', 'flex-grow:' + counts[category]);
  });
  for (const button of pressureFilters) {
    button.setAttribute('aria-pressed', String(pressureFilter === button.dataset.bpFilter));
  }
}

function render() {
  const all = location.hash === '#patients';
  const view = all ? 'patients' : 'overview';
  for (const button of document.querySelectorAll('[data-view]')) {
    if (button.dataset.view === view) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  byId('crumb').textContent = all ? 'Patient records' : 'Overview';
  byId('title').textContent = all ? 'Patient records' : 'Patient overview';
  byId('table-title').textContent = all ? 'All patients' : 'Recent patients';
  byId('subtitle').textContent = all ? 'Search the directory and open a patient to review or update their checkups.' : 'Review recent checkups and find a patient’s vitals history.';
  byId('total').textContent = patients.length;
  const visits = patients.flatMap(patient => patient.visits);
  window.renderPressureTrend?.(visits, all);
  byId('visits').textContent = visits.length;
  byId('today').textContent = visits.filter(visit => new Date(visit.date).toDateString() === new Date().toDateString()).length;
  const records = patients.map(patient => ({ patient, visit: newest(patient.visits)[0] }));
  renderPressureAnalytics(records);
  const query = byId('search').value.trim().toLocaleLowerCase();
  const matches = records.filter(({ patient, visit }) =>
    patient.name.toLocaleLowerCase().includes(query) &&
    (!pressureFilter || pressureCategory(visit) === pressureFilter))
    .sort((a,b) => b.visit.date.localeCompare(a.visit.date));
  const results = all || query || pressureFilter ? matches : matches.slice(0, 6);
  if (pressureFilter) byId('table-title').textContent = 'Patients by blood pressure';
  const rows = byId('rows');
  rows.replaceChildren();
  for (const {patient, visit} of results) {
    const row = rows.insertRow();
    const button = node('button', null, 'identity');
    button.append(node('span', patient.name.split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase(), 'avatar'), node('span',patient.name));
    button.firstChild.setAttribute('aria-hidden','true');
    button.onclick = () => openHistory(patient);
    row.insertCell().append(button);
    for (const value of [formatDate(visit.date),bp(visit),unit(visit.pulse,'bpm'),unit(visit.oxygen,'%'),unit(visit.sugar,'mg/dL'),visit.bmi ?? '—']) row.insertCell().textContent = value;
  }
  if (!results.length) {
    const empty = rows.insertRow().insertCell();
    empty.colSpan = 7;
    empty.textContent = query || pressureFilter ? 'No patients match the current filters.' : 'No patients yet. Record a checkup to get started.';
  }
  byId('count').textContent = 'Showing ' + results.length + ' of ' + matches.length + (matches.length === 1 ? ' patient' : ' patients');
}
function openHistory(patient) {
  currentPatient = patient.id;
  byId('person').textContent = patient.name;
  const history = byId('history');
  history.replaceChildren();
  for (const visit of newest(patient.visits)) {
    const article = node('article',null,'visit');
    const heading = node('div',null,'visit-head');
    const edit = node('button','Edit');
    edit.setAttribute('aria-label','Edit checkup from ' + formatDate(visit.date));
    edit.onclick = () => openEditor(patient.id,visit);
    heading.append(node('strong',formatDate(visit.date)),edit);
    const readings = node('div',null,'reading');
    for (const [label,value] of [['BP',bp(visit)],['Pulse',unit(visit.pulse,'bpm')],['SpO₂',unit(visit.oxygen,'%')],['Glucose',unit(visit.sugar,'mg/dL')],['BMI',visit.bmi ?? '—'],['Age',visit.age ?? '—'],['Gender',visit.gender || '—']]) readings.append(node('span', label + ' ' + value));
    article.append(heading,readings);
    if (visit.notes) article.append(node('p',visit.notes));
    history.append(article);
  }
  if (!byId('detail').open) byId('detail').showModal();
}
function updateNameField() {
  const isNew = !select.value;
  byId('name-field').hidden = !isNew;
  form.elements.namedItem('name').required = isNew;
}
function openEditor(patientId = '', visit = null) {
  editing = visit;
  form.reset();
  byId('error').textContent = '';
  byId('editor-title').textContent = visit ? 'Edit checkup' : 'Record checkup';
  select.replaceChildren(new Option('New patient',''), ...patients.map(patient => new Option(patient.name,patient.id)));
  select.value = patientId;
  select.disabled = Boolean(visit);
  byId('patient-fields').hidden = Boolean(visit);
  updateNameField();
  if (visit) {
    for (const key of [...fields,'gender','notes']) form.elements.namedItem(key).value = visit[key] ?? '';
  }
  byId('editor').showModal();
}
function persist(message) {
  try {
    localStorage.setItem(storageKey,JSON.stringify(patients));
    notice.textContent = message;
  } catch {
    notice.textContent = message + ' Browser storage is unavailable. Changes last until you close or reload this page.';
  }
  render();
}
form.addEventListener('submit',event => {
  event.preventDefault();
  const data = new FormData(form);
  const name = String(data.get('name') ?? '').trim();
  const patientId = select.value;
  if (!patientId && !name) {
    byId('error').textContent = 'Enter the patient’s name.';
    form.elements.namedItem('name').focus();
    return;
  }
  const visit = {id: editing?.id ?? crypto.randomUUID(),date: editing?.date ?? new Date().toISOString()};
  for (const key of fields) visit[key] = data.get(key) === '' ? null : Number(data.get(key));
  visit.gender = data.get('gender');
  visit.notes = String(data.get('notes') ?? '').trim();
  if (fields.filter(key => key !== 'age').every(key => visit[key] === null) && !visit.notes) {
    byId('error').textContent = 'Enter at least one vital measurement or a visit note.';
    return;
  }
  let patient = patients.find(item => item.id === patientId);
  if (!patient) {
    patient = {id:crypto.randomUUID(), name, visits:[]};
    patients.push(patient);
  }
  const index = patient.visits.findIndex(item => item.id === visit.id);
  if (index < 0) patient.visits.push(visit);
  else patient.visits[index] = visit;
  byId('editor').close();
  byId('search').value = '';
  persist('Checkup saved for ' + patient.name + '.');
  if (byId('detail').open) openHistory(patient);
});
select.onchange = updateNameField;
byId('new').onclick = () => openEditor();
byId('followup').onclick = () => openEditor(currentPatient);
byId('delete').onclick = () => byId('confirm').showModal();
byId('confirm-delete').onclick = () => {
  patients = patients.filter(patient => patient.id !== currentPatient);
  byId('confirm').close();
  byId('detail').close();
  persist('Patient deleted.');
};
byId('search').oninput = render;
document.querySelectorAll('[data-close]').forEach(button => {
  button.onclick = () => byId(button.dataset.close).close();
});
document.querySelectorAll('[data-view]').forEach(button => {
  button.onclick = () => { location.hash = button.dataset.view; };
});
window.addEventListener('hashchange',render);
render();


