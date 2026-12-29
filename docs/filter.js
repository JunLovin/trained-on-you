const groups = [...document.querySelectorAll('.group')];
const rows = [...document.querySelectorAll('.service')];
const form = document.querySelector('.find');
const search = document.querySelector('#search');
const empty = document.querySelector('#empty');

function show() {
  const wanted = search.value.trim().toLowerCase();
  for (const row of rows) row.hidden = !row.dataset.name.includes(wanted);
  for (const group of groups) group.hidden = !group.querySelector('.service:not([hidden])');
  empty.hidden = groups.some((group) => !group.hidden);
}

function reveal() {
  const row = document.getElementById(location.hash.slice(1));
  if (!row?.matches('.service')) return;
  search.value = '';
  show();
  row.open = true;
  row.scrollIntoView();
}

search.addEventListener('input', show);
form.addEventListener('submit', (event) => event.preventDefault());
addEventListener('hashchange', reveal);
form.hidden = false;
reveal();
