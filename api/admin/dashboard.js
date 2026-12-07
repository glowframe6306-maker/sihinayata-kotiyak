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
      --line: #ffffff19;
      --muted: #a4aec0;
      --gold: #e7c56e;
      --gold-soft: #f3dfa1;
    }

    * { box-sizing: border-box; }
    html { min-width: 0; overflow-x: clip; scroll-behavior: smooth; }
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
      z-index: 20;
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
      grid-template-columns: 276px minmax(0, 1fr);
    }
    .sidebar {
      position: sticky;
      top: 0;
      display: flex;
      height: 100vh;
      min-height: 0;
      flex-direction: column;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 22px 14px 16px;
      border-right: 1px solid var(--line);
      background: #080d18eF;
      backdrop-filter: blur(16px);
      scrollbar-color: #ffffff30 transparent;
      scrollbar-width: thin;
    }
    .sidebar-top { min-width: 0; }
    .brand {
      display: flex;
      min-width: 0;
      align-items: center;
      gap: 11px;
      padding: 0 8px 20px;
      color: inherit;
      text-decoration: none;
    }
    .brand img {
      width: 44px;
      height: 44px;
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
      letter-spacing: .11em;
      line-height: 1.5;
    }
    .brand-subtitle {
      display: block;
      margin-top: 3px;
      color: var(--muted);
      font-size: 11px;
    }
    .sidebar-toggle {
      display: none;
      min-height: 38px;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 0 11px;
      border: 1px solid #ffffff24;
      border-radius: 8px;
      color: #e8ebf2;
      background: #101725;
      cursor: pointer;
      font-size: 12px;
      font-weight: 650;
    }
    .sidebar-toggle svg { width: 17px; height: 17px; }
    .nav-caption {
      margin: 0 10px 9px;
      color: #7d899e;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: .16em;
      text-transform: uppercase;
    }
    .section-nav {
      display: grid;
      min-height: 0;
      flex: 1 1 auto;
      gap: 4px;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-color: #ffffff30 transparent;
      scrollbar-width: thin;
    }
    .section-nav[hidden] { display: none !important; }
    .nav-link {
      display: flex;
      min-width: 0;
      min-height: 42px;
      align-items: center;
      gap: 10px;
      padding: 7px 9px;
      border: 1px solid transparent;
      border-radius: 9px;
      color: #b7c0d0;
      font-size: 11px;
      font-weight: 650;
      line-height: 1.35;
      overflow-wrap: anywhere;
      text-decoration: none;
      transition: background .16s ease, color .16s ease, border-color .16s ease;
    }
    .nav-link:hover, .nav-link[aria-current="page"] {
      border-color: #e7c56e26;
      color: #fff3c9;
      background: #e7c56e12;
    }
    .nav-icon {
      display: grid;
      width: 27px;
      height: 27px;
      flex: none;
      place-items: center;
      border: 1px solid #ffffff20;
      border-radius: 8px;
      color: #aebbd0;
      background: #ffffff05;
    }
    .nav-icon svg { width: 16px; height: 16px; }
    .nav-link[aria-current="page"] .nav-icon {
      border-color: #e7c56e55;
      color: var(--gold-soft);
      background: #e7c56e12;
    }
    .sidebar-bottom {
      display: grid;
      gap: 10px;
      margin-top: auto;
      padding: 13px 8px 0;
      border-top: 1px solid var(--line);
    }
    .owner-status { display: flex; min-width: 0; align-items: center; gap: 10px; }
    .owner-dot {
      width: 9px;
      height: 9px;
      flex: none;
      border-radius: 50%;
      background: #78d6a0;
      box-shadow: 0 0 12px #78d6a055;
    }
    .owner-copy { min-width: 0; }
    .owner-copy strong, .owner-copy span { display: block; font-size: 11px; }
    .owner-copy strong { color: #e7ebf2; }
    .owner-copy span { margin-top: 3px; color: var(--muted); }
    .logout {
      display: inline-flex;
      width: 100%;
      min-height: 38px;
      align-items: center;
      justify-content: center;
      padding: 0 13px;
      border: 1px solid #ffffff24;
      border-radius: 8px;
      color: #e8ebf2;
      background: #101725;
      cursor: pointer;
      font-size: 12px;
    }
    .logout:hover { border-color: #e7c56e55; background: #151e2f; }
    .logout:disabled { cursor: wait; opacity: .65; }
    .logout-status {
      min-height: 1.4em;
      margin: 0;
      color: var(--gold-soft);
      font-size: 11px;
      line-height: 1.45;
    }
    .logout-status:empty { display: none; }
    .main {
      display: flex;
      min-width: 0;
      min-height: 100vh;
      padding: clamp(24px, 5vw, 68px);
    }
    .main-inner { width: min(100%, 1120px); margin: auto; }
    .dashboard-page {
      display: flex;
      min-width: 0;
      min-height: calc(100vh - 2 * clamp(24px, 5vw, 68px));
      align-items: center;
    }
    .dashboard-page[hidden] { display: none !important; }
    .dashboard-page h1 {
      max-width: 100%;
      margin: 0;
      padding: 5px 0 7px 22px;
      border-left: 3px solid var(--gold);
      color: #f4f0e5;
      font-size: clamp(34px, 5.2vw, 64px);
      font-weight: 760;
      letter-spacing: .035em;
      line-height: 1.1;
      overflow-wrap: anywhere;
      text-wrap: balance;
    }
    .dashboard-overview {
      display: block;
      min-height: 0;
    }
    .dashboard-overview h1 {
      margin: 0 0 29px;
      padding: 0;
      border: 0;
      color: #f5f1e7;
      font-size: clamp(36px, 5vw, 58px);
      letter-spacing: .025em;
      line-height: 1.08;
    }
    .dash-block { min-width: 0; margin-top: 30px; }
    .dash-block:first-of-type { margin-top: 0; }
    .dash-heading {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 13px;
    }
    .dash-heading h2 { margin: 0; color: #edf0f6; font-size: 17px; letter-spacing: -.02em; }
    .dash-heading p { margin: 5px 0 0; color: var(--muted); font-size: 11px; line-height: 1.55; }
    .dash-state {
      flex: none;
      padding: 5px 8px;
      border: 1px solid #ffffff20;
      border-radius: 999px;
      color: #c1cad8;
      background: #ffffff08;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: .04em;
    }
    .dash-stat-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .dash-card {
      min-width: 0;
      border: 1px solid var(--line);
      border-radius: 13px;
      background: linear-gradient(145deg, #141e30ed, #0d1421f5);
      box-shadow: 0 14px 32px #0000001c;
    }
    .dash-stat {
      position: relative;
      min-height: 142px;
      overflow: hidden;
      padding: 17px;
      transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
    }
    .dash-stat:hover { transform: translateY(-2px); border-color: #e7c56e45; box-shadow: 0 17px 36px #0000002a; }
    .dash-stat::after {
      position: absolute;
      right: -25px;
      bottom: -40px;
      width: 112px;
      height: 112px;
      border: 1px solid #ffffff0a;
      border-radius: 50%;
      content: "";
      pointer-events: none;
    }
    .dash-stat-top { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 10px; }
    .dash-stat-label { min-width: 0; color: #c2cbd8; font-size: 10px; font-weight: 750; letter-spacing: .075em; line-height: 1.45; }
    .dash-icon {
      display: grid;
      width: 37px;
      height: 37px;
      flex: none;
      place-items: center;
      border: 1px solid #e7c56e38;
      border-radius: 11px;
      color: var(--gold-soft);
      background: #e7c56e0f;
    }
    .dash-icon svg { width: 18px; height: 18px; }
    .dash-stat-value { display: block; margin-top: 17px; color: #f3dfa1; font-size: 20px; font-weight: 750; letter-spacing: -.02em; }
    .dash-stat-note { display: block; margin-top: 5px; color: #8d99ad; font-size: 10px; line-height: 1.5; }
    .dash-two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; }
    .dash-panel { padding: 17px; }
    .dash-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
    .dash-panel-head h3 { margin: 0; color: #e9edf4; font-size: 12px; }
    .dash-panel-head p { margin: 5px 0 0; color: #93a0b4; font-size: 10px; line-height: 1.55; }
    .dash-periods { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 15px; }
    .dash-period {
      min-width: 0;
      padding: 10px;
      border: 1px solid #ffffff15;
      border-radius: 9px;
      background: #080e1975;
    }
    .dash-period span, .dash-period strong { display: block; }
    .dash-period span { color: #a4afbf; font-size: 9px; line-height: 1.4; }
    .dash-period strong { margin-top: 7px; color: #d7deea; font-size: 11px; }
    .dash-chart-empty {
      display: grid;
      min-height: 172px;
      margin-top: 12px;
      padding: 16px;
      place-items: center;
      border: 1px dashed #ffffff22;
      border-radius: 10px;
      background-color: #080d1766;
      background-image: linear-gradient(#ffffff08 1px, transparent 1px), linear-gradient(90deg, #ffffff08 1px, transparent 1px);
      background-size: 100% 42px, 72px 100%;
      text-align: center;
    }
    .dash-chart-empty span { max-width: 330px; padding: 9px 13px; border: 1px solid #ffffff16; border-radius: 8px; color: #aab5c5; background: #0b111fe8; font-size: 10px; line-height: 1.55; }
    .dash-status-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .dash-status-card { min-height: 127px; padding: 15px; }
    .dash-status-top { display: flex; align-items: center; justify-content: space-between; gap: 9px; }
    .dash-status-top h3 { margin: 0; color: #e8edf5; font-size: 11px; line-height: 1.45; }
    .dash-status-icon { display: grid; width: 29px; height: 29px; flex: none; place-items: center; border: 1px solid #ffffff1b; border-radius: 9px; color: #c0c9d8; background: #ffffff08; }
    .dash-status-icon svg { width: 15px; height: 15px; }
    .dash-status-value { display: block; margin-top: 14px; color: #d9e0eb; font-size: 14px; font-weight: 700; }
    .dash-status-note { display: block; margin-top: 5px; color: #8996aa; font-size: 9px; line-height: 1.5; }
    .dash-empty {
      display: grid;
      min-height: 148px;
      margin-top: 13px;
      padding: 18px;
      place-content: center;
      border: 1px dashed #ffffff20;
      border-radius: 10px;
      color: #aab5c5;
      background: #080d1766;
      text-align: center;
    }
    .dash-empty-mark {
      display: grid;
      width: 34px;
      height: 34px;
      margin: 0 auto 10px;
      place-items: center;
      border: 1px solid #ffffff19;
      border-radius: 10px;
      color: var(--gold-soft);
      background: #e7c56e0d;
    }
    .dash-empty-mark svg { width: 17px; height: 17px; }
    .dash-empty strong { color: #e1e6ef; font-size: 11px; }
    .dash-empty span { display: block; max-width: 390px; margin: 5px auto 0; font-size: 10px; line-height: 1.55; }
    @media (max-width: 1100px) {
      .dash-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 760px) {
      .dashboard-overview { min-height: 0; }
      .dashboard-overview h1 { margin-bottom: 25px; font-size: clamp(34px, 7vw, 48px); }
      .dash-block { margin-top: 26px; }
      .dash-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .dash-stat { min-height: 132px; padding: 14px; }
      .dash-two-col { grid-template-columns: minmax(0, 1fr); gap: 10px; }
      .dash-status-grid { grid-template-columns: minmax(0, 1fr); gap: 10px; }
      .dash-status-card { min-height: 105px; }
    }
    @media (max-width: 420px) {
      .dash-heading { align-items: flex-start; }
      .dash-heading h2 { font-size: 15px; }
      .dash-heading p { max-width: 245px; }
      .dash-stat-grid { gap: 8px; }
      .dash-stat { min-height: 128px; padding: 12px; }
      .dash-stat-label { font-size: 9px; }
      .dash-icon { width: 32px; height: 32px; }
      .dash-stat-value { font-size: 17px; }
      .dash-periods { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 900px) {
      .dashboard { grid-template-columns: 248px minmax(0, 1fr); }
      .sidebar { padding-right: 11px; padding-left: 11px; }
    }
    @media (max-width: 760px) {
      .dashboard { display: block; }
      .sidebar {
        position: sticky;
        z-index: 10;
        top: 0;
        height: auto;
        max-height: 100vh;
        min-height: 0;
        overflow: visible;
        padding: 10px 12px;
        border-right: 0;
        border-bottom: 1px solid var(--line);
      }
      .sidebar-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .brand { padding: 0; gap: 9px; }
      .brand img { width: 38px; height: 38px; }
      .brand-name { font-size: 10px; }
      .brand-subtitle { font-size: 10px; }
      .sidebar-toggle { display: inline-flex; flex: none; }
      .nav-caption { display: none; }
      .section-nav {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        max-height: calc(100vh - 170px);
        gap: 5px;
        margin-top: 10px;
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      .nav-link { min-height: 44px; gap: 7px; padding: 6px 7px; font-size: 10px; }
      .nav-icon { width: 24px; height: 24px; }
      .nav-icon svg { width: 15px; height: 15px; }
      .sidebar-bottom {
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 8px;
        margin-top: 10px;
        padding: 10px 0 0;
      }
      .logout { width: auto; min-width: 88px; }
      .logout-status { grid-column: 1 / -1; }
      .main { min-height: calc(100vh - 64px); padding: 30px 22px 44px; }
      .dashboard-page { min-height: 55vh; align-items: flex-start; padding-top: clamp(32px, 8vh, 76px); }
      .dashboard-page h1 { padding-left: 16px; font-size: clamp(32px, 7vw, 50px); }
    }
    @media (max-width: 380px) {
      .sidebar { padding-right: 9px; padding-left: 9px; }
      .brand-name { font-size: 9px; letter-spacing: .08em; }
      .brand-subtitle { font-size: 9px; }
      .sidebar-toggle { padding: 0 8px; }
      .nav-link { min-height: 46px; gap: 5px; padding: 5px; font-size: 9px; }
      .nav-icon { width: 22px; height: 22px; }
      .main { padding-right: 18px; padding-left: 18px; }
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      *, *::before, *::after { transition-duration: .01ms !important; }
    }
    .dashboard-page#registration {
      display: block;
      min-height: 0;
      align-items: stretch;
      padding-top: 0;
    }
    .dashboard-page#registration > h1 { margin-bottom: 24px; }
    .registration-manager, .registration-list-view, .registration-detail-view { min-width: 0; }
    .registration-intro { margin: -10px 0 20px; color: var(--muted); font-size: 13px; line-height: 1.6; }
    .registration-filters {
      display: grid;
      grid-template-columns: minmax(180px, 1fr) repeat(2, minmax(145px, .55fr)) auto auto;
      align-items: end;
      gap: 10px;
      margin-bottom: 15px;
      padding: 14px;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: #101725a8;
    }
    .registration-filter { display: grid; min-width: 0; gap: 6px; color: #b7c0d0; font-size: 10px; font-weight: 650; }
    .registration-filter input {
      width: 100%;
      min-width: 0;
      min-height: 40px;
      padding: 8px 10px;
      border: 1px solid #ffffff24;
      border-radius: 8px;
      color: #eef1f7;
      background: #080d18;
      font: inherit;
      font-size: 12px;
    }
    .registration-action {
      display: inline-flex;
      min-height: 40px;
      align-items: center;
      justify-content: center;
      padding: 8px 12px;
      border: 1px solid #e7c56e55;
      border-radius: 8px;
      color: #f3dfa1;
      background: #e7c56e12;
      cursor: pointer;
      font-size: 11px;
      font-weight: 700;
      text-decoration: none;
    }
    .registration-action:hover { background: #e7c56e20; }
    .registration-action.secondary { border-color: #ffffff24; color: #c1cad8; background: #ffffff08; }
    .registration-action:disabled { cursor: not-allowed; opacity: .55; }
    .registration-status { min-height: 1.5em; margin: 0 0 12px; color: #a4aec0; font-size: 12px; }
    .registration-status.error { color: #ffaaa7; }
    .registration-ticket-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 245px), 1fr));
      gap: 14px;
    }
    .registration-ticket {
      position: relative;
      display: grid;
      min-width: 0;
      gap: 8px;
      padding: 22px 15px 15px;
      border: 1px solid #e7c56e35;
      border-radius: 11px;
      color: inherit;
      background: linear-gradient(145deg, #182338, #0d1421);
      cursor: pointer;
      text-align: left;
      transition: transform .16s ease, border-color .16s ease, box-shadow .16s ease;
    }
    .registration-ticket::before {
      position: absolute;
      top: -1px;
      left: 13px;
      width: 66px;
      height: 8px;
      border: 1px solid #e7c56e35;
      border-top: 0;
      border-radius: 0 0 5px 5px;
      background: #1a2639;
      content: "";
    }
    .registration-ticket:hover { transform: translateY(-2px); border-color: #e7c56e88; box-shadow: 0 12px 26px #0003; }
    .registration-ticket-number { color: var(--gold-soft); font: 750 14px/1.35 ui-monospace, Consolas, monospace; overflow-wrap: anywhere; }
    .registration-ticket-name { color: #f1f3f8; font-size: 14px; font-weight: 700; overflow-wrap: anywhere; }
    .registration-ticket-meta { color: var(--muted); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
    .registration-ticket-open { margin-top: 3px; color: #d7c58c; font-size: 10px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
    .registration-pagination { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 17px; }
    .registration-page-count { color: var(--muted); font-size: 11px; text-align: center; }
    .registration-detail-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 16px; }
    .registration-detail-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .registration-detail-card {
      min-width: 0;
      padding: clamp(16px, 3vw, 26px);
      border: 1px solid var(--line);
      border-radius: 14px;
      background: linear-gradient(145deg, #141e30ed, #0d1421f5);
      box-shadow: 0 14px 32px #0000001c;
    }
    .registration-detail-title { margin: 0 0 5px; color: var(--gold-soft); font: 750 clamp(17px, 3vw, 23px)/1.4 ui-monospace, Consolas, monospace; overflow-wrap: anywhere; }
    .registration-detail-date { margin: 0 0 20px; color: var(--muted); font-size: 12px; }
    .registration-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin: 0; }
    .registration-field { min-width: 0; padding: 12px; border: 1px solid #ffffff14; border-radius: 9px; background: #070b164d; }
    .registration-field.wide { grid-column: 1 / -1; }
    .registration-field dt { margin-bottom: 5px; color: #98a5ba; font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
    .registration-field dd { margin: 0; color: #eef1f7; font-size: 13px; line-height: 1.65; overflow-wrap: anywhere; white-space: pre-wrap; }
    .registration-attachments { display: grid; gap: 10px; margin-top: 22px; }
    .registration-attachments h3 { margin: 0; color: #e8edf5; font-size: 13px; }
    .registration-attachment { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 9px; padding: 11px; border: 1px solid #ffffff18; border-radius: 9px; background: #070b164d; }
    .registration-attachment-name { min-width: 0; color: #dce2ed; font-size: 11px; overflow-wrap: anywhere; }
    .registration-attachment-actions { display: flex; flex-wrap: wrap; gap: 7px; }
    .registration-attachment-error { color: #ffaaa7; font-size: 11px; }
    .registration-manager [hidden] { display: none !important; }
    @media (max-width: 900px) {
      .registration-filters { grid-template-columns: minmax(160px, 1fr) repeat(2, minmax(125px, .65fr)); }
    }
    @media (max-width: 760px) {
      .dashboard-page#registration { padding-top: 0; }
      .registration-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .registration-filter.search { grid-column: 1 / -1; }
      .registration-ticket-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 10px; }
      .registration-pagination { flex-wrap: wrap; }
    }
    @media (max-width: 480px) {
      .registration-filters { gap: 8px; padding: 11px; }
      .registration-action { padding-right: 9px; padding-left: 9px; }
      .registration-fields { grid-template-columns: minmax(0, 1fr); gap: 9px; }
      .registration-field.wide { grid-column: auto; }
      .registration-attachment { align-items: flex-start; }
      .registration-attachment-actions { width: 100%; }
    }
    @media print {
      body { color: #111; background: #fff; }
      .sidebar, .skip-link, .registration-intro, .registration-list-view,
      .registration-detail-head, .registration-detail-status,
      .registration-attachment-actions { display: none !important; }
      .dashboard { display: block; min-height: 0; }
      .main { display: block; min-height: 0; padding: 0; }
      .main-inner { width: 100%; margin: 0; }
      .dashboard-page#registration { display: block !important; min-height: 0; padding: 0; }
      .dashboard-page#registration > h1 { display: none; }
      .registration-detail-card { padding: 0; border: 0; color: #111; background: #fff; box-shadow: none; }
      .registration-detail-title, .registration-field dd { color: #111; }
      .registration-detail-date, .registration-field dt { color: #444; }
      .registration-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .registration-field { border-color: #bbb; background: #fff; break-inside: avoid; }
    }
    .committee-manager{display:grid;gap:16px}
    .committee-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px}
    .committee-toolbar h2{margin:0;font-size:18px;color:var(--gold-soft)}
    .committee-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}
    .committee-card{display:grid;gap:10px;padding:14px;border:1px solid var(--line);border-radius:12px;background:#101725}
    .committee-card img{width:100%;height:180px;border-radius:9px;object-fit:cover;background:#090e18}
    .committee-card h3{margin:0;font-size:15px}
    .committee-card p{margin:2px 0;color:var(--muted);font-size:12px;line-height:1.5}
    .committee-card-actions{display:flex;flex-wrap:wrap;gap:6px}
    .committee-card-actions button,.committee-form button{min-height:38px;padding:7px 10px;border:1px solid #ffffff24;border-radius:8px;color:#eaf0ff;background:#182136;cursor:pointer}
    .committee-card-actions .danger{border-color:#ff6b6b66;color:#ffb4b4}
    .committee-form{display:grid;gap:10px;padding:16px;border:1px solid var(--line);border-radius:12px;background:#101725}
    .committee-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    .committee-form label{display:grid;gap:6px;color:#cbd3e1;font-size:12px}
    .committee-form input,.committee-form textarea,.committee-form select{width:100%;padding:10px;border:1px solid #ffffff24;border-radius:8px;background:#090e19;color:#eef1f7;font:inherit}
    .committee-form textarea{min-height:76px;resize:vertical}
    .committee-photo-preview{width:120px;height:120px;border-radius:10px;object-fit:cover;background:#090e18}
    .committee-status{min-height:20px;margin:0;color:var(--gold-soft);font-size:12px}
    .committee-status.error{color:#ffb4b4}
    @media(max-width:620px){.committee-form-grid{grid-template-columns:1fr}.committee-toolbar{align-items:flex-start}}
  </style>
</head>
<body>
  <a class="skip-link" href="#main">Skip to dashboard content</a>
  <div class="dashboard">
    <aside class="sidebar" aria-label="Owner dashboard navigation">
      <div class="sidebar-top">
        <a class="brand" href="/" aria-label="Sihinayata Kotiyak public website">
          <img src="/Assets/sihinayata-kotiyak-logo.png" alt="" width="44" height="44">
          <span class="brand-copy">
            <span class="brand-name">SIHINAYATA KOTIYAK</span>
            <span class="brand-subtitle" lang="si">සිහිනයට කෝටියක්</span>
          </span>
        </a>
        <button class="sidebar-toggle" id="sidebar-toggle" type="button" aria-expanded="false" aria-controls="section-nav">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          <span id="sidebar-toggle-label">Menu</span>
        </button>
      </div>
      <p class="nav-caption">Owner menu</p>
      <nav class="section-nav" id="section-nav" aria-label="Owner dashboard sections">
        <a class="nav-link" data-section-link href="#dashboard"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg></span><span>DASHBOARD</span></a>
        <a class="nav-link" data-section-link href="#executive-committee"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="9" r="2.5"/><path d="M3 20v-2a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v2M14 14h2a4 4 0 0 1 4 4v2"/></svg></span><span>EXECUTIVE COMMITTEE</span></a>
        <a class="nav-link" data-section-link href="#registration"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20z"/><path d="M14 3.5V8h4M12 11v7M8.5 14.5h7"/></svg></span><span>REGISTRATION</span></a>
        <a class="nav-link" data-section-link href="#approvals"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 9"/></svg></span><span>APPROVALS</span></a>
        <a class="nav-link" data-section-link href="#notifications"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></span><span>NOTIFICATIONS</span></a>
        <a class="nav-link" data-section-link href="#reports-and-analytics"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7M3 20h18"/></svg></span><span>REPORTS AND ANALYTICS</span></a>
        <a class="nav-link" data-section-link href="#system-health"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.2-6 4.2 12 2.1-6H21"/></svg></span><span>SYSTEM HEALTH</span></a>
        <a class="nav-link" data-section-link href="#system-settings"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.8 1.8 0 1 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 1 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3H3.7a1.8 1.8 0 1 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 1 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 1 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3z"/></svg></span><span>SYSTEM SETTINGS</span></a>
        <a class="nav-link" data-section-link href="#application-new-registration"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h9l4 4v5M14 4v5h4"/><path d="M5 4v16h7M16.5 15v7M13 18.5h7"/></svg></span><span>APPLICATION FOR NEW REGISTRATION</span></a>
        <a class="nav-link" data-section-link href="#application-contact-executive-board"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6M8 16h4"/></svg></span><span>APPLICATION FOR CONTACT EXECUTIVE BOARD</span></a>
        <a class="nav-link" data-section-link href="#ticket-numbers"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z"/><path d="M13 8v2M13 14v2"/></svg></span><span>TICKET NUMBERS</span></a>
        <a class="nav-link" data-section-link href="#social-media"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.3 10.9 7.4-3.8M8.3 13.1l7.4 3.8"/></svg></span><span>SOCIAL MEDIA</span></a>
        <a class="nav-link" data-section-link href="#about"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span><span>ABOUT</span></a>
        <a class="nav-link" data-section-link href="#gallery"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-5 3 3 3-4 5 6"/></svg></span><span>GALLERY</span></a>
        <a class="nav-link" data-section-link href="#new-admin-co-owner"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3.5 20v-1.5A3.5 3.5 0 0 1 7 15h4a3.5 3.5 0 0 1 3.5 3.5V20M18 8v6M15 11h6"/></svg></span><span>NEW ADMIN / CO-OWNER</span></a>
      </nav>
      <div class="sidebar-bottom">
        <div class="owner-status">
          <span class="owner-dot" aria-hidden="true"></span>
          <span class="owner-copy"><strong>Authenticated Owner</strong><span>Protected workspace</span></span>
        </div>
        <button class="logout" id="logout" type="button">Sign out</button>
        <p class="logout-status" id="logout-status" role="status" aria-live="polite"></p>
      </div>
    </aside>
    <main class="main" id="main">
      <div class="main-inner" aria-label="Dashboard pages">
        <section class="dashboard-page dashboard-overview" data-dashboard-page id="dashboard" aria-labelledby="page-dashboard">
          <h1 id="page-dashboard">DASHBOARD</h1>
          <section class="dash-block" aria-labelledby="dashboard-statistics-title">
            <div class="dash-heading">
              <div><h2 id="dashboard-statistics-title">Key Statistics</h2><p>Verified totals from the platform’s server-side records.</p></div>
              <span class="dash-state">Sources unavailable</span>
            </div>
            <div class="dash-stat-grid">
              <article class="dash-card dash-stat">
                <div class="dash-stat-top"><span class="dash-stat-label">TOTAL ADMIN</span><span class="dash-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3.5 20v-1.5A3.5 3.5 0 0 1 7 15h4a3.5 3.5 0 0 1 3.5 3.5V20M17 8h4M19 6v4"/></svg></span></div>
                <strong class="dash-stat-value">Unavailable</strong><span class="dash-stat-note">No server-side administrator directory</span>
              </article>
              <article class="dash-card dash-stat">
                <div class="dash-stat-top"><span class="dash-stat-label">TOTAL CO-OWNERS</span><span class="dash-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20v-1.5A3.5 3.5 0 0 1 6 15h4a3.5 3.5 0 0 1 3.5 3.5V20M14 15.5h2.5a3 3 0 0 1 3 3V20"/></svg></span></div>
                <strong class="dash-stat-value">Unavailable</strong><span class="dash-stat-note">No co-owner account source</span>
              </article>
              <article class="dash-card dash-stat">
                <div class="dash-stat-top"><span class="dash-stat-label">TOTAL QUIZZES</span><span class="dash-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v17H7.5A2.5 2.5 0 0 0 5 21.5z"/><path d="M5 4.5v17M9 7h7M9 11h7M9 15h4"/></svg></span></div>
                <strong class="dash-stat-value">Unavailable</strong><span class="dash-stat-note">No server-side quiz records</span>
              </article>
              <article class="dash-card dash-stat">
                <div class="dash-stat-top"><span class="dash-stat-label">TOTAL REGISTRATIONS</span><span class="dash-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20z"/><path d="M14 3.5V8h4M12 11v7M8.5 14.5h7"/></svg></span></div>
                <strong class="dash-stat-value">Unavailable</strong><span class="dash-stat-note">Registrations are not stored server-side</span>
              </article>
              <article class="dash-card dash-stat">
                <div class="dash-stat-top"><span class="dash-stat-label">TOTAL REQUESTS</span><span class="dash-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h9l5 5v11H5z"/><path d="M14 4v5h5M8 13h8M8 17h6"/></svg></span></div>
                <strong class="dash-stat-value">Unavailable</strong><span class="dash-stat-note">No request records or API</span>
              </article>
              <article class="dash-card dash-stat">
                <div class="dash-stat-top"><span class="dash-stat-label">TOTAL APPROVALS</span><span class="dash-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 9"/></svg></span></div>
                <strong class="dash-stat-value">Unavailable</strong><span class="dash-stat-note">No approval workflow or records</span>
              </article>
            </div>
          </section>

          <section class="dash-block" aria-labelledby="dashboard-registration-title">
            <div class="dash-heading">
              <div><h2 id="dashboard-registration-title">Registration Analytics</h2><p>Registration activity over daily, weekly, and monthly periods.</p></div>
              <span class="dash-state">Not connected</span>
            </div>
            <article class="dash-card dash-panel">
              <div class="dash-panel-head"><div><h3>Registration trends</h3><p>Trend counts and time-series data require a verified registration feed.</p></div></div>
              <div class="dash-periods">
                <div class="dash-period"><span>Daily Registrations</span><strong>Unavailable</strong></div>
                <div class="dash-period"><span>Weekly Registrations</span><strong>Unavailable</strong></div>
                <div class="dash-period"><span>Monthly Registrations</span><strong>Unavailable</strong></div>
              </div>
              <div class="dash-chart-empty" role="status"><span>Registration analytics are unavailable because registration records are stored in individual browsers, not a shared server-side source.</span></div>
            </article>
          </section>

          <section class="dash-block" aria-labelledby="dashboard-quiz-title">
            <div class="dash-heading">
              <div><h2 id="dashboard-quiz-title">Quiz Analytics</h2><p>Quiz totals by verified schedule and completion status.</p></div>
              <span class="dash-state">Not connected</span>
            </div>
            <div class="dash-status-grid">
              <article class="dash-card dash-status-card">
                <div class="dash-status-top"><h3>Upcoming Quizzes</h3><span class="dash-status-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 10h17M8 14h3"/></svg></span></div>
                <strong class="dash-status-value">Unavailable</strong><span class="dash-status-note">No server-side quiz schedule</span>
              </article>
              <article class="dash-card dash-status-card">
                <div class="dash-status-top"><h3>Ongoing Quizzes</h3><span class="dash-status-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span></div>
                <strong class="dash-status-value">Unavailable</strong><span class="dash-status-note">No verified quiz status records</span>
              </article>
              <article class="dash-card dash-status-card">
                <div class="dash-status-top"><h3>Completed Quizzes</h3><span class="dash-status-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8M9 3h6v4H9z"/><path d="M6 5H4v16h16V5h-2M8 13l2.5 2.5L16 10"/></svg></span></div>
                <strong class="dash-status-value">Unavailable</strong><span class="dash-status-note">No server-side quiz results</span>
              </article>
            </div>
          </section>

          <section class="dash-block" aria-labelledby="dashboard-activities-title">
            <div class="dash-heading">
              <div><h2 id="dashboard-activities-title">Recent Activities</h2><p>Latest registrations and recent quiz activity.</p></div>
            </div>
            <div class="dash-two-col">
              <article class="dash-card dash-panel">
                <div class="dash-panel-head"><div><h3>Latest Registrations</h3><p>Most recent registration activity</p></div><span class="dash-state">Unavailable</span></div>
                <div class="dash-empty" role="status"><span class="dash-empty-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20z"/><path d="M14 3.5V8h4"/></svg></span><strong>No shared registration activity</strong><span>No server-side records with trusted timestamps are available to display.</span></div>
              </article>
              <article class="dash-card dash-panel">
                <div class="dash-panel-head"><div><h3>Recent Quiz Activities</h3><p>Latest quiz participation and results</p></div><span class="dash-state">Unavailable</span></div>
                <div class="dash-empty" role="status"><span class="dash-empty-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v17H7.5A2.5 2.5 0 0 0 5 21.5z"/><path d="M5 4.5v17M9 8h7"/></svg></span><strong>No quiz activity source</strong><span>Quiz participation and activity timestamps are not stored server-side.</span></div>
              </article>
            </div>
          </section>

          <section class="dash-block" aria-labelledby="dashboard-alerts-title">
            <div class="dash-heading">
              <div><h2 id="dashboard-alerts-title">Notifications &amp; Alerts</h2><p>Important notifications and items awaiting review.</p></div>
            </div>
            <div class="dash-two-col">
              <article class="dash-card dash-panel">
                <div class="dash-panel-head"><div><h3>Important Notifications</h3><p>System and account notifications</p></div><span class="dash-state">Unavailable</span></div>
                <div class="dash-empty" role="status"><span class="dash-empty-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></span><strong>No notification source</strong><span>The application has no server-side notification feed.</span></div>
              </article>
              <article class="dash-card dash-panel">
                <div class="dash-panel-head"><div><h3>Pending Items</h3><p>Requests and records awaiting approval</p></div><span class="dash-state">Unavailable</span></div>
                <div class="dash-empty" role="status"><span class="dash-empty-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><strong>No pending-item source</strong><span>No server-side request or approval queue exists.</span></div>
              </article>
            </div>
          </section>
        </section>
        <section class="dashboard-page" data-dashboard-page id="executive-committee" aria-labelledby="page-executive-committee" hidden>
          <h1 id="page-executive-committee" lang="si">සිහිනයට කෝටියක් විධායක මණ්ඩලය</h1>
          <div class="committee-manager">
            <div class="committee-toolbar"><h2>Member Management</h2><button class="committee-card-actions" id="committee-add" type="button">Add Member</button></div>
            <p class="committee-status" id="committee-status" role="status" aria-live="polite">Loading members…</p>
            <form class="committee-form" id="committee-form" hidden>
              <input id="committee-id" type="hidden">
              <div class="committee-form-grid">
                <label>Full name<input id="committee-name" maxlength="200" required></label>
                <label>Position / designation<input id="committee-position" maxlength="200" required></label>
                <label>Display order<input id="committee-order" type="number" min="0" max="100000" value="0"></label>
                <label>Status<select id="committee-active"><option value="true">Active</option><option value="false">Inactive</option></select></label>
              </div>
              <label>Short description<textarea id="committee-description" maxlength="1000"></textarea></label>
              <label>Photograph<input id="committee-photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
              <img class="committee-photo-preview" id="committee-preview" alt="Selected member photograph preview" hidden>
              <div class="committee-card-actions"><button type="button" id="committee-remove-photo">Remove photograph</button><button type="submit" id="committee-save">Save member</button><button type="button" id="committee-cancel">Cancel</button></div>
            </form>
            <div class="committee-grid" id="committee-grid"></div>
          </div>
        </section>
        <section class="dashboard-page" data-dashboard-page id="users-management" aria-labelledby="page-users-management" hidden>
          <h1 id="page-users-management">USERS MANAGEMENT</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="quiz-management" aria-labelledby="page-quiz-management" hidden>
          <h1 id="page-quiz-management">QUIZ MANAGEMENT</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="registration" aria-labelledby="page-registration" hidden>
          <h1 id="page-registration">REGISTRATION</h1>
          <div class="registration-manager" id="registration-manager">
            <p class="registration-intro">Search and review submitted registrations. Applicant details and uploaded files are restricted to this Owner Dashboard.</p>
            <div class="registration-list-view" id="registration-list-view">
              <form class="registration-filters" id="registration-filters">
                <label class="registration-filter search">Search tickets, applicant names, or phone numbers
                  <input id="registration-search" type="search" maxlength="100" autocomplete="off">
                </label>
                <label class="registration-filter">From date
                  <input id="registration-from" type="date">
                </label>
                <label class="registration-filter">To date
                  <input id="registration-to" type="date">
                </label>
                <button class="registration-action" type="submit">Search</button>
                <button class="registration-action secondary" id="registration-clear" type="button">Clear</button>
              </form>
              <p class="registration-status" id="registration-list-status" role="status" aria-live="polite">Loading registrations…</p>
              <div class="registration-ticket-grid" id="registration-ticket-grid"></div>
              <div class="registration-pagination" id="registration-pagination" hidden>
                <button class="registration-action secondary" id="registration-previous" type="button">Previous</button>
                <span class="registration-page-count" id="registration-page-count"></span>
                <button class="registration-action secondary" id="registration-next" type="button">Next</button>
              </div>
            </div>
            <section class="registration-detail-view" id="registration-detail-view" aria-label="Registration details" hidden>
              <div class="registration-detail-head">
                <button class="registration-action secondary" id="registration-return" type="button">Return to Registration List</button>
                <div class="registration-detail-actions">
                  <button class="registration-action secondary" id="registration-copy" type="button">Copy Ticket Number</button>
                  <button class="registration-action" id="registration-print" type="button">Print Registration Details</button>
                </div>
              </div>
              <p class="registration-status" id="registration-detail-status" role="status" aria-live="polite"></p>
              <div class="registration-detail-card" id="registration-detail-content"></div>
            </section>
          </div>
        </section>
        <section class="dashboard-page" data-dashboard-page id="approvals" aria-labelledby="page-approvals" hidden>
          <h1 id="page-approvals">APPROVALS</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="notifications" aria-labelledby="page-notifications" hidden>
          <h1 id="page-notifications">NOTIFICATIONS</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="reports-and-analytics" aria-labelledby="page-reports-and-analytics" hidden>
          <h1 id="page-reports-and-analytics">REPORTS AND ANALYTICS</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="system-health" aria-labelledby="page-system-health" hidden>
          <h1 id="page-system-health">SYSTEM HEALTH</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="system-settings" aria-labelledby="page-system-settings" hidden>
          <h1 id="page-system-settings">SYSTEM SETTINGS</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="application-new-registration" aria-labelledby="page-application-new-registration" hidden>
          <h1 id="page-application-new-registration">APPLICATION FOR NEW REGISTRATION</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="application-contact-executive-board" aria-labelledby="page-application-contact-executive-board" hidden>
          <h1 id="page-application-contact-executive-board">APPLICATION FOR CONTACT EXECUTIVE BOARD</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="ticket-numbers" aria-labelledby="page-ticket-numbers" hidden>
          <h1 id="page-ticket-numbers">TICKET NUMBERS</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="social-media" aria-labelledby="page-social-media" hidden>
          <h1 id="page-social-media">SOCIAL MEDIA</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="about" aria-labelledby="page-about" hidden>
          <h1 id="page-about">ABOUT</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="gallery" aria-labelledby="page-gallery" hidden>
          <h1 id="page-gallery">GALLERY</h1>
        </section>
        <section class="dashboard-page" data-dashboard-page id="new-admin-co-owner" aria-labelledby="page-new-admin-co-owner" hidden>
          <h1 id="page-new-admin-co-owner">NEW ADMIN / CO-OWNER</h1>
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
      "default-src 'none'; img-src 'self' data: https:; style-src 'unsafe-inline'; script-src 'self' 'nonce-" +
      nonce + "'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    res.end(html);
  } catch (error) {
    console.error('Admin dashboard service unavailable.');
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('The secure admin service is temporarily unavailable.');
  }
};
