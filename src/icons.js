const paths={
  focus:'M9 3H4a1 1 0 0 0-1 1v5m12-6h5a1 1 0 0 1 1 1v5M3 15v5a1 1 0 0 0 1 1h5m12-6v5a1 1 0 0 1-1 1h-5 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  flag:'M5 22V3m0 1c6-5 8 4 15 0v10c-6 4-9-5-15 0',
  chart:'M4 20V11M11 20V4m7 16v-6',
  gear:'M10 2h4l.6 2.5L17 6l2.5-.6 2 3.4-1.9 1.8v2.8l1.9 1.8-2 3.4L17 18l-2.4 1.5L14 22h-4l-.6-2.5L7 18l-2.5.6-2-3.4 1.9-1.8v-2.8L2.5 8.8l2-3.4L7 6l2.4-1.5L10 2z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  upload:'M4 15v5h16v-5M12 16V3m-5 5 5-5 5 5',
  download:'M4 15v5h16v-5M12 3v13m-5-5 5 5 5-5',
  video:'M5 5h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M16 10l6-4v12l-6-4',
  play:'M6 3.5 20 12 6 20.5z',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  pipette:'M14 5l4-3 4 4-4 4m-7-4 7 7m-6-6L3 16v5h5l9-9',
  replay:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 8v5l3 2',
  photo:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  pulse:'M2 12h5l3-9 4 18 3-9h5',
  tune:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v4m0 12v4M2 12h4m12 0h4',
  path:'M2 19Q10-10 21 15M21 10v5h-5M3 21h2m4 0h2m4 0h2m4 0h1'
}
export function icons(){
  document.querySelectorAll('[data-icon]').forEach(i=>{
    i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i.dataset.icon]+'"/></svg>'
  })
}
