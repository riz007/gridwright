---
layout: home

hero:
  name: gridwright
  text: A data grid that keyboard and screen-reader users can actually use
  tagline: Headless, virtualized React hooks. A million rows, one tab stop, and focus that survives scrolling.
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Why gridwright?
      link: /guide/introduction
    - theme: alt
      text: GitHub
      link: https://github.com/riz007/gridwright

features:
  - title: Focus is never lost
    details: The focused cell stays mounted however far you scroll, so focus never falls back to the page body. Most virtualized grids lose it.
  - title: Counts that tell the truth
    details: aria-rowcount, aria-rowindex and aria-colindex describe the whole grid, not the forty rows that happen to be rendered.
  - title: Spreadsheet keyboard
    details: The WAI-ARIA grid keyboard map, plus Excel-style Ctrl+arrow jumps and Shift+arrow range selection.
  - title: Copy and paste that round-trips
    details: TSV and HTML out, a real TSV parser in. Tabs and newlines inside cells survive Excel and Google Sheets.
  - title: Headless
    details: Prop getters and plain DOM. Your markup, your CSS, no styles to override.
  - title: Small
    details: 4.2 kB core with no dependencies, plus 1.7 kB of React bindings, minified and compressed.
---

## Try it

A hundred thousand rows. Click a cell, then use the arrow keys, Page Down,
Ctrl+End, Shift+arrows, or copy a range into a spreadsheet and paste it back.
Scroll far away with the mouse and press an arrow key: focus is still where
you left it.

<GridDemo :rows="100000" />
