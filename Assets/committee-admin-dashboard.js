(function () {
  const grid = document.getElementById('grid');
  const form = document.getElementById('form');
  const status = document.getElementById('status');
  const preview = document.getElementById('preview');
  let members = [];
  let removePhoto = false;

  async function request(url, options) {
    const response = await fetch(url, Object.assign({
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' }
    }, options || {}));
    let result;
    try { result = await response.json(); } catch (error) { throw new Error('Committee Admin is temporarily unavailable.'); }
    if (!response.ok) throw new Error(result.error || 'The change could not be completed.');
    return result;
  }
  function message(text, error) { status.textContent = text; status.style.color = error ? '#ffb4b4' : '#fff3c4'; }
  function reset() {
    form.hidden = true; form.reset(); document.getElementById('id').value = '';
    preview.hidden = true; preview.removeAttribute('src'); removePhoto = false;
  }
  function open(member) {
    form.hidden = false;
    document.getElementById('id').value = member ? member.id : '';
    document.getElementById('name').value = member ? member.full_name : '';
    document.getElementById('position').value = member ? member.position : '';
    document.getElementById('description').value = member ? member.description || '' : '';
    document.getElementById('order').value = member ? member.display_order : members.length;
    document.getElementById('active').value = member ? String(member.is_active) : 'true';
    removePhoto = false;
    if (member && member.photo_url) { preview.src = member.photo_url; preview.hidden = false; }
    else { preview.hidden = true; preview.removeAttribute('src'); }
  }
  async function reorder(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= members.length) return;
    const moved = members.slice();
    const item = moved.splice(index, 1)[0];
    moved.splice(target, 0, item);
    try {
      await request('/api/committee-admin/members', { method: 'PATCH', body: JSON.stringify({ action: 'reorder', ids: moved.map(function (m) { return m.id; }) }) });
      await load();
      message('Member order saved.', false);
    } catch (error) { message(error.message, true); }
  }
  async function removeMember(member) {
    if (!window.confirm('Delete ' + member.full_name + '?')) return;
    try { await request('/api/committee-admin/members', { method: 'DELETE', body: JSON.stringify({ id: member.id }) }); await load(); message('Member deleted.', false); }
    catch (error) { message(error.message, true); }
  }
  function render() {
    grid.replaceChildren();
    members.forEach(function (member, index) {
      const card = document.createElement('article'); card.className = 'card';
      if (member.photo_url) { const image = document.createElement('img'); image.src = member.photo_url; image.alt = member.full_name; card.appendChild(image); }
      const title = document.createElement('h3'); title.textContent = member.full_name;
      const role = document.createElement('p'); role.textContent = member.position;
      const description = document.createElement('p'); description.textContent = member.description || 'No description';
      const meta = document.createElement('p'); meta.textContent = (member.is_active ? 'Active' : 'Inactive') + ' · Order ' + member.display_order;
      const actions = document.createElement('div'); actions.className = 'actions';
      const edit = document.createElement('button'); edit.textContent = 'Edit'; edit.addEventListener('click', function () { open(member); });
      const up = document.createElement('button'); up.textContent = 'Move up'; up.disabled = index === 0; up.addEventListener('click', function () { reorder(index, -1); });
      const down = document.createElement('button'); down.textContent = 'Move down'; down.disabled = index === members.length - 1; down.addEventListener('click', function () { reorder(index, 1); });
      const remove = document.createElement('button'); remove.textContent = 'Delete'; remove.className = 'danger'; remove.addEventListener('click', function () { removeMember(member); });
      actions.append(edit, up, down, remove); card.append(title, role, description, meta, actions); grid.appendChild(card);
    });
  }
  async function load() {
    message('Loading members…', false);
    try { const result = await request('/api/committee-admin/members', { method: 'GET' }); members = result.members || []; render(); message(members.length + ' committee member' + (members.length === 1 ? '' : 's'), false); }
    catch (error) { message(error.message, true); }
  }
  document.getElementById('add').addEventListener('click', function () { open(null); });
  document.getElementById('cancel').addEventListener('click', reset);
  document.getElementById('removePhoto').addEventListener('click', function () { removePhoto = true; preview.hidden = true; preview.removeAttribute('src'); });
  document.getElementById('photo').addEventListener('change', function () {
    const file = this.files && this.files[0]; if (!file) return;
    removePhoto = false;
    const reader = new FileReader();
    reader.onload = function () { preview.src = String(reader.result); preview.hidden = false; };
    reader.readAsDataURL(file);
  });
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const id = document.getElementById('id').value;
    const body = {
      fullName: document.getElementById('name').value,
      position: document.getElementById('position').value,
      description: document.getElementById('description').value,
      displayOrder: Number(document.getElementById('order').value),
      active: document.getElementById('active').value === 'true'
    };
    if (removePhoto) body.removePhoto = true;
    if (!preview.hidden && preview.src && preview.src.indexOf('data:image/') === 0) body.photo = { dataUrl: preview.src };
    if (id) body.id = id;
    try {
      await request('/api/committee-admin/members', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      reset(); await load(); message(id ? 'Member updated.' : 'Member added.', false);
    } catch (error) { message(error.message, true); }
  });
  document.getElementById('logout').addEventListener('click', async function () {
    try { await request('/api/committee-admin/logout', { method: 'POST', body: '{}' }); } catch (error) {}
    window.location.assign('/committee-admin/login');
  });
  load();
}());
