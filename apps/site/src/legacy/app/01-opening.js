/* Theory Space: the map, the lessons, exercises, asking, reading lists, notes and progress.
   Content lives beside this file: lessons.html (one <template> per idea) and data.json.
   Everything is fetched once at start, so a long session never needs the network again. */
(function () {
  "use strict";
  const TS = window.TS, h = TS.h;
  const $main = document.getElementById("main");
  const NS = "http://www.w3.org/2000/svg";
  const S = (tag, attrs, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs || {}) if (attrs[k] != null && attrs[k] !== false) el.setAttribute(k, attrs[k]);
    for (const kid of kids.flat()) if (kid != null) el.append(kid);
    return el;
  };

