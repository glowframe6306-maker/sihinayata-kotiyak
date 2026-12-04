(function () {
  const logoutButton = document.getElementById('logout');
  const logoutStatus = document.getElementById('logout-status');
  const sectionNav = document.getElementById('section-nav');
  const sectionLinks = Array.from(document.querySelectorAll('[data-section-link]'));
  const dashboardPages = Array.from(document.querySelectorAll('[data-dashboard-page]'));
  const menuToggle = document.getElementById('sidebar-toggle');
  const menuLabel = document.getElementById('sidebar-toggle-label');
  const mobileViewport = window.matchMedia('(max-width: 760px)');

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
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
      setMobileMenuExpanded(!expanded);
    });
  }

  window.addEventListener('hashchange', updateCurrentSection);
  window.addEventListener('resize', syncMobileNavigation);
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
