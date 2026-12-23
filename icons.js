'use strict'
const glyphs={
 networks:'M4 21V4h10v17M14 10h6v11M2 21h20M8 8h2m-2 4h2m-2 4h2m7-2h.3m-.3 3h.3',
 spark:'M11 3 13.5 9.6 20 12 13.5 14.4 11 21 8.6 14.4 2 12 8.6 9.6z M19.5 2v5M17 4.5h5',
 sort:'M7 3v18L3 17M17 21V3l4 4',

 family:'M15 21v-2a6.5 5 0 0 0-13 0v2M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4.4a3.5 3.5 0 0 1 0 6.4M22 21v-2a5.8 5 0 0 0-4.5-4.9',
 search:'M20.5 20.5 16 16M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 gps:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v4m0 14v4M1 12h4m14 0h4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15',
 list:'M4 6h.1M9 6h11M4 12h.1M9 12h11M4 18h.1M9 18h11',
 split:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M12 4v16M15 9h3m-3 4h3',
 phone:'M6 3H4C2 3 2 5 3 9c2 6 6 10 12 12 4 1 6 1 6-1v-4l-5-2-2 2c-3-1-5-3-6-6l2-2-2-5Z',
 heart:'M12 21C9 18 2 14 2 8.5a5 5 0 0 1 10-1 5 5 0 0 1 10 1C22 14 15 18 12 21Z',
 compare:'M3 5h7v14H3zM14 5h7v14h-7z',
 bell:'M18.5 9c0-4-2.7-6.5-6.5-6.5S5.5 5 5.5 9c0 5-2.5 6-2.5 8h18c0-2-2.5-3-2.5-8M10 20a2.2 2.2 0 0 0 4 0',
 info:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 11v6M12 7v.3',
 share:'M8 11l8-5M8 13l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 settings:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 refresh:'M20 10a8 8 0 1 0 0 5M20 4v6h-6',left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',
 moon:'M21 14a9.5 9.5 0 0 1-11-11 9.5 9.5 0 1 0 11 11Z',
 down:'m6 9 6 6 6-6', close:'m6 6 12 12M18 6 6 18', plus:'M5 12h14M12 5v14',
 check:'m4 12 5 5 11-11',more:'M4 6h16M4 12h16M4 18h16',
 nav:'M3 11 21 3l-8 18-2-8-8-2Z',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 copy:'M8 8h12v13H8zM15 4H4v12',install:'M12 2v12M7 9l5 5 5-5M4 15v5h16v-5',
 baby:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 11v.5m6-.5v.5M9 15q3 3 6 0M13 3q-4 3 0 4',
 verified:'M12 2q4 3 8 3v6q0 7-8 11-8-4-8-11V5q4 0 8-3m-3 10 2 2 4-5',
 clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 7v5l3 2',
 book:'M4 4h16v13H9l-5 4zM8 9h8M8 13h5',
 calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-14 5h3',
 ext:'M14 4h6v6m0-6-9 9m-1-8H4v15h15v-6'
}
const icon=n=>'<svg class="i i-'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[n]+'"/></svg>'
