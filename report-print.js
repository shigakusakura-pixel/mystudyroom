(() => {
  'use strict';

  const pageHostId = 'report-print-pages';
  let loadedLogo;

  function clone(block) {
    const copy = block.cloneNode(true);
    copy.removeAttribute('id');
    copy.querySelectorAll('.noPrint, button, details').forEach(element => element.remove());
    return copy;
  }

  function make(tag, className = '', content = '') {
    const element = document.createElement(tag);
    element.className = className;
    if (content) element.textContent = content;
    return element;
  }

  function paginator(host, student) {
    const ruler = host.appendChild(make('div', 'rprint-ruler'));
    const limit = ruler.getBoundingClientRect().height;
    ruler.remove();
    if (limit < 900 || limit > 1100) throw new Error('印刷用のページ寸法を取得できません。');
    let page, pageContent, rowNumber = 0;

    function nextPage() {
      const first = !page;
      page = host.appendChild(make('article', 'rprint-page'));
      if (!first) {
        const header = page.appendChild(make('header', 'rprint-running-head'));
        const line = student?.querySelector('b');
        header.appendChild(make('b', '', '学習報告書'));
        if (line) header.appendChild(make('span', '', line.textContent));
      }
      pageContent = page.appendChild(make('div', 'rprint-content'));
    }

    function fits() {
      return page.getBoundingClientRect().height <= limit;
    }

    function block(content) {
      const hadContent = pageContent.childElementCount > 0;
      pageContent.appendChild(content);
      if (!fits() && hadContent) {
        nextPage();
        pageContent.appendChild(content);
        return true;
      }
      return false;
    }

    function columns(table, tests) {
      const widths = tests
        ? table.tHead.rows[0].cells.length === 7 ? [14, 8, 29, 14, 10, 11, 14] : [15, 9, 36, 15, 12, 13]
        : [16, 42, 18, 24];
      const group = make('colgroup');
      for (const width of widths) {
        const column = group.appendChild(make('col'));
        column.style.width = width + '%';
      }
      return group;
    }

    function table(source, caption, firstBlocks, tests) {
      const rows = Array.from(source.tBodies).flatMap(body => Array.from(body.rows));
      if (!rows.length) return;
      let section, body, first = true;

      function start() {
        section = pageContent.appendChild(make('section', 'rprint-table-section'));
        section.dataset.reportSection = tests ? 'tests' : 'practice';
        if (first) for (const part of firstBlocks) section.appendChild(clone(part));
        section.appendChild(make('h4', 'rprint-table-title', caption + (first ? '' : '（続き）')));
        const target = section.appendChild(make('table', tests ? 'rprint-tests' : 'rprint-practice'));
        target.append(columns(source, tests), source.tHead.cloneNode(true));
        body = target.createTBody();
      }

      start();
      for (const sourceRow of rows) {
        const row = sourceRow.cloneNode(true);
        row.dataset.printRow = String(++rowNumber);
        const title = row.cells[tests ? 2 : 1];
        if (title) title.classList.add('rprint-title-cell');
        body.append(row);
        if (fits()) continue;

        row.remove();
        const empty = body.rows.length === 0;
        if (empty && pageContent.childElementCount === 1) {
          // An exceptionally tall single row still belongs in the document.
          body.append(row);
          continue;
        }
        if (empty) section.remove();
        else first = false;
        nextPage();
        start();
        body.append(row);
      }
    }

    nextPage();
    return {block, table};
  }

  function addPrintBands(host) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const selectors = '.reportHeading, .studentline, .rprint-running-head, h3, h4, thead th';
    for (const heading of host.querySelectorAll(selectors)) {
      const graphic = document.createElementNS(svgNS, 'svg');
      graphic.setAttribute('class', 'rprint-band');
      graphic.setAttribute('viewBox', '0 0 100 100');
      graphic.setAttribute('preserveAspectRatio', 'none');
      graphic.setAttribute('aria-hidden', 'true');
      graphic.setAttribute('focusable', 'false');
      const fill = document.createElementNS(svgNS, 'rect');
      fill.setAttribute('width', '100');
      fill.setAttribute('height', '100');
      fill.setAttribute('fill', 'currentColor');
      graphic.append(fill);
      if (heading.classList.contains('reportHeading')) {
        graphic.insertAdjacentHTML('afterbegin', `<defs>
          <filter id="rprint-logo-outline" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
            <feMorphology in="SourceAlpha" operator="dilate" radius=".7" result="outline"/>
            <feFlood flood-color="#fff" flood-opacity=".86" result="white"/>
            <feComposite in="white" in2="outline" operator="in" result="border"/>
            <feMerge><feMergeNode in="border"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>`);
      }
      heading.classList.add('rprint-banded');
      heading.prepend(graphic);
    }
  }

  function printReport() {
    const original = document.querySelector('#view .reportSet.bySheet > .sheetCover');
    let host = document.getElementById(pageHostId);
    if (!original) {
      document.body.classList.remove('rprint-ready');
      host?.replaceChildren();
      return false;
    }
    if (!host) {
      host = document.body.appendChild(make('div', 'rprint-layout'));
      host.id = pageHostId;
      host.setAttribute('aria-hidden', 'true');
      host.inert = true;
    }
    host.replaceChildren();
    host.classList.add('rprint-measuring');

    try {
      const student = original.querySelector('.studentline');
      const pages = paginator(host, student);
      const cover = make('header', 'rprint-cover');
      for (const selector of ['.reportHeading', '.studentline']) {
        const element = original.querySelector(selector);
        if (element) cover.appendChild(clone(element));
      }
      const logo = cover.querySelector('.reportHeading img');
      loadedLogo ||= document.getElementById('rprint-source-logo');
      if (logo && loadedLogo) {
        loadedLogo.hidden = false;
        logo.replaceWith(loadedLogo);
      }
      pages.block(cover);

      let heading;
      const closing = make('section', 'rprint-closing');
      for (const element of original.children) {
        if (element.matches('.sheetSection')) {
          heading = element;
          continue;
        }
        if (element.matches('#studyReport, .commentBlock, footer')) {
          const part = clone(element);
          if (element.matches('#studyReport')) {
            part.dataset.reportSection = 'study';
            part.querySelector('h3')?.classList.add('rprint-major');
          }
          if (element.matches('.commentBlock')) {
            part.dataset.reportSection = 'comments';
            if (!closing.querySelector('.commentBlock')) part.querySelector('h3')?.classList.add('rprint-major');
          }
          closing.appendChild(part);
          continue;
        }
        if (!element.matches('.sheetBlock')) continue;

        const overview = element.querySelector(':scope > .sheetOverview');
        const recordList = element.querySelector(':scope > .printRecords');
        const lead = heading ? [heading] : [];
        heading = null;
        if (overview) {
          const summary = make('section', 'rprint-overview');
          summary.dataset.reportSection = 'tests';
          for (const part of [...lead, overview]) summary.appendChild(clone(part));
          pages.block(summary);

          const name = overview.querySelector('h3')?.textContent;
          const plot = element.querySelector(':scope > .printCurve');
          if (plot) {
            const chart = make('section', 'rprint-chart');
            chart.dataset.reportSection = 'tests';
            chart.appendChild(clone(plot));
            if (pages.block(chart)) {
              chart.prepend(make('h4', 'rprint-table-title', [name, '得点推移'].filter(Boolean).join('　')));
            }
          }
          const sourceTable = recordList?.querySelector('table');
          if (sourceTable) pages.table(sourceTable, [name, 'テスト結果一覧'].filter(Boolean).join('　'), [], true);
        } else {
          lead.push(...element.querySelectorAll(':scope > h3, :scope > p'));
          const groups = [...(recordList?.querySelectorAll(':scope > .printGroup') || [])];
          if (!groups.length) {
            const summary = make('section', 'rprint-overview');
            summary.dataset.reportSection = 'practice';
            for (const part of [...lead, ...element.querySelectorAll(':scope > .unitMeter')]) {
              summary.appendChild(clone(part));
            }
            pages.block(summary);
          }
          groups.forEach((group, index) => {
            const sourceTable = group.querySelector('table');
            if (!sourceTable) return;
            const context = [...(index === 0 ? lead : [])];
            const book = group.querySelector('.unitMeter');
            if (book) context.push(book);
            const name = book?.querySelector('b')?.textContent;
            pages.table(sourceTable, [name, 'プリント演習の記録'].filter(Boolean).join('　'), context, false);
          });
        }
      }
      if (closing.childElementCount) pages.block(closing);

      for (const page of host.querySelectorAll('.rprint-page')) {
        const header = page.querySelector(':scope > .rprint-running-head');
        const firstSection = page.querySelector('.rprint-content [data-report-section]');
        if (header && firstSection) header.dataset.reportSection = firstSection.dataset.reportSection;
      }
      addPrintBands(host);
      document.body.classList.add('rprint-ready');
      return true;
    } catch (error) {
      host.replaceChildren();
      document.body.classList.remove('rprint-ready');
      console.error('学習報告書の印刷用レイアウトを準備できませんでした。', error);
      return false;
    } finally {
      host.classList.remove('rprint-measuring');
    }
  }

  window.addEventListener('beforeprint', printReport);
})();
