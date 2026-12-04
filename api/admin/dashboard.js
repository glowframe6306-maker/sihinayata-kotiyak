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

    .overview-toolbar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      margin: 0 0 25px;
      padding: 16px;
      border: 1px solid var(--line);
      border-radius: 13px;
      background: linear-gradient(120deg, #121b2c, #0d1421);
    }
    .overview-filter { min-width: 0; }
    .overview-control-title, .overview-toolbar-label {
      display: block;
      margin: 0 0 8px;
      color: #dce3ee;
      font-size: 11px;
      font-weight: 700;
    }
    .overview-date-fields { display: flex; align-items: end; gap: 9px; }
    .overview-date-field { display: grid; min-width: 0; gap: 5px; color: #9da9bc; font-size: 10px; }
    .overview-date-field input {
      width: 150px;
      min-width: 0;
      height: 36px;
      padding: 0 9px;
      border: 1px solid #ffffff20;
      border-radius: 8px;
      color: #aab5c5;
      background: #080e19;
      font: inherit;
    }
    .overview-date-field input:disabled { opacity: .58; }
    .overview-apply, .overview-export {
      display: inline-flex;
      min-height: 36px;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 0 12px;
      border: 1px solid #e7c56e45;
      border-radius: 8px;
      color: #f3dfa1;
      background: #e7c56e0d;
      font-size: 11px;
      font-weight: 700;
    }
    .overview-apply:disabled { cursor: not-allowed; opacity: .48; }
    .overview-export { cursor: pointer; transition: background .16s ease, border-color .16s ease; }
    .overview-export:hover { border-color: #e7c56e88; background: #e7c56e18; }
    .overview-export svg { width: 15px; height: 15px; }
    .overview-toolbar-actions { display: flex; flex: none; align-items: center; gap: 11px; }
    .overview-toggle {
      display: flex;
      align-items: center;
      gap: 9px;
      color: #dce3ee;
      font-size: 11px;
    }
    .overview-toggle input { position: absolute; width: 1px; height: 1px; opacity: 0; }
    .overview-switch {
      position: relative;
      width: 34px;
      height: 19px;
      flex: none;
      border: 1px solid #ffffff29;
      border-radius: 999px;
      background: #202a3a;
    }
    .overview-switch::after {
      position: absolute;
      top: 3px;
      left: 3px;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      background: #8793a7;
      content: "";
    }
    .overview-toggle input:focus-visible + .overview-switch { outline: 2px solid var(--gold); outline-offset: 3px; }
    .overview-toggle input:disabled + .overview-switch { opacity: .55; }
    .overview-toggle-copy { display: grid; gap: 3px; }
    .overview-toggle-copy small, .overview-toolbar-note { color: #8491a6; font-size: 10px; }
    .overview-toolbar-note { margin: 8px 0 0; line-height: 1.5; }
    .overview-feedback { grid-column: 1 / -1; min-height: 1.4em; margin: 0; color: var(--gold-soft); font-size: 11px; }
    .overview-feedback:empty { display: none; }
    .overview-block { margin: 25px 0 0; }
    .overview-block-heading {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }
    .overview-block-heading h3 { margin: 0; color: #eef1f7; font-size: 15px; letter-spacing: -.015em; }
    .overview-block-heading p { margin: 4px 0 0; color: var(--muted); font-size: 11px; line-height: 1.5; }
    .overview-grid { display: grid; min-width: 0; gap: 12px; }
    .overview-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .overview-stat-card, .overview-card {
      min-width: 0;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: linear-gradient(145deg, #141e30e8, #0d1421f2);
      box-shadow: 0 12px 30px #00000017;
    }
    .overview-stat-card {
      position: relative;
      min-height: 135px;
      overflow: hidden;
      padding: 16px;
      transition: transform .18s ease, border-color .18s ease;
    }
    .overview-stat-card:hover { transform: translateY(-2px); border-color: #e7c56e3d; }
    .overview-stat-card::after {
      position: absolute;
      right: -24px;
      bottom: -34px;
      width: 100px;
      height: 100px;
      border: 1px solid #ffffff09;
      border-radius: 50%;
      content: "";
    }
    .overview-stat-top { display: flex; align-items: center; justify-content: space-between; gap: 9px; }
    .overview-stat-label { color: #bac4d3; font-size: 11px; font-weight: 600; }
    .overview-icon {
      display: grid;
      width: 34px;
      height: 34px;
      flex: none;
      place-items: center;
      border: 1px solid #e7c56e30;
      border-radius: 10px;
      color: var(--gold-soft);
      background: #e7c56e0e;
    }
    .overview-icon svg { width: 17px; height: 17px; }
    .overview-stat-value { display: block; margin-top: 13px; color: #f3dfa1; font-size: 19px; font-weight: 750; letter-spacing: -.025em; }
    .overview-stat-note { display: block; margin-top: 4px; color: #8692a7; font-size: 10px; line-height: 1.5; }
    .overview-two-col { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .overview-three-col { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .overview-card { padding: 16px; }
    .overview-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
    .overview-card-head h4 { margin: 0; color: #e8edf5; font-size: 12px; }
    .overview-card-head p { margin: 4px 0 0; color: #94a1b5; font-size: 10px; line-height: 1.5; }
    .overview-unavailable-tag {
      flex: none;
      padding: 4px 7px;
      border: 1px solid #ffffff1b;
      border-radius: 999px;
      color: #aab5c5;
      background: #ffffff07;
      font-size: 9px;
      font-weight: 650;
    }
    .overview-periods { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 13px; }
    .overview-period {
      min-width: 0;
      padding: 9px;
      border: 1px solid #ffffff12;
      border-radius: 8px;
      background: #080e1966;
    }
    .overview-period span, .overview-period strong { display: block; }
    .overview-period span { color: #9aa7bb; font-size: 10px; }
    .overview-period strong { margin-top: 5px; color: #d8deea; font-size: 11px; }
    .overview-chart-empty {
      position: relative;
      display: grid;
      min-height: 145px;
      margin-top: 11px;
      place-items: center;
      overflow: hidden;
      border: 1px dashed #ffffff20;
      border-radius: 9px;
      background-color: #080d1766;
      background-image: linear-gradient(#ffffff08 1px, transparent 1px), linear-gradient(90deg, #ffffff08 1px, transparent 1px);
      background-size: 100% 36px, 72px 100%;
    }
    .overview-chart-empty span { max-width: 240px; padding: 9px 13px; border: 1px solid #ffffff16; border-radius: 8px; color: #aab5c5; background: #0b111fe8; font-size: 10px; line-height: 1.5; text-align: center; }
    .overview-status-list { display: grid; gap: 8px; margin-top: 13px; }
    .overview-status-row {
      display: flex;
      min-width: 0;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 11px;
      border: 1px solid #ffffff12;
      border-radius: 8px;
      background: #080e1966;
    }
    .overview-status-row span:first-child { color: #bac4d3; font-size: 11px; }
    .overview-status-row strong { color: #d8deea; font-size: 10px; font-weight: 650; text-align: right; }
    .overview-empty {
      display: grid;
      min-height: 105px;
      margin-top: 13px;
      padding: 15px;
      place-content: center;
      border: 1px dashed #ffffff20;
      border-radius: 9px;
      color: #aab5c5;
      background: #080d1766;
      text-align: center;
    }
    .overview-empty strong { color: #dce3ee; font-size: 11px; }
    .overview-empty span { display: block; max-width: 380px; margin-top: 5px; font-size: 10px; line-height: 1.55; }
    .overview-list-empty { min-height: 170px; }
    .overview-leaderboard-head {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 80px 110px;
      gap: 10px;
      margin-top: 14px;
      padding: 9px 10px;
      border: 1px solid #ffffff12;
      border-radius: 8px;
      color: #8f9db2;
      background: #080e1966;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: .06em;
      text-transform: uppercase;
    }
    .overview-health-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .overview-health-card { display: flex; align-items: flex-start; gap: 11px; }
    .overview-health-mark {
      display: grid;
      width: 31px;
      height: 31px;
      flex: none;
      place-items: center;
      border: 1px solid #ffffff18;
      border-radius: 9px;
      color: #aebbd0;
      background: #ffffff08;
      font-size: 12px;
      font-weight: 750;
    }
    .overview-health-card h4 { margin: 1px 0 4px; color: #e5eaf2; font-size: 11px; }
    .overview-health-card p { margin: 0; color: #909db1; font-size: 10px; line-height: 1.5; }
    .overview-health-status { display: inline-block; margin-top: 8px; color: #f0d895; font-size: 10px; font-weight: 700; }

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
    @media (max-width: 1000px) {
      .overview-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 760px) {
      .overview-toolbar { grid-template-columns: minmax(0, 1fr); align-items: stretch; }
      .overview-toolbar-actions { justify-content: space-between; }
      .overview-health-grid { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 520px) {
      .overview-date-fields { align-items: stretch; flex-direction: column; }
      .overview-date-field input { width: 100%; }
      .overview-apply { width: 100%; }
      .overview-toolbar-actions { align-items: stretch; flex-direction: column; }
      .overview-toggle { min-height: 34px; }
      .overview-export { width: 100%; }
      .overview-two-col, .overview-three-col { grid-template-columns: minmax(0, 1fr); }
      .overview-periods { grid-template-columns: minmax(0, 1fr); }
      .overview-leaderboard-head { grid-template-columns: minmax(0, 1fr) 54px 70px; gap: 5px; font-size: 8px; }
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
            <div><h2 id="overview-title">Overview</h2><p>Verified platform insights and operational status.</p></div>
            <span class="state-badge">Data sources unavailable</span>
          </div>
          <div class="overview-toolbar" aria-label="Overview controls">
            <div class="overview-filter">
              <span class="overview-control-title">Date filter</span>
              <div class="overview-date-fields">
                <label class="overview-date-field" for="overview-date-from">From
                  <input id="overview-date-from" type="date" disabled aria-describedby="overview-controls-note">
                </label>
                <label class="overview-date-field" for="overview-date-to">To
                  <input id="overview-date-to" type="date" disabled aria-describedby="overview-controls-note">
                </label>
                <button class="overview-apply" id="overview-apply-range" type="button" disabled>Apply range</button>
              </div>
              <p class="overview-toolbar-note" id="overview-controls-note">Date filtering and auto refresh will be available when verified analytics sources are connected.</p>
            </div>
            <div class="overview-toolbar-actions">
              <label class="overview-toggle" for="overview-auto-refresh">
                <input id="overview-auto-refresh" type="checkbox" disabled aria-describedby="overview-controls-note">
                <span class="overview-switch" aria-hidden="true"></span>
                <span class="overview-toggle-copy"><strong>Auto refresh</strong><small>Unavailable</small></span>
              </label>
              <button class="overview-export" id="overview-export" type="button">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>
                Export report
              </button>
            </div>
            <p class="overview-feedback" id="overview-feedback" role="status" aria-live="polite"></p>
          </div>
          <section class="overview-block" aria-labelledby="overview-statistics-title">
            <div class="overview-block-heading"><div><h3 id="overview-statistics-title">Key Statistics</h3><p>Platform-wide totals from verified records.</p></div></div>
            <div class="overview-grid overview-stats">
              <article class="overview-stat-card">
                <div class="overview-stat-top"><span class="overview-stat-label">Total Users</span><span class="overview-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="10" cy="7" r="3.5"/><path d="M16 4.2a3.5 3.5 0 0 1 0 6.6M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35"/></svg></span></div>
                <strong class="overview-stat-value">Unavailable</strong><span class="overview-stat-note">No server-side user directory</span>
              </article>
              <article class="overview-stat-card">
                <div class="overview-stat-top"><span class="overview-stat-label">Active Users</span><span class="overview-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="m8.5 12 2.3 2.3 4.8-5"/></svg></span></div>
                <strong class="overview-stat-value">Unavailable</strong><span class="overview-stat-note">No verified activity source</span>
              </article>
              <article class="overview-stat-card">
                <div class="overview-stat-top"><span class="overview-stat-label">Total Quizzes</span><span class="overview-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v17H7.5A2.5 2.5 0 0 0 5 21.5z"/><path d="M5 4.5v17M9 6h7M9 10h7"/></svg></span></div>
                <strong class="overview-stat-value">Unavailable</strong><span class="overview-stat-note">No server-side quiz catalogue</span>
              </article>
              <article class="overview-stat-card">
                <div class="overview-stat-top"><span class="overview-stat-label">Total Participants</span><span class="overview-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2H3z"/><circle cx="8" cy="8" r="3"/><path d="M15 11a3 3 0 1 0-1.2-5.8M16 15h1a4 4 0 0 1 4 4v2h-4"/></svg></span></div>
                <strong class="overview-stat-value">Unavailable</strong><span class="overview-stat-note">No participation records</span>
              </article>
            </div>
          </section>

          <section class="overview-block" aria-labelledby="overview-registration-title">
            <div class="overview-block-heading"><div><h3 id="overview-registration-title">Registration Analytics</h3><p>Daily, weekly, and monthly registration trends.</p></div><span class="overview-unavailable-tag">Not connected</span></div>
            <article class="overview-card">
              <div class="overview-card-head"><div><h4>Registration trends</h4><p>Trend data is shown only when it can be verified server-side.</p></div></div>
              <div class="overview-periods">
                <div class="overview-period"><span>Daily Registrations</span><strong>Unavailable</strong></div>
                <div class="overview-period"><span>Weekly Registrations</span><strong>Unavailable</strong></div>
                <div class="overview-period"><span>Monthly Registrations</span><strong>Unavailable</strong></div>
              </div>
              <div class="overview-chart-empty" role="status"><span>No verified registration records are available to chart.</span></div>
            </article>
          </section>

          <section class="overview-block" aria-labelledby="overview-quiz-title">
            <div class="overview-block-heading"><div><h3 id="overview-quiz-title">Quiz Analytics</h3><p>Quiz programs by current lifecycle status.</p></div></div>
            <div class="overview-grid overview-three-col">
              <article class="overview-card"><div class="overview-card-head"><h4>Upcoming Quizzes</h4><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-empty"><strong>No quiz status source</strong><span>Upcoming quiz totals require a server-side quiz schedule.</span></div></article>
              <article class="overview-card"><div class="overview-card-head"><h4>Ongoing Quizzes</h4><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-empty"><strong>No quiz status source</strong><span>Ongoing quiz totals require verified quiz status records.</span></div></article>
              <article class="overview-card"><div class="overview-card-head"><h4>Completed Quizzes</h4><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-empty"><strong>No quiz status source</strong><span>Completed quiz totals are not stored by the current application.</span></div></article>
            </div>
          </section>

          <section class="overview-block" aria-labelledby="overview-user-analytics-title">
            <div class="overview-block-heading"><div><h3 id="overview-user-analytics-title">User Analytics</h3><p>Verified user distribution by grade and school.</p></div></div>
            <div class="overview-grid overview-two-col">
              <article class="overview-card"><div class="overview-card-head"><div><h4>Users by Grade</h4><p>Grade distribution</p></div><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-chart-empty" role="status"><span>No verified grade data is available to summarize.</span></div></article>
              <article class="overview-card"><div class="overview-card-head"><div><h4>Users by School</h4><p>School distribution</p></div><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-chart-empty" role="status"><span>No verified school data is available to summarize.</span></div></article>
            </div>
          </section>

          <section class="overview-block" aria-labelledby="overview-leaderboard-title">
            <div class="overview-block-heading"><div><h3 id="overview-leaderboard-title">Leaderboard Insights</h3><p>Participant rankings and champions from recorded quiz results.</p></div></div>
            <div class="overview-grid overview-two-col">
              <article class="overview-card"><div class="overview-card-head"><div><h4>Top 10 Participants</h4><p>Ranked by verified quiz results</p></div><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-leaderboard-head" aria-hidden="true"><span>Participant</span><span>Score</span><span>Quiz</span></div><div class="overview-empty overview-list-empty" role="status"><strong>No participant rankings available</strong><span>Quiz participation and score records are not connected to a server-side source.</span></div></article>
              <article class="overview-card"><div class="overview-card-head"><div><h4>Champions</h4><p>Recognized quiz leaders</p></div><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-empty overview-list-empty" role="status"><strong>No verified champions to display</strong><span>Champion status requires trusted quiz outcome records.</span></div></article>
            </div>
          </section>

          <section class="overview-block" aria-labelledby="overview-activity-title">
            <div class="overview-block-heading"><div><h3 id="overview-activity-title">Recent Activities</h3><p>Latest registrations and recent quiz activity.</p></div></div>
            <div class="overview-grid overview-two-col">
              <article class="overview-card"><div class="overview-card-head"><h4>Latest Registrations</h4><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-empty overview-list-empty" role="status"><strong>No shared registration feed</strong><span>Registration records remain in individual browsers and cannot provide a verified activity timeline.</span></div></article>
              <article class="overview-card"><div class="overview-card-head"><h4>Recent Quiz Activities</h4><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-empty overview-list-empty" role="status"><strong>No quiz activity source</strong><span>The current application does not store participant activity or event dates server-side.</span></div></article>
            </div>
          </section>

          <section class="overview-block" aria-labelledby="overview-alerts-title">
            <div class="overview-block-heading"><div><h3 id="overview-alerts-title">Notifications &amp; Alerts</h3><p>Important notifications and items awaiting attention.</p></div></div>
            <div class="overview-grid overview-two-col">
              <article class="overview-card"><div class="overview-card-head"><h4>Important Notifications</h4><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-empty" role="status"><strong>No notification feed</strong><span>Notifications are not generated by a server-side alert system.</span></div></article>
              <article class="overview-card"><div class="overview-card-head"><h4>Pending Items</h4><span class="overview-unavailable-tag">Unavailable</span></div><div class="overview-empty" role="status"><strong>No pending-item source</strong><span>There are no server-side application or review queues to summarize.</span></div></article>
            </div>
          </section>

          <section class="overview-block" aria-labelledby="overview-health-title">
            <div class="overview-block-heading"><div><h3 id="overview-health-title">System Health</h3><p>Operational status is not inferred; each service requires a verified health source.</p></div></div>
            <div class="overview-grid overview-health-grid">
              <article class="overview-card overview-health-card"><span class="overview-health-mark" aria-hidden="true">W</span><div><h4>Website</h4><p>No independent website health monitor is configured.</p><span class="overview-health-status">Not verified</span></div></article>
              <article class="overview-card overview-health-card"><span class="overview-health-mark" aria-hidden="true">A</span><div><h4>API</h4><p>No health endpoint or monitoring source is configured.</p><span class="overview-health-status">Not verified</span></div></article>
              <article class="overview-card overview-health-card"><span class="overview-health-mark" aria-hidden="true">D</span><div><h4>Database</h4><p>No application database is connected for business data.</p><span class="overview-health-status">Not connected</span></div></article>
            </div>
          </section>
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
