'use strict';

const crypto = require('node:crypto');
const auth = require('../../lib/admin-auth');

const dashboardHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#070b16">
  <title>Owner Dashboard | Sihinayata Kotiyak</title>
  <style>
    :root {
      color-scheme: dark;
      font-family: "Segoe UI", system-ui, sans-serif;
      color: #eef1f7;
      background: #070b16;
      --surface: #0e1422;
      --surface-raised: #121b2c;
      --line: #ffffff19;
      --muted: #a4aec0;
      --gold: #e7c56e;
      --gold-soft: #f3dfa1;
      --blue: #92b4ff;
    }

    * { box-sizing: border-box; }
    html { overflow-x: clip; scroll-behavior: smooth; }
    body {
      min-width: 0;
      min-height: 100vh;
      margin: 0;
      background:
        radial-gradient(ellipse at 74% 0, #182440 0, transparent 38rem),
        linear-gradient(145deg, #090e1b, #060910 75%);
    }

    a, button { font: inherit; }
    a:focus-visible, button:focus-visible {
      outline: 2px solid var(--gold);
      outline-offset: 3px;
    }
    .skip-link {
      position: fixed;
      z-index: 5;
      top: 10px;
      left: 10px;
      padding: 10px 14px;
      transform: translateY(-160%);
      border-radius: 8px;
      color: #111827;
      background: var(--gold-soft);
    }
    .skip-link:focus { transform: translateY(0); }
    .dashboard {
      display: grid;
      min-height: 100vh;
      grid-template-columns: 252px minmax(0, 1fr);
    }
    .sidebar {
      position: sticky;
      top: 0;
      display: flex;
      height: 100vh;
      min-height: 560px;
      flex-direction: column;
      padding: 26px 16px 18px;
      border-right: 1px solid var(--line);
      background: #080d18cc;
      backdrop-filter: blur(16px);
    }
    .brand {
      display: flex;
      min-width: 0;
      align-items: center;
      gap: 12px;
      padding: 0 8px 27px;
      color: inherit;
      text-decoration: none;
    }
    .brand img {
      width: 48px;
      height: 48px;
      flex: none;
      border-radius: 50%;
      object-fit: contain;
      box-shadow: 0 0 22px #d8b65324;
    }
    .brand-copy { min-width: 0; }
    .brand-name {
      display: block;
      color: var(--gold-soft);
      font-size: 11px;
      font-weight: 750;
      letter-spacing: .12em;
      line-height: 1.5;
    }
    .brand-subtitle {
      display: block;
      margin-top: 3px;
      color: var(--muted);
      font-size: 11px;
    }
    .nav-caption {
      margin: 0 10px 9px;
      color: #7d899e;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: .16em;
      text-transform: uppercase;
    }
    .section-nav { display: grid; gap: 5px; }
    .nav-link {
      display: flex;
      min-height: 44px;
      min-width: 0;
      align-items: center;
      gap: 11px;
      padding: 8px 10px;
      border: 1px solid transparent;
      border-radius: 9px;
      color: #b7c0d0;
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
      transition: background .16s ease, color .16s ease, border-color .16s ease;
    }
    .nav-link:hover, .nav-link[aria-current="location"] {
      border-color: #e7c56e26;
      color: #fff3c9;
      background: #e7c56e12;
    }
    .nav-icon {
      display: grid;
      width: 25px;
      height: 25px;
      flex: none;
      place-items: center;
      border: 1px solid #ffffff20;
      border-radius: 7px;
      color: #aebbd0;
      font-size: 9px;
      font-weight: 750;
      letter-spacing: .03em;
    }
    .nav-link[aria-current="location"] .nav-icon {
      border-color: #e7c56e55;
      color: var(--gold-soft);
      background: #e7c56e12;
    }
    .sidebar-bottom {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: auto;
      padding: 13px 10px 0;
      border-top: 1px solid var(--line);
    }
    .owner-dot {
      width: 9px;
      height: 9px;
      flex: none;
      border-radius: 50%;
      background: #78d6a0;
      box-shadow: 0 0 12px #78d6a055;
    }
    .sidebar-bottom strong, .sidebar-bottom span {
      display: block;
      font-size: 11px;
    }
    .sidebar-bottom strong { color: #e7ebf2; }
    .sidebar-bottom span { margin-top: 3px; color: var(--muted); }
    .main { min-width: 0; padding: 34px clamp(18px, 4vw, 58px) 56px; }
    .main-inner { width: min(100%, 1180px); margin: 0 auto; }
    .topbar {
      display: flex;
      min-width: 0;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 25px;
    }
    .eyebrow {
      margin: 0 0 7px;
      color: var(--gold);
      font-size: 10px;
      font-weight: 750;
      letter-spacing: .18em;
      text-transform: uppercase;
    }
    h1 { margin: 0; font-size: clamp(26px, 4vw, 34px); letter-spacing: -.035em; }
    .top-description {
      max-width: 650px;
      margin: 8px 0 0;
      color: var(--muted);
      font-size: 13px;
      line-height: 1.65;
    }
    .top-actions { display: flex; flex: none; align-items: center; gap: 9px; }
    .role-badge {
      display: inline-flex;
      min-height: 36px;
      align-items: center;
      gap: 7px;
      padding: 0 11px;
      border: 1px solid #e7c56e45;
      border-radius: 999px;
      color: var(--gold-soft);
      background: #e7c56e0c;
      font-size: 11px;
      font-weight: 700;
    }
    .role-badge::before {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--gold);
      content: "";
    }
    .logout, .public-link {
      display: inline-flex;
      min-height: 38px;
      align-items: center;
      justify-content: center;
      padding: 0 13px;
      border: 1px solid #ffffff24;
      border-radius: 8px;
      color: #e8ebf2;
      background: #101725;
      font-size: 12px;
      text-decoration: none;
    }
    .logout { cursor: pointer; }
    .logout:hover, .public-link:hover { border-color: #e7c56e55; background: #151e2f; }
    .logout:disabled { cursor: wait; opacity: .65; }
    .logout-status {
      min-height: 1.5em;
      margin: -15px 0 16px;
      color: var(--gold-soft);
      font-size: 12px;
    }
    .notice {
      display: grid;
      grid-template-columns: 34px minmax(0, 1fr);
      gap: 12px;
      margin-bottom: 31px;
      padding: 16px;
      border: 1px solid #e7c56e3d;
      border-radius: 12px;
      background: linear-gradient(100deg, #e7c56e10, #101827aa);
    }
    .notice-icon {
      display: grid;
      width: 32px;
      height: 32px;
      place-items: center;
      border: 1px solid #e7c56e55;
      border-radius: 9px;
      color: var(--gold-soft);
      font-size: 14px;
      font-weight: 800;
    }
    .notice strong { display: block; margin: 1px 0 4px; color: #f2dfa7; font-size: 13px; }
    .notice p { margin: 0; color: #bac3d1; font-size: 12px; line-height: 1.65; }
    .dashboard-section { margin: 0 0 34px; scroll-margin-top: 20px; }
    .section-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 13px;
    }
    .section-heading h2 { margin: 0; font-size: 18px; letter-spacing: -.02em; }
    .section-heading p { margin: 4px 0 0; color: var(--muted); font-size: 12px; line-height: 1.5; }
    .state-badge {
      flex: none;
      padding: 5px 8px;
      border: 1px solid #ffffff1e;
      border-radius: 999px;
      color: #c0c8d6;
      background: #ffffff08;
      font-size: 10px;
      font-weight: 650;
    }
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 11px;
      margin-bottom: 13px;
    }
    .metric, .panel {
      min-width: 0;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: linear-gradient(145deg, #121b2bdb, #0c1220e8);
      box-shadow: 0 12px 30px #00000012;
    }
    .metric { min-height: 120px; padding: 15px; }
    .metric-label { display: block; min-height: 34px; color: #b3bdcc; font-size: 11px; line-height: 1.5; }
    .metric-value { display: block; margin-top: 10px; color: #f3dfa1; font-size: 16px; font-weight: 700; }
    .metric-note { display: block; margin-top: 4px; color: #7f8ba0; font-size: 10px; line-height: 1.45; }
    .panel-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; }
    .panel { padding: 18px; }
    .panel h3 { margin: 0; font-size: 13px; }
    .panel p { margin: 7px 0 0; color: var(--muted); font-size: 12px; line-height: 1.65; }
    .empty-state {
      display: flex;
      min-height: 104px;
      align-items: center;
      gap: 13px;
      margin-top: 14px;
      padding: 14px;
      border: 1px dashed #ffffff26;
      border-radius: 9px;
      color: #b6c0d0;
      background: #080d1766;
    }
    .empty-mark {
      display: grid;
      width: 34px;
      height: 34px;
      flex: none;
      place-items: center;
      border-radius: 10px;
      color: var(--blue);
      background: #92b4ff12;
      font-size: 15px;
      font-weight: 750;
    }
    .empty-state strong { display: block; color: #e3e8f0; font-size: 12px; }
    .empty-state span { display: block; margin-top: 4px; color: #96a2b5; font-size: 11px; line-height: 1.55; }
    .section-divider { height: 1px; margin-top: 31px; border: 0; background: var(--line); }
    .footer-note { margin: 10px 0 0; color: #78859a; font-size: 11px; line-height: 1.6; }

    @media (max-width: 1100px) {
      .dashboard { grid-template-columns: 224px minmax(0, 1fr); }
      .metric-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media (max-width: 760px) {
      .dashboard { display: block; }
      .sidebar {
        position: static;
        height: auto;
        min-height: 0;
        padding: 14px 16px 12px;
        border-right: 0;
        border-bottom: 1px solid var(--line);
      }
      .brand { padding: 0 4px 13px; }
      .brand img { width: 40px; height: 40px; }
      .nav-caption, .sidebar-bottom { display: none; }
      .section-nav { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
      .nav-link { min-height: 40px; justify-content: center; gap: 6px; padding: 6px; font-size: 11px; text-align: center; }
      .nav-icon { width: 22px; height: 22px; }
      .main { padding: 24px 16px 38px; }
      .dashboard-section { scroll-margin-top: 12px; }
    }
    @media (max-width: 480px) {
      .topbar { flex-direction: column; gap: 14px; }
      .top-actions { width: 100%; justify-content: space-between; }
      .section-nav { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .nav-link { justify-content: flex-start; padding-left: 9px; text-align: left; }
      .metric-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .metric:last-child { grid-column: 1 / -1; }
      .panel-grid { grid-template-columns: minmax(0, 1fr); }
      .notice { grid-template-columns: 30px minmax(0, 1fr); padding: 13px; }
      .notice-icon { width: 29px; height: 29px; }
      .section-heading { align-items: flex-start; }
      .section-heading h2 { font-size: 16px; }
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      *, *::before, *::after { transition-duration: .01ms !important; }
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#main">Skip to dashboard content</a>
  <div class="dashboard">
    <aside class="sidebar" aria-label="Owner dashboard navigation">
      <a class="brand" href="/" aria-label="Sihinayata Kotiyak public website">
        <img src="/Assets/sihinayata-kotiyak-logo.png" alt="" width="48" height="48">
        <span class="brand-copy">
          <span class="brand-name">SIHINAYATA KOTIYAK</span>
          <span class="brand-subtitle" lang="si">සිහිනයට කෝටියක්</span>
        </span>
      </a>
      <p class="nav-caption">Workspace</p>
      <nav class="section-nav" aria-label="Dashboard sections">
        <a class="nav-link" data-section-link href="#overview"><span class="nav-icon" aria-hidden="true">01</span>Overview</a>
        <a class="nav-link" data-section-link href="#users"><span class="nav-icon" aria-hidden="true">02</span>User Management</a>
        <a class="nav-link" data-section-link href="#quizzes"><span class="nav-icon" aria-hidden="true">03</span>Quiz Management</a>
        <a class="nav-link" data-section-link href="#applications"><span class="nav-icon" aria-hidden="true">04</span>Applications</a>
        <a class="nav-link" data-section-link href="#reports"><span class="nav-icon" aria-hidden="true">05</span>Reports</a>
        <a class="nav-link" data-section-link href="#settings"><span class="nav-icon" aria-hidden="true">06</span>Settings</a>
      </nav>
      <div class="sidebar-bottom">
        <span class="owner-dot" aria-hidden="true"></span>
        <div><strong>Authenticated Owner</strong><span>Protected workspace</span></div>
      </div>
    </aside>
    <main class="main" id="main">
      <div class="main-inner">
        <header class="topbar">
          <div>
            <p class="eyebrow">Owner workspace</p>
            <h1>Owner Dashboard</h1>
            <p class="top-description">Manage SIHINAYATA KOTIYAK from one place. Data-driven tools will appear when secure server-side sources are available.</p>
          </div>
          <div class="top-actions">
            <span class="role-badge">Owner</span>
            <a class="public-link" href="/">Public website</a>
            <button class="logout" id="logout" type="button">Sign out</button>
          </div>
        </header>
        <p class="logout-status" id="logout-status" role="status" aria-live="polite"></p>
        <div class="notice" role="status">
          <span class="notice-icon" aria-hidden="true">i</span>
          <p><strong>Dashboard data is not connected</strong>
            This project has no server-side user, quiz, application, or settings data APIs. Public registration records are stored in each visitor's browser and are not shown here as shared Owner data.</p>
        </div>

        <section class="dashboard-section" id="overview" aria-labelledby="overview-title">
          <div class="section-heading">
            <div><h2 id="overview-title">Overview</h2><p>Verified system totals and recent activity.</p></div>
            <span class="state-badge">Sources unavailable</span>
          </div>
          <div class="metric-grid">
            <article class="metric"><span class="metric-label">Registered users</span><span class="metric-value">Unavailable</span><span class="metric-note">No server-side user directory</span></article>
            <article class="metric"><span class="metric-label">Active users</span><span class="metric-value">Unavailable</span><span class="metric-note">No account activity source</span></article>
            <article class="metric"><span class="metric-label">Quiz programs</span><span class="metric-value">Unavailable</span><span class="metric-note">No server-side quiz catalogue</span></article>
            <article class="metric"><span class="metric-label">Quiz participants</span><span class="metric-value">Unavailable</span><span class="metric-note">No participation records</span></article>
            <article class="metric"><span class="metric-label">Pending applications</span><span class="metric-value">Unavailable</span><span class="metric-note">No application workflow</span></article>
          </div>
          <div class="panel-grid">
            <article class="panel"><h3>Recent registrations</h3><div class="empty-state"><span class="empty-mark" aria-hidden="true">R</span><div><strong>No shared registration feed</strong><span>Registration records currently remain in individual browsers; no server report is available.</span></div></div></article>
            <article class="panel"><h3>Recent quiz activity</h3><div class="empty-state"><span class="empty-mark" aria-hidden="true">Q</span><div><strong>No quiz activity source</strong><span>The public site describes quiz programs but does not store participant activity on a server.</span></div></div></article>
          </div>
        </section>

        <hr class="section-divider">
        <section class="dashboard-section" id="users" aria-labelledby="users-title">
          <div class="section-heading">
            <div><h2 id="users-title">User Management</h2><p>Directory, account details, and supported account actions.</p></div>
            <span class="state-badge">Not available</span>
          </div>
          <div class="panel"><div class="empty-state"><span class="empty-mark" aria-hidden="true">U</span><div><strong>No server-side user directory</strong><span>Search, filters, pagination, user details, and account actions are unavailable until a secure shared user data source and API exist.</span></div></div></div>
        </section>

        <hr class="section-divider">
        <section class="dashboard-section" id="quizzes" aria-labelledby="quizzes-title">
          <div class="section-heading">
            <div><h2 id="quizzes-title">Quiz Management</h2><p>Programs, participants, and publication status.</p></div>
            <span class="state-badge">Not available</span>
          </div>
          <div class="panel"><div class="empty-state"><span class="empty-mark" aria-hidden="true">Q</span><div><strong>No quiz management backend</strong><span>The public page contains program descriptions only. There are no quiz records, participant APIs, or supported create, edit, and publish operations.</span></div></div></div>
        </section>

        <hr class="section-divider">
        <section class="dashboard-section" id="applications" aria-labelledby="applications-title">
          <div class="section-heading">
            <div><h2 id="applications-title">Applications</h2><p>Submitted applications and their review status.</p></div>
            <span class="state-badge">Not available</span>
          </div>
          <div class="panel"><div class="empty-state"><span class="empty-mark" aria-hidden="true">A</span><div><strong>No application workflow exists</strong><span>This project has no server-side application records, status model, or review actions.</span></div></div></div>
        </section>

        <hr class="section-divider">
        <section class="dashboard-section" id="reports" aria-labelledby="reports-title">
          <div class="section-heading">
            <div><h2 id="reports-title">Reports</h2><p>Registration, quiz participation, and application reporting.</p></div>
            <span class="state-badge">Not available</span>
          </div>
          <div class="panel"><div class="empty-state"><span class="empty-mark" aria-hidden="true">RP</span><div><strong>No reportable server data</strong><span>Date filters and exports are disabled because authenticated server-side report sources are not implemented.</span></div></div></div>
        </section>

        <hr class="section-divider">
        <section class="dashboard-section" id="settings" aria-labelledby="settings-title">
          <div class="section-heading">
            <div><h2 id="settings-title">Settings</h2><p>Application settings supported by the existing backend.</p></div>
            <span class="state-badge">Read-only</span>
          </div>
          <div class="panel"><div class="empty-state"><span class="empty-mark" aria-hidden="true">S</span><div><strong>No editable settings API</strong><span>No application settings store is implemented. Credentials and infrastructure secrets are intentionally never displayed in this dashboard.</span></div></div></div>
          <p class="footer-note">Sign out when you have finished managing the Owner workspace.</p>
        </section>
      </div>
    </main>
  </div>
  <script src="/Assets/admin-dashboard.js" defer></script>
</body>
</html>`;

module.exports = async function dashboard(req, res) {
  auth.setSecurityHeaders(res);

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.statusCode = 405;
    res.end('Method not allowed.');
    return;
  }

  const config = auth.getConfig();
  if (!config) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('The secure admin service is temporarily unavailable.');
    return;
  }

  try {
    const currentSession = await auth.getSession(config, req);
    if (!currentSession || currentSession.role !== 'OWNER' ||
        !auth.hasPermission(currentSession, 'admin:dashboard')) {
      res.statusCode = 302;
      res.setHeader('Location', '/adminportal');
      res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
      res.end();
      return;
    }

    const nonce = crypto.randomBytes(18).toString('base64');
    const html = dashboardHtml.replace('<script src="/Assets/admin-dashboard.js" defer></script>',
      '<script nonce="' + nonce + '" src="/Assets/admin-dashboard.js" defer></script>');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy',
      "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'self' 'nonce-" +
      nonce + "'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    res.end(html);
  } catch (error) {
    console.error('Admin dashboard service unavailable.');
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('The secure admin service is temporarily unavailable.');
  }
};
