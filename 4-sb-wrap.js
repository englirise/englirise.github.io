/* sb-wrap.js - WITHDRAWN. Do not re-enable.
   This file pointed the Supabase client's own fetch at the page's fetch wrapper.
   It shipped on 12 Dec 2026 and broke signed-in pages: the course page started
   answering 401 for every signed-in student, so the app showed
   «الكورس ده مش متاح ليك» instead of the course. It was pulled the same evening.
   The loader line that injected it was removed from js/admin-polish.js at the
   same time. Nothing should load this file again; leave it here only so the
   history and the service-worker precache list keep resolving.
*/
