(function () {
  const button = document.getElementById('logout');
  const status = document.getElementById('logout-status');
  const sectionLinks = Array.from(document.querySelectorAll('[data-section-link]'));

  function updateCurrentSection() {
    const target = window.location.hash || '#overview';
    const activeLink = sectionLinks.find(function (link) {
      return link.getAttribute('href') === target;
    }) || sectionLinks[0];

    sectionLinks.forEach(function (link) {
      if (link === activeLink) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  window.addEventListener('hashchange', updateCurrentSection);
  updateCurrentSection();

  button.addEventListener('click', async function () {
    button.disabled = true;
    status.textContent = 'Signing out…';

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
      status.textContent = 'Sign-out is temporarily unavailable. Please try again.';
      button.disabled = false;
    }
  });
}());
