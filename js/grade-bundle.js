/* js/grade-bundle.js - DRAFT, NOT PUBLISHED, NOT IN THE SW SHELL.
   One read for the whole grade page instead of the courses -> lessons -> extras chain.
   Off unless window.ENG_GRADE_BUNDLE is true. With the flag off nothing changes.

   FALLBACK CONTRACT - any of these means: run the old path in full, never paint a partial page.
     - rpc error, timeout (6s), or a result that is not an object
     - courses or lessons missing, not an array, or any of the other keys absent
     - a key that came back EMPTY while the same data exists on the server. Emptiness is never
       trusted on its own: for each empty key we run one tiny probe (limit 1) with the same
       filter the page uses today. If the probe finds rows, the bundle under-returned and the
       page falls back completely. If the probe finds nothing too, the data really is empty
       (or RLS hides it from this caller, exactly as it does today) and the page draws normally.
   Cost: zero extra requests when the bundle is complete; at most 5 small probes when it is not.

   Integration in course.html, two lines:
   1) build() ~line 1727:
        var ex = window.EngGradeBundle
          ? window.EngGradeBundle.loadExtras(db, opts, state, loadExtras)
          : loadExtras(opts, state);
        ex.then(function () { render(); });
   2) grade list ~line 3767 (optional): if a bundle is already in hand, use bundle.courses
      instead of the separate db.from('courses') query; otherwise leave that query alone.

   What it does NOT replace: gateFor/computeGate (per-student quiz + vocab results),
   loadDone(), course_access, mistakes. Those stay as they are. */
(function () {
  var BUNDLE_TIMEOUT = 6000;
  var PROBE_TIMEOUT = 4000;

  function enabled() { return window.ENG_GRADE_BUNDLE === true; }

  function withTimeout(p, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(null); } }, ms);
      p.then(
        function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
        function () { if (!done) { done = true; clearTimeout(t); resolve(null); } }
      );
    });
  }

  var KEYS = ['courses', 'lessons', 'lesson_files', 'quiz_counts', 'exams', 'assignments', 'vocab'];

  // Structural check: every key present and of the right shape.
  function wellFormed(d) {
    if (!d || typeof d !== 'object') return false;
    for (var i = 0; i < KEYS.length; i++) {
      if (!(KEYS[i] in d) || d[KEYS[i]] === null) return false;
    }
    if (!Array.isArray(d.courses) || !Array.isArray(d.lessons)) return false;
    if (!Array.isArray(d.lesson_files) || !Array.isArray(d.exams)) return false;
    if (!Array.isArray(d.assignments) || !Array.isArray(d.vocab)) return false;
    return typeof d.quiz_counts === 'object';
  }

  // Emptiness check: one limit-1 probe per empty key, same filters the page uses today.
  function probeIncomplete(db, grade, d) {
    var ids = (d.lessons || []).map(function (x) { return x.id; }).slice(0, 100);
    var jobs = [];
    function probe(q) {
      jobs.push(withTimeout(q, PROBE_TIMEOUT).then(function (r) {
        return !!(r && !r.error && Array.isArray(r.data) && r.data.length);
      }));
    }
    var hasLessons = d.lessons.length > 0;
    if (hasLessons && !(d.vocab || []).length) {
      probe(db.from('vocab_words').select('unit').eq('grade', grade).limit(1));
    }
    if (hasLessons && !(d.lesson_files || []).length) {
      probe(db.from('lesson_files').select('id').in('lesson_id', ids).limit(1));
    }
    if (hasLessons && !Object.keys(d.quiz_counts || {}).length) {
      probe(db.from('lesson_quiz_questions').select('lesson_id').in('lesson_id', ids).limit(1));
    }
    if (!(d.exams || []).length) {
      probe(db.from('exams').select('id').eq('grade', grade).eq('published', true).limit(1));
    }
    if (!(d.assignments || []).length) {
      probe(db.from('assignments').select('id').eq('grade', grade).eq('published', true).limit(1));
    }
    if (!jobs.length) return Promise.resolve(false);
    return Promise.all(jobs).then(function (found) {
      return found.some(Boolean);
    });
  }

  function fetchBundle(db, grade, ms) {
    if (!enabled() || !db || !db.rpc || grade === undefined || grade === null || grade === '') {
      return Promise.resolve(null);
    }
    return withTimeout(db.rpc('course_grade_bundle', { p_grade: String(grade) }), ms || BUNDLE_TIMEOUT)
      .then(function (r) {
        if (!r || r.error || !wellFormed(r.data)) return null;
        return probeIncomplete(db, grade, r.data).then(function (incomplete) {
          return incomplete ? null : r.data;
        }, function () { return null; });   // a failed probe is treated as "cannot confirm" -> fall back
      });
  }

  // Fill the exact `state` object build()/loadExtras already use.
  function applyTo(state, d) {
    state.files = {};
    state.quizzes = {};
    state.exams = d.exams || [];
    state.assignments = d.assignments || [];
    state.vocab = {};
    (d.lesson_files || []).forEach(function (f) {
      (state.files[f.lesson_id] = state.files[f.lesson_id] || []).push(f);
    });
    var qc = d.quiz_counts || {};
    Object.keys(qc).forEach(function (k) { if (Number(qc[k]) > 0) state.quizzes[k] = true; });
    (d.vocab || []).forEach(function (w) {
      var u = Number(w.unit) || 0;
      (state.vocab[u] = state.vocab[u] || []).push(w);
    });
    return state;
  }

  // Drop-in replacement for loadExtras(opts, state) in course.html.
  function loadExtras(db, opts, state, fallback) {
    opts = opts || {};
    var ids = (opts.lessons || []).map(function (x) { return x.id; });
    if (!ids.length) return typeof fallback === 'function' ? fallback(opts, state) : Promise.resolve();
    return fetchBundle(db, opts.grade).then(function (d) {
      if (!d) return typeof fallback === 'function' ? fallback(opts, state) : null;
      return applyTo(state, d);
    });
  }

  window.EngGradeBundle = {
    enabled: enabled,
    fetch: fetchBundle,
    applyTo: applyTo,
    loadExtras: loadExtras,
    wellFormed: wellFormed
  };
})();
