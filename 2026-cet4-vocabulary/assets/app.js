(function () {
  'use strict';

  var data = window.VOCAB_DATA;
  if (!data || !Array.isArray(data.words)) return;

  var words = data.words;
  var stats = data.stats;
  var wordList = document.getElementById('wordList');
  var emptyState = document.getElementById('emptyState');
  var resultCount = document.getElementById('resultCount');
  var searchInput = document.getElementById('searchInput');
  var setFilter = document.getElementById('setFilter');
  var sectionFilter = document.getElementById('sectionFilter');
  var priorityFilter = document.getElementById('priorityFilter');
  var repeatOnly = document.getElementById('repeatOnly');
  var sortOrder = document.getElementById('sortOrder');
  var currentWords = [];

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalize(value) {
    return String(value == null ? '' : value)
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  var priorityClass = {
    '核心常考': 'core',
    '进阶生词': 'advanced',
    '熟词僻义': 'polysemy'
  };

  var searchIndex = new Map();
  words.forEach(function (word) {
    var occurrenceText = word.occurrences.map(function (occ) {
      return [occ.source, occ.sourceType, occ.collocation, occ.example, occ.exampleCn, occ.note].join(' ');
    }).join(' ');
    searchIndex.set(word.id, normalize([
      word.headword, word.ipa, word.pos, word.meaning, word.priority,
      word.sections.join(' '), word.family.join(' '), occurrenceText
    ].join(' ')));
  });

  function setBadges(word) {
    return word.sets.map(function (setNo) {
      return '<span class="badge set">第' + setNo + '套</span>';
    }).join('');
  }

  function sectionBadges(word) {
    return word.sections.map(function (section) {
      return '<span class="badge core">' + escapeHtml(section) + '</span>';
    }).join('');
  }

  function renderRepeated() {
    var repeated = words.filter(function (word) { return word.repeated; }).slice();
    repeated.sort(function (a, b) {
      return b.sets.length - a.sets.length || a.headword.localeCompare(b.headword, 'en');
    });
    document.getElementById('repeatedGrid').innerHTML = repeated.map(function (word) {
      var occ = word.occurrences[0];
      var setText = word.sets.map(function (n) { return '第' + n + '套'; }).join(' · ');
      return '<button type="button" class="repeat-card" data-lookup="' + escapeHtml(word.headword) + '" aria-label="查看' + escapeHtml(word.headword) + '的详细讲解">' +
        '<span class="repeat-word"><span>' + escapeHtml(word.headword) + '</span><span class="badge repeat">' + word.sets.length + '套复现</span></span>' +
        '<p class="meaning">' + escapeHtml(word.meaning) + '</p>' +
        '<p class="usage">' + escapeHtml(setText) + (occ.collocation ? ' · ' + escapeHtml(occ.collocation) : '') + '</p>' +
      '</button>';
    }).join('');
  }

  function occurrenceHtml(occ) {
    var collocation = occ.collocation
      ? '<div class="primary-collocation">真题搭配：<span>' + escapeHtml(occ.collocation) + '</span></div>'
      : '';
    return '<div class="occurrence">' +
      '<div class="source-line"><b>' + escapeHtml(occ.source) + '</b> · ' + escapeHtml(occ.sourceType) + ' · PDF p.' + occ.page + '</div>' +
      collocation +
      '<p class="example-en">' + escapeHtml(occ.example) + '</p>' +
      '<p class="example-cn">' + escapeHtml(occ.exampleCn) + '</p>' +
      '<div class="usage-note"><b>用法：</b>' + escapeHtml(occ.note) + '</div>' +
    '</div>';
  }

  function wordCardHtml(word) {
    var primary = word.occurrences[0];
    var ipa = word.ipa ? '<span class="ipa">' + escapeHtml(word.ipa) + '</span>' : '';
    var family = word.family.length
      ? '<div class="family">词族 / 相关词形：<span>' + escapeHtml(word.family.join(' · ')) + '</span></div>'
      : '';
    var primaryCollocation = primary.collocation
      ? '<div class="primary-collocation">核心搭配：<span>' + escapeHtml(primary.collocation) + '</span></div>'
      : '';
    var repeatBadge = word.repeated ? '<span class="badge repeat">跨套复现</span>' : '';
    return '<article class="word-card' + (word.repeated ? ' repeated-word' : '') + '" id="' + word.id + '">' +
      '<div class="word-head">' +
        '<div class="word-title"><h4>' + escapeHtml(word.headword) + ipa + '<span class="pos">' + escapeHtml(word.pos) + '</span></h4></div>' +
        '<div class="badges">' + repeatBadge + '<span class="badge ' + priorityClass[word.priority] + '">' + escapeHtml(word.priority) + '</span>' + setBadges(word) + sectionBadges(word) + '</div>' +
      '</div>' +
      '<p class="meaning-line"><strong>' + escapeHtml(word.meaning) + '</strong></p>' +
      primaryCollocation +
      '<details><summary>例句与用法 · ' + word.occurrences.length + '处来源</summary>' +
        word.occurrences.map(occurrenceHtml).join('') + family +
      '</details>' +
    '</article>';
  }

  function applyFilters() {
    var query = normalize(searchInput.value);
    var queryParts = query.split(' ').filter(Boolean);
    var selectedSet = setFilter.value;
    var selectedSection = sectionFilter.value;
    var selectedPriority = priorityFilter.value;

    currentWords = words.filter(function (word) {
      if (selectedSet !== 'all' && word.sets.indexOf(Number(selectedSet)) === -1) return false;
      if (selectedSection !== 'all' && word.sections.indexOf(selectedSection) === -1) return false;
      if (selectedPriority !== 'all' && word.priority !== selectedPriority) return false;
      if (repeatOnly.checked && !word.repeated) return false;
      var haystack = searchIndex.get(word.id);
      return queryParts.every(function (part) { return haystack.indexOf(part) !== -1; });
    });

    var order = sortOrder.value;
    var priorityRank = { '核心常考': 0, '熟词僻义': 1, '进阶生词': 2 };
    currentWords.sort(function (a, b) {
      if (order === 'recommended') {
        return Number(b.repeated) - Number(a.repeated) ||
          priorityRank[a.priority] - priorityRank[b.priority] ||
          a.headword.localeCompare(b.headword, 'en');
      }
      if (order === 'source') {
        return Math.min.apply(null, a.sets) - Math.min.apply(null, b.sets) ||
          Math.min.apply(null, a.occurrences.map(function (o) { return o.page; })) - Math.min.apply(null, b.occurrences.map(function (o) { return o.page; })) ||
          a.headword.localeCompare(b.headword, 'en');
      }
      return a.headword.localeCompare(b.headword, 'en');
    });

    wordList.innerHTML = currentWords.map(wordCardHtml).join('');
    emptyState.style.display = currentWords.length ? 'none' : 'block';
    var core = currentWords.filter(function (w) { return w.priority === '核心常考'; }).length;
    var advanced = currentWords.filter(function (w) { return w.priority === '进阶生词'; }).length;
    var polysemy = currentWords.filter(function (w) { return w.priority === '熟词僻义'; }).length;
    resultCount.textContent = '显示 ' + currentWords.length + ' / ' + stats.words + ' 个词条｜核心 ' + core + ' · 进阶 ' + advanced + ' · 熟词僻义 ' + polysemy;
  }

  function resetFilters() {
    searchInput.value = '';
    setFilter.value = 'all';
    sectionFilter.value = 'all';
    priorityFilter.value = 'all';
    repeatOnly.checked = false;
    sortOrder.value = 'alpha';
    applyFilters();
  }

  function lookupWord(headword) {
    resetFilters();
    searchInput.value = headword;
    applyFilters();
    var target = words.find(function (word) { return normalize(word.headword) === normalize(headword); });
    document.getElementById('library').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (target) {
      window.setTimeout(function () {
        var card = document.getElementById(target.id);
        if (!card) return;
        var details = card.querySelector('details');
        if (details) details.open = true;
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 420);
    }
  }

  function printCurrent() {
    window.print();
  }

  document.getElementById('statWords').textContent = stats.words;
  document.getElementById('statRepeated').textContent = stats.repeated;
  document.getElementById('statRecords').textContent = stats.records;
  renderRepeated();
  applyFilters();

  [searchInput, setFilter, sectionFilter, priorityFilter, repeatOnly, sortOrder].forEach(function (control) {
    control.addEventListener(control === searchInput ? 'input' : 'change', applyFilters);
  });
  document.getElementById('resetFilters').addEventListener('click', resetFilters);
  document.getElementById('expandVisible').addEventListener('click', function () {
    wordList.querySelectorAll('details').forEach(function (details) { details.open = true; });
  });
  document.getElementById('collapseVisible').addEventListener('click', function () {
    wordList.querySelectorAll('details').forEach(function (details) { details.open = false; });
  });
  document.getElementById('printTop').addEventListener('click', printCurrent);
  document.getElementById('printBottom').addEventListener('click', printCurrent);

  document.addEventListener('click', function (event) {
    var lookup = event.target.closest('[data-lookup]');
    if (lookup) {
      lookupWord(lookup.getAttribute('data-lookup'));
      return;
    }
    var scrollButton = event.target.closest('[data-scroll]');
    if (scrollButton) {
      var section = document.getElementById(scrollButton.getAttribute('data-scroll'));
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  window.addEventListener('beforeprint', function () {
    document.querySelectorAll('details').forEach(function (details) {
      details.setAttribute('data-print-open', details.open ? '1' : '0');
      details.open = true;
    });
  });
  window.addEventListener('afterprint', function () {
    document.querySelectorAll('details[data-print-open]').forEach(function (details) {
      details.open = details.getAttribute('data-print-open') === '1';
      details.removeAttribute('data-print-open');
    });
  });

  if ('IntersectionObserver' in window) {
    var navLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) {
          link.classList.toggle('active', link.getAttribute('href') === '#' + entry.target.id);
        });
      });
    }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 });
    document.querySelectorAll('.report-section').forEach(function (section) { observer.observe(section); });
  }
})();
