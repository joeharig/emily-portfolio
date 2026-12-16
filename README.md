# Emily Andresen portfolio

Static site for [emilyandresen.com](https://emilyandresen.com/). The landing page opens two flipbooks, one for landscape architecture and one for graphic design. Netlify builds it and publishes `_site`.

The flipbooks show WebP page images rendered at build time from the PDFs in `pdf/`. The PDFs stay available as downloads. `js/flipbook.min.js` is the viewer; it still needs jQuery.

```bash
npm ci
npm run build    # writes _site/
npm run check    # HTML structure and local links, no install required
```

`npm run check` is what CI runs. It does not render the PDFs.

The page-turn sound is `mp3/turnPage.mp3` (CC0, see `mp3/SOURCE.txt`). The flipbook requests it as `/mp3/turnPage.mp3`.
