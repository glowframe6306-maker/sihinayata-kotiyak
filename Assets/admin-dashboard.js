(function () {
  const button = document.getElementById('logout');
  const status = document.getElementById('logout-status');
  const sectionLinks = Array.from(document.querySelectorAll('[data-section-link]'));
  const overviewExport = document.getElementById('overview-export');
  const overviewFeedback = document.getElementById('overview-feedback');

  if (overviewExport && overviewFeedback) {
    overviewExport.addEventListener('click', function () {
      const rows = [
        ['Section', 'Metric', 'Status', 'Details'],
        ['Report', 'Generated at', new Date().toISOString(), 'Availability snapshot; no business data is included'],
        ['Key Statistics', 'Total Users', 'Unavailable', 'No server-side user directory'],
        ['Key Statistics', 'Active Users', 'Unavailable', 'No verified activity source'],
        ['Key Statistics', 'Total Quizzes', 'Unavailable', 'No server-side quiz catalogue'],
        ['Key Statistics', 'Total Participants', 'Unavailable', 'No participation records'],
        ['Registration Analytics', 'Daily Registrations', 'Unavailable', 'No verified registration records'],
        ['Registration Analytics', 'Weekly Registrations', 'Unavailable', 'No verified registration records'],
        ['Registration Analytics', 'Monthly Registrations', 'Unavailable', 'No verified registration records'],
        ['Quiz Analytics', 'Upcoming Quizzes', 'Unavailable', 'No server-side quiz schedule'],
        ['Quiz Analytics', 'Ongoing Quizzes', 'Unavailable', 'No verified quiz status records'],
        ['Quiz Analytics', 'Completed Quizzes', 'Unavailable', 'No server-side quiz results'],
        ['User Analytics', 'Users by Grade', 'Unavailable', 'No verified grade data'],
        ['User Analytics', 'Users by School', 'Unavailable', 'No verified school data'],
        ['Leaderboard Insights', 'Top 10 Participants', 'Unavailable', 'No verified quiz scores'],
        ['Leaderboard Insights', 'Champions', 'Unavailable', 'No verified quiz outcomes'],
        ['Recent Activities', 'Latest Registrations', 'Unavailable', 'No shared registration feed'],
        ['Recent Activities', 'Recent Quiz Activities', 'Unavailable', 'No server-side quiz activity'],
        ['Notifications & Alerts', 'Important Notifications', 'Unavailable', 'No server-side notification feed'],
        ['Notifications & Alerts', 'Pending Items', 'Unavailable', 'No application or review queue'],
        ['System Health', 'Website', 'Not verified', 'No independent health monitor'],
        ['System Health', 'API', 'Not verified', 'No health endpoint or monitoring source'],
        ['System Health', 'Database', 'Not connected', 'No application database for business data']
      ];

      function escapeCell(value) {
        let text = String(value);
        if (/^[=+\-@]/.test(text)) text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
      }

      try {
        const csv = rows.map(function (row) {
          return row.map(escapeCell).join(',');
        }).join('\r\n');
        const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], {
          type: 'text/csv;charset=utf-8'
        }));
        const download = document.createElement('a');
        download.href = url;
        download.download = 'sihinayata-overview-status.csv';
        document.body.appendChild(download);
        download.click();
        download.remove();
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        overviewFeedback.textContent = 'Overview availability report downloaded.';
      } catch (error) {
        overviewFeedback.textContent = 'The report could not be created in this browser.';
      }
    });
  }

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
