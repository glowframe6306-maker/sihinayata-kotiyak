(function () {
  const logoutButton = document.getElementById('logout');
  const logoutStatus = document.getElementById('logout-status');
  const sectionNav = document.getElementById('section-nav');
  const sectionLinks = Array.from(document.querySelectorAll('[data-section-link]'));
  const dashboardPages = Array.from(document.querySelectorAll('[data-dashboard-page]'));
  const menuToggle = document.getElementById('sidebar-toggle');
  const menuLabel = document.getElementById('sidebar-toggle-label');
  const mobileViewport = window.matchMedia('(max-width: 760px)');
  const registrationPage = document.getElementById('registration');
  const registrationState = { page: 1, pageSize: 20, query: '', from: '', to: '', ticketNumber: '' };
  const registrationFilters = document.getElementById('registration-filters');
  const registrationSearch = document.getElementById('registration-search');
  const registrationFrom = document.getElementById('registration-from');
  const registrationTo = document.getElementById('registration-to');
  const registrationGrid = document.getElementById('registration-ticket-grid');
  const registrationStatus = document.getElementById('registration-list-status');
  const registrationPagination = document.getElementById('registration-pagination');
  const registrationDetailView = document.getElementById('registration-detail-view');
  const registrationDetailContent = document.getElementById('registration-detail-content');
  const registrationDetailStatus = document.getElementById('registration-detail-status');
  let registrationTotal = 0;

  function registrationDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value || '') : date.toLocaleString();
  }

  function registrationMessage(element, message, isError) {
    element.textContent = message;
    element.classList.toggle('error', Boolean(isError));
  }

  async function registrationRequest(url) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error('Registration records are temporarily unavailable.');
    }
    if (!response.ok) throw new Error(result && result.error
      ? result.error
      : 'Registration records are temporarily unavailable.');
    return result;
  }

  function ticketButton(record) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'registration-ticket';
    button.setAttribute('aria-label', 'Open ticket ' + record.ticket_number + ' for ' + record.full_name);

    const number = document.createElement('span');
    number.className = 'registration-ticket-number';
    number.textContent = record.ticket_number;
    const name = document.createElement('span');
    name.className = 'registration-ticket-name';
    name.textContent = record.full_name;
    const date = document.createElement('span');
    date.className = 'registration-ticket-meta';
    date.textContent = 'Registered ' + registrationDate(record.submitted_at);
    const open = document.createElement('span');
    open.className = 'registration-ticket-open';
    open.textContent = 'Open ticket';
    button.append(number, name, date, open);
    button.addEventListener('click', function () {
      registrationState.query = registrationSearch.value.trim();
      registrationState.from = registrationFrom.value;
      registrationState.to = registrationTo.value;
      openRegistration(record.id);
    });
    return button;
  }

  function renderPagination(page, pageSize) {
    const pageCount = Math.max(1, Math.ceil(registrationTotal / pageSize));
    registrationPagination.hidden = registrationTotal <= pageSize;
    document.getElementById('registration-previous').disabled = page <= 1;
    document.getElementById('registration-next').disabled = page >= pageCount;
    document.getElementById('registration-page-count').textContent =
      'Page ' + page + ' of ' + pageCount + ' · ' + registrationTotal + ' registrations';
  }

  async function loadRegistrations() {
    if (!registrationPage) return;
    registrationGrid.replaceChildren();
    registrationMessage(registrationStatus, 'Loading registrations…', false);
    registrationPagination.hidden = true;
    const query = new URLSearchParams({
      q: registrationState.query,
      from: registrationState.from,
      to: registrationState.to,
      page: String(registrationState.page),
      pageSize: String(registrationState.pageSize)
    });
    try {
      const result = await registrationRequest('/api/admin/registrations?' + query.toString());
      registrationTotal = result.total;
      result.records.forEach(function (record) {
        registrationGrid.appendChild(ticketButton(record));
      });
      if (!result.records.length) {
        registrationMessage(registrationStatus,
          registrationTotal ? 'No registrations match these filters.' :
            (registrationState.query || registrationState.from || registrationState.to
              ? 'No registrations match these filters.'
              : 'No server-side registrations have been submitted yet.'),
          false);
      } else {
        const first = (registrationState.page - 1) * registrationState.pageSize + 1;
        const last = first + result.records.length - 1;
        registrationMessage(registrationStatus,
          'Showing ' + first + '–' + last + ' of ' + registrationTotal + ' registrations.',
          false);
      }
      renderPagination(registrationState.page, registrationState.pageSize);
    } catch (error) {
      registrationTotal = 0;
      registrationMessage(registrationStatus, error.message, true);
    }
  }

  function appendRegistrationField(parent, label, value, wide) {
    const field = document.createElement('div');
    field.className = 'registration-field' + (wide ? ' wide' : '');
    const term = document.createElement('dt');
    term.textContent = label;
    const description = document.createElement('dd');
    description.textContent = value === '' || value === null || value === undefined
      ? 'Not provided'
      : String(value);
    field.append(term, description);
    parent.appendChild(field);
  }

  function attachmentUrl(registrationId, attachmentId, disposition) {
    const query = new URLSearchParams({
      registrationId: registrationId,
      attachmentId: attachmentId,
      disposition: disposition
    });
    return '/api/admin/registration-file?' + query.toString();
  }

  function renderAttachments(parent, registration) {
    const section = document.createElement('section');
    section.className = 'registration-attachments';
    const heading = document.createElement('h3');
    heading.textContent = 'Uploaded images';
    section.appendChild(heading);

    if (!registration.attachments.length) {
      const empty = document.createElement('p');
      empty.className = 'registration-attachment-error';
      empty.textContent = 'NO UPLOADED IMAGE';
      section.appendChild(empty);
      parent.appendChild(section);
      return;
    }

    registration.attachments.forEach(function (attachment) {
      const item = document.createElement('div');
      item.className = 'registration-attachment';
      const name = document.createElement('span');
      name.className = 'registration-attachment-name';
      name.textContent = attachment.filename;
      item.appendChild(name);
      if (!attachment.available) {
        const error = document.createElement('span');
        error.className = 'registration-attachment-error';
        error.textContent = 'Attachment unavailable. No view or download link is available.';
        item.appendChild(error);
      } else {
        const actions = document.createElement('div');
        actions.className = 'registration-attachment-actions';
        const show = document.createElement('a');
        show.className = 'registration-action secondary';
        show.textContent = 'SHOW IMAGE';
        show.href = attachmentUrl(registration.id, attachment.id, 'inline');
        show.target = '_blank';
        show.rel = 'noopener noreferrer';
        const download = document.createElement('a');
        download.className = 'registration-action';
        download.textContent = 'DOWNLOAD IMAGE';
        download.href = attachmentUrl(registration.id, attachment.id, 'download');
        actions.append(show, download);
        item.appendChild(actions);
      }
      section.appendChild(item);
    });
    parent.appendChild(section);
  }

  async function openRegistration(id) {
    document.getElementById('registration-list-view').hidden = true;
    registrationDetailView.hidden = false;
    registrationDetailContent.replaceChildren();
    registrationMessage(registrationDetailStatus, 'Loading ticket details…', false);
    try {
      const query = new URLSearchParams({ id: id });
      const result = await registrationRequest('/api/admin/registrations?' + query.toString());
      const record = result.registration;
      registrationState.ticketNumber = record.ticketNumber;
      const title = document.createElement('h2');
      title.className = 'registration-detail-title';
      title.textContent = record.ticketNumber;
      const date = document.createElement('p');
      date.className = 'registration-detail-date';
      date.textContent = 'Registration date: ' + registrationDate(record.registeredAt);
      const fields = document.createElement('dl');
      fields.className = 'registration-fields';
      appendRegistrationField(fields, 'Applicant name', record.name);
      appendRegistrationField(fields, 'Age', record.age);
      appendRegistrationField(fields, 'Phone number', record.phone);
      appendRegistrationField(fields, 'Category', record.category);
      appendRegistrationField(fields, 'Dream', record.dream, true);
      appendRegistrationField(fields, 'Terms and Privacy Policy consent',
        'Accepted on ' + registrationDate(record.termsAcceptedAt), true);
      const card = document.createElement('article');
      card.className = 'registration-detail-card';
      card.append(title, date, fields);
      renderAttachments(card, record);
      registrationDetailContent.appendChild(card);
      registrationMessage(registrationDetailStatus, '', false);
    } catch (error) {
      registrationState.ticketNumber = '';
      registrationMessage(registrationDetailStatus, error.message, true);
    }
  }

  async function copyTicketNumber() {
    const ticketNumber = registrationState.ticketNumber;
    if (!ticketNumber) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(ticketNumber);
      } else {
        const input = document.createElement('textarea');
        input.value = ticketNumber;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand('copy');
        input.remove();
        if (!copied) throw new Error('Copy is unavailable in this browser.');
      }
      registrationMessage(registrationDetailStatus, 'Ticket number copied.', false);
    } catch (error) {
      registrationMessage(registrationDetailStatus, 'Could not copy the ticket number.', true);
    }
  }

  function setMobileMenuExpanded(expanded) {
    if (!menuToggle || !sectionNav) return;
    menuToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    menuLabel.textContent = expanded ? 'Close menu' : 'Menu';
    sectionNav.hidden = mobileViewport.matches && !expanded;
  }

  function syncMobileNavigation() {
    if (!menuToggle || !sectionNav) return;
    if (mobileViewport.matches) {
      sectionNav.hidden = menuToggle.getAttribute('aria-expanded') !== 'true';
      return;
    }

    sectionNav.hidden = false;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuLabel.textContent = 'Menu';
  }

  function updateCurrentSection() {
    const target = window.location.hash || '#dashboard';
    const activeLink = sectionLinks.find(function (link) {
      return link.getAttribute('href') === target;
    }) || sectionLinks[0];
    const pageId = activeLink ? activeLink.getAttribute('href').slice(1) : 'dashboard';

    sectionLinks.forEach(function (link) {
      if (link === activeLink) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    dashboardPages.forEach(function (page) {
      page.hidden = page.id !== pageId;
    });

    if (mobileViewport.matches) setMobileMenuExpanded(false);
    if (pageId === 'registration') loadRegistrations();
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
      setMobileMenuExpanded(!expanded);
    });
  }

  window.addEventListener('hashchange', updateCurrentSection);
  window.addEventListener('resize', syncMobileNavigation);
  if (registrationFilters) {
    registrationFilters.addEventListener('submit', function (event) {
      event.preventDefault();
      registrationState.query = registrationSearch.value.trim();
      registrationState.from = registrationFrom.value;
      registrationState.to = registrationTo.value;
      registrationState.page = 1;
      loadRegistrations();
    });
  }
  document.getElementById('registration-clear').addEventListener('click', function () {
    registrationSearch.value = '';
    registrationFrom.value = '';
    registrationTo.value = '';
    registrationState.query = '';
    registrationState.from = '';
    registrationState.to = '';
    registrationState.page = 1;
    loadRegistrations();
  });
  document.getElementById('registration-previous').addEventListener('click', function () {
    if (registrationState.page > 1) {
      registrationState.page -= 1;
      loadRegistrations();
    }
  });
  document.getElementById('registration-next').addEventListener('click', function () {
    if (registrationState.page * registrationState.pageSize < registrationTotal) {
      registrationState.page += 1;
      loadRegistrations();
    }
  });
  document.getElementById('registration-return').addEventListener('click', function () {
    registrationDetailView.hidden = true;
    document.getElementById('registration-list-view').hidden = false;
    registrationState.ticketNumber = '';
    loadRegistrations();
  });
  document.getElementById('registration-copy').addEventListener('click', copyTicketNumber);
  document.getElementById('registration-print').addEventListener('click', function () { window.print(); });
  syncMobileNavigation();
  updateCurrentSection();

  logoutButton.addEventListener('click', async function () {
    logoutButton.disabled = true;
    logoutStatus.textContent = 'Signing out…';

    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: '{}'
      });

      if (!response.ok) {
        throw new Error('Sign-out failed.');
      }
      const result = await response.json();
      if (result.signedOut !== true) throw new Error('Sign-out failed.');

      window.location.replace('/adminportal');
    } catch (error) {
      logoutStatus.textContent = 'Sign-out is temporarily unavailable. Please try again.';
      logoutButton.disabled = false;
    }
  });
}());
