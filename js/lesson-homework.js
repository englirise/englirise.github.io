/* Englirise: واجب البيت لكل درس: تالتة ثانوي.

   Every lesson ends with one task the student does at home, written from what
   that lesson teaches: the same tense, the same rule, the same words. Each task
   has steps in English and a model answer the student opens after writing.

   Lessons are matched by position inside the course (stable), with the unit as a
   second check, so the card follows the lesson even if a title is edited later.

   window.EngLessonHW = { find(lesson), build(lesson, opts) }
   build() returns a detached element or null. Nothing here writes to the
   database; the "خلصته" tick is kept on the student's own device. */
(function () {
  "use strict";
  if (window.__engLessonHW) return;
  window.__engLessonHW = 1;

  var HW = [
    {
      pos: 1, u: 1, mins: 20,
      name: "Present Simple: my school day",
      task: "اكتب عن يومك الدراسي بالمضارع البسيط، وبعدها حوّل جُمل من اللي كتبته.",
      steps: [
        "Write 8 sentences about your school day. Use at least 5 different verbs.",
        "Turn 3 of the sentences into negatives with don't / doesn't.",
        "Turn 3 other sentences into questions with Do / Does.",
        "Underline every verb that ends in -s or -es and write next to it why it takes -s."
      ],
      key: [
        "Model: I get up at six o'clock. My sister helps my mother in the kitchen. I don't eat breakfast at school. Does your school start at eight?",
        "The -s appears only when the subject is he, she or it: my sister helps, the bus leaves.",
        "After don't / doesn't the verb goes back to the base form: doesn't eat, not doesn't eats."
      ]
    },
    {
      pos: 200, u: 1, mins: 25,
      name: "Personal Identity: a person I admire",
      task: "اكتب فقرة عن شخص بتعرفه، واستخدم كلمات درس الهوية.",
      steps: [
        "Write 6 sentences about a person you admire: who they are, what they do every day, and why you admire them.",
        "Use these four words from the lesson: unique, confidence, weakness, encourage.",
        "Use the Present Simple in every sentence.",
        "Underline one sentence where you used doesn't, and one where you used a question."
      ],
      key: [
        "Check that every he / she / it verb has -s.",
        "Check the four words are used with their right form: confidence (noun), encourage (verb), weakness (noun), unique (adjective).",
        "Model: My uncle is a nurse. He works in a big hospital and he never loses his confidence. He encourages young nurses and he says every person is unique."
      ]
    },
    {
      pos: 201, u: 1, mins: 20,
      name: "المعاصر exercises: the ones I got wrong",
      task: "رجّع على تدريبات الحصة، واكتب تاني الأسئلة اللي غلطت فيها.",
      steps: [
        "Open the exercises we solved and mark the questions you answered wrong.",
        "Write each wrong question again in your notebook with the correct answer.",
        "Next to each one, write one line: why was it wrong? (the -s, doesn't, since / for, been / gone...)",
        "Write 5 new sentences of your own using the same five rules."
      ],
      key: [
        "If you wrote 'doesn't drinks' the reason is: after doesn't the verb is base.",
        "If you wrote 'for 2019' the reason is: since + a starting point.",
        "If you wrote 'has went' the reason is: the V3 of go is gone."
      ]
    },
    {
      pos: 202, u: 1, mins: 25,
      name: "Present Perfect: have you ever...?",
      task: "اعمل قائمة تجارب، واسأل حد في البيت عنها.",
      steps: [
        "Write 8 questions with Have you ever...? about travel, food, sport and school.",
        "Ask a family member the questions and write their short answers (Yes, I have. / No, I've never...).",
        "Write 6 sentences about the answers using have / has + V3.",
        "Use each of these once: ever, never, just, already, yet, twice."
      ],
      key: [
        "Questions: Have you ever eaten sushi? Has he ever been to Alexandria?",
        "Answers: She has never tried Japanese food. He has just come back from Cairo.",
        "Remember: the V3 of eat is eaten, of go is gone / been, of see is seen."
      ]
    },
    {
      pos: 203, u: 1, mins: 25,
      name: "Present Perfect: for, since, been and gone",
      task: "اكتب عن التغييرات اللي حصلت في حياتك وبلدك.",
      steps: [
        "Write 4 sentences with for + a period of time (for three years, for two months).",
        "Write 4 sentences with since + a starting point (since 2020, since I was ten).",
        "Write 2 sentences with has / have been to and 2 with has / have gone to.",
        "Write a short paragraph (4 sentences) about how your town has changed."
      ],
      key: [
        "for three years / since 2022: never 'for 2022'.",
        "been to = went and came back. gone to = is there now: She has gone to the market, so she isn't home.",
        "Model paragraph: My town has changed a lot. They have built a new bridge since 2021. The old market has become a mall, and many families have moved to the new district."
      ]
    },
    {
      pos: 204, u: 2, mins: 25,
      name: "Sports: a word map",
      task: "اعمل خريطة كلمات لدرس الرياضة.",
      steps: [
        "Choose 10 words from the lesson (championship, discipline, individual, inspiration, refreshed, cheer for, take part, achievement, beat, win).",
        "For each word write: the meaning in English, and one sentence of your own.",
        "Write the opposite or the other word form for 4 of them (encourage / discourage, achieve / achievement).",
        "Summarise the reading of the two lessons in 4 sentences."
      ],
      key: [
        "Check the pairs: beat + a team / win + a match or a cup; individual sport / team sport; encourage / discourage.",
        "A good summary answers: what is the text about, who is in it, what happens, and why it matters."
      ]
    },
    {
      pos: 205, u: 2, mins: 20,
      name: "Lesson 3: questions and word families",
      task: "حوّل درس الحصة لأسئلة، واجمع عائلات الكلمات.",
      steps: [
        "Read the lesson text again and write 5 comprehension questions with their answers.",
        "Write 5 words from the text and give the noun, verb and adjective form of each where they exist.",
        "Find 3 words with a prefix that changes the meaning (un-, dis-, im-) and explain each."
      ],
      key: [
        "Model question: Why did the Japanese people give Mohamed Rashwan an award?: Because he refused to attack his opponent's injury.",
        "Word families: achieve → achievement → achievable; inspire → inspiration → inspiring."
      ]
    },
    {
      pos: 206, u: 2, mins: 25,
      name: "The Olympic Games: a fact sheet",
      task: "اعمل ورقة حقائق عن الألعاب الأولمبية من القراءة.",
      steps: [
        "Write 6 facts about the ancient Olympic Games from the lesson, each in your own words.",
        "Write 3 facts about the modern Olympic Games.",
        "Write one sentence about the prize in ancient times and one about the prize today.",
        "Write 2 sentences comparing the ancient and the modern games, using although."
      ],
      key: [
        "Ancient facts: started to spread peace and friendship; only boys and men competed; the prize was a crown of olive leaves; the games were held in Greece.",
        "Model: Although the ancient games were only for men, the modern games include women in every sport."
      ]
    },
    {
      pos: 207, u: 2, mins: 20,
      name: "Sports part 2: beat, win and word forms",
      task: "رتّب الكلمات اللي بتتلخبط، واكتب عن ماتش حقيقي.",
      steps: [
        "Make a table with two columns: beat / win, and put 5 sentences in the right column.",
        "Write 5 sentences about a real match you watched, using beat, won, cheered for, refreshed, take part in.",
        "Write 3 sentences with although, where and a singular verb after athletics."
      ],
      key: [
        "Our team beat the other team and won the cup. Everyone cheered for the players.",
        "Athletics is my favourite sport. This is the stadium where the final was played.",
        "Although the players were tired, they did not stop."
      ]
    },
    {
      pos: 208, u: 2, mins: 30,
      name: "Skills: a paragraph and a dialogue",
      task: "اكتب براجراف بالمخطط اللي في الحصة، وحوار قصير.",
      steps: [
        "Write a paragraph (100-120 words) about a sport you love: a topic sentence, three supporting sentences with examples, and a conclusion.",
        "Use at least 6 words from the unit.",
        "Write a dialogue (6 lines) between a student and a club receptionist who is booking a sports course.",
        "Check every sentence starts with a capital letter and ends with a full stop."
      ],
      key: [
        "Topic sentence model: Football is more than a game for me, because it taught me discipline and teamwork.",
        "A good paragraph has one idea, examples that support it, and a short conclusion that returns to the topic.",
        "Dialogue model: 'Good morning, I'd like to join the swimming course.' / 'Of course. Which days suit you?'"
      ]
    },
    {
      pos: 209, u: 3, mins: 25,
      name: "Used to: then and now",
      task: "قارن بين زمان ودلوقتي في حياتك وحياة حد أكبر منك.",
      steps: [
        "Write 6 sentences about yourself: I used to ... , but now I ... .",
        "Write 3 questions with Did you use to...? and ask an older family member, then write their answers.",
        "Write 2 negative sentences with didn't use to.",
        "Write 1 sentence with be used to + ing to show something you are used to now."
      ],
      key: [
        "I used to play football in the street, but now I play in a club.",
        "Did you use to walk to school?: Yes, I did. I didn't use to take the bus.",
        "I am used to studying at night now."
      ]
    },
    {
      pos: 210, u: 3, mins: 25,
      name: "Story chapter 1: characters and events",
      task: "اعمل كروت شخصيات وترتيب أحداث الفصل الأول.",
      steps: [
        "Write a card for Professor Aronnax, Conseil and Ned Land: who they are, their job, and one thing they did.",
        "Write the six main events of chapter 1 in the right order.",
        "Answer in one sentence: what was the monster really?",
        "Write 3 predictions for chapter 2 using will."
      ],
      key: [
        "Aronnax: a French marine scientist who joined the search for the creature. Conseil: his loyal servant. Ned Land: a Canadian harpooner.",
        "Events: ships report a huge sea monster → the government sends a ship → Aronnax, Conseil and Ned Land join → the crew fires at the creature → the creature hits the ship → the three fall into the sea.",
        "The monster was a submarine built by humans, commanded by Captain Nemo."
      ]
    },
    {
      pos: 211, u: 4, mins: 20,
      name: "Zero conditional: facts and habits",
      task: "اكتب حقائق علمية وعادات بشرط الحالة الصفرية.",
      steps: [
        "Write 4 sentences with general facts: If you heat ice, ... .",
        "Write 3 sentences about your own habits: If I sleep late, ... .",
        "Make 2 of your sentences negative.",
        "Check that both halves are in the Present Simple."
      ],
      key: [
        "If you heat ice, it melts. If you don't water a plant, it dies.",
        "If I sleep late, I miss the bus. If I miss the bus, I walk to school."
      ]
    },
    {
      pos: 212, u: 4, mins: 20,
      name: "First conditional: my plans for tomorrow",
      task: "خطّط لبكرة بجُمل الحالة الأولى.",
      steps: [
        "Write 5 sentences about your real plans: If I finish my homework early, I will ... .",
        "Write 2 promises to a friend with will.",
        "Write 1 sentence where the result is an order: If you come late, ... .",
        "Check that the if-clause has no will."
      ],
      key: [
        "If it rains tomorrow, I will study at home.",
        "If you come late, wait for me outside.",
        "Never: If it will rain."
      ]
    },
    {
      pos: 213, u: 4, mins: 20,
      name: "Second conditional: if I were...",
      task: "اكتب أحلام وخيالات بجُمل الحالة الثانية.",
      steps: [
        "Write 5 sentences starting with If I had ... or If I were ... .",
        "Write 3 pieces of advice with If I were you, I would ... .",
        "Write 1 sentence about a place you would visit if you could.",
        "Check that the if-clause is in the Past Simple and the result has would / could / might."
      ],
      key: [
        "If I had a million pounds, I would build a school in my village.",
        "If I were you, I would apologise to him.",
        "If I could travel anywhere, I would go to Japan."
      ]
    },
    {
      pos: 214, u: 4, mins: 20,
      name: "Third conditional: what I would have done",
      task: "ارجع لحاجة حصلت في الماضي واكتب بدائلها.",
      steps: [
        "Think of a day that went wrong. Write 5 sentences about what would have happened if you had done something different.",
        "Use the past perfect in the if-clause and would have + V3 in the result.",
        "Rewrite 3 of them as regrets with should have / shouldn't have.",
        "Check every V3: gone, seen, taken, made, written."
      ],
      key: [
        "If I had set my alarm, I would have arrived on time.",
        "Regret form: I should have set my alarm.",
        "Never: If I would have set my alarm."
      ]
    },
    {
      pos: 215, u: 5, mins: 25,
      name: "Modals: rules and advice",
      task: "اعمل لوحة قواعد للمدرسة، ونصائح، وندم على الماضي.",
      steps: [
        "Write 6 school rules with must, mustn't, have to, don't have to.",
        "Write 4 pieces of advice with should / shouldn't.",
        "Write 2 regrets about last week with should have / shouldn't have + V3.",
        "Write 2 sentences with the passive after a modal: should be + V3."
      ],
      key: [
        "Students must wear the uniform. You mustn't run in the corridor. You don't have to bring your own laptop.",
        "You should revise every day. You shouldn't sleep after midnight.",
        "You should have gone to bed early. The classroom should be cleaned every day."
      ]
    },
    {
      pos: 217, u: 6, mins: 20,
      name: "Vocabulary review: word cards",
      task: "اعمل كروت للكلمات الثمانية، واستخدم خمسة منهم في فقرة.",
      steps: [
        "Write a card for each word: kick off, paramedics, prescription, gratitude, infrastructure, standstill, mitigate, tangible.",
        "On each card: the meaning in English and one sentence of your own.",
        "Write one synonym or opposite for 4 of the words.",
        "Write a paragraph (60-80 words) using 5 of the words."
      ],
      key: [
        "kick off = start; gratitude = thankfulness; standstill = a complete stop; mitigate = make less severe; tangible = real and can be touched.",
        "Model: The storm brought the city to a standstill. Paramedics could not reach the hospital quickly, and the government promised to improve the infrastructure so it could mitigate such problems in future."
      ]
    }
  ];

  var CSS = [
    ".hw-card{margin-top:16px;background:linear-gradient(180deg,#0C1B2A,var(--navy-900));border:1px solid #1B2D42;border-radius:16px;padding:14px}",
    ".hw-card h2{margin:0 0 4px;font-size:1rem;display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
    ".hw-card>h2::after{display:none}",
    ".hw-chip{font-size:.72rem;border:1px solid rgba(94,224,245,.3);border-radius:99px;padding:1px 9px;color:#9FC4D6;font-weight:400}",
    ".hw-name{font-size:.82rem;color:var(--brand-300);direction:ltr;text-align:start;unicode-bidi:isolate;margin:0 0 8px}",
    ".hw-task{margin:0 0 10px;font-size:.88rem;line-height:1.85}",
    ".hw-steps{margin:0;padding-inline-start:22px;font-size:.85rem;line-height:1.9;list-style:decimal outside;counter-reset:hw}",
    ".hw-steps li{display:list-item;list-style:decimal outside}",
    ".hw-steps li{margin-bottom:4px;direction:ltr;text-align:start;unicode-bidi:isolate}",
    ".hw-key{margin-top:10px;display:none}",
    ".hw-key.on{display:block}",
    ".hw-key div{font-size:.82rem;line-height:1.8;color:#9FC4D6;direction:ltr;text-align:start;unicode-bidi:isolate;border-top:1px dashed #1B2D42;padding-top:7px;margin-top:7px}",
    ".hw-key div:first-child{border-top:0;padding-top:0;margin-top:0}",
    ".hw-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}",
    ".hw-btn{font:inherit;font-size:.82rem;padding:9px 14px;border-radius:10px;border:1px solid rgba(94,224,245,.35);background:rgba(34,184,207,.08);color:var(--text);cursor:pointer;min-height:40px}",
    ".hw-answer{width:100%;box-sizing:border-box;margin:8px 0 4px;padding:10px 12px;border-radius:10px;border:1px solid var(--line,#22364B);background:var(--surface-2,#12222F);color:var(--text,#E8EEF5);font:inherit;font-size:.85rem;line-height:1.6;resize:vertical;min-height:110px}",
    ".hw-answer[readonly]{opacity:.85}",
    ".hw-saved{margin:0;font-size:.74rem;color:var(--muted,#8FA3B8);min-height:14px}",
    ".hw-done{display:flex;align-items:center;gap:8px;font-size:.82rem;color:var(--muted);cursor:pointer}",
    ".hw-done input{width:18px;height:18px}",
    ".hw-note{font-size:.76rem;color:var(--muted);margin:8px 0 0;line-height:1.7}",
    ":root[data-theme=\"light\"] .hw-card{background:#fff;border-color:#CFE0EA}",
    ":root[data-theme=\"light\"] .hw-name{color:var(--brand-600)}",
    ":root[data-theme=\"light\"] .hw-key div{color:#4C6B7A;border-top-color:#E1ECF3}",
    ":root[data-theme=\"light\"] .hw-chip{color:var(--brand-600);border-color:rgba(10,147,166,.35)}"
  ].join("\n");

  function style() {
    /* ستايل صندوق الإجابة */
    if (document.getElementById("eng-hw")) return;
    var s = document.createElement("style");
    s.id = "eng-hw";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* كل واجبات الموديول ده مكتوبة لكورس واحد: تالتة ثانوي.
     الدرس لازم يكون من نفس الكورس، وإلا التاب يختفي — واجب صف تاني أسوأ من مفيش واجب. */
  var HW_COURSE = "grade12";

  function find(lesson) {
    if (!lesson) return null;
    if (String(lesson.course_grade || "") !== HW_COURSE) return null;
    var pos = Number(lesson.position);
    for (var i = 0; i < HW.length; i++) {
      if (HW[i].pos === pos && (!lesson.unit || !HW[i].u || HW[i].u === Number(lesson.unit))) return HW[i];
    }
    return null;
  }

  function build(lesson, opts) {
    var hw = find(lesson);
    if (!hw) return null;
    opts = opts || {};
    style();
    var card = el("section", "hw-card");
    var head = el("h2", "", "واجب البيت");
    head.appendChild(el("span", "hw-chip", "حوالي " + hw.mins + " دقيقة"));
    card.appendChild(head);
    card.appendChild(el("p", "hw-name", hw.name));
    card.appendChild(el("p", "hw-task", hw.task));

    var ol = el("ol", "hw-steps");
    hw.steps.forEach(function (s) { ol.appendChild(el("li", "", s)); });
    card.appendChild(ol);

    var hwKey = "hw-" + (lesson.id || hw.pos);
    var draftKey = "hw-draft-" + hwKey, subKey = "hw-sub-" + hwKey;

    /* مسودة الطالب: بتتحفظ أول بأول على جهازه وترجع له لما يفتح الدرس تاني */
    var ta = document.createElement("textarea");
    ta.className = "hw-answer";
    ta.rows = 5;
    ta.placeholder = "اكتب إجابتك هنا… (بتتحفظ لوحدها، تقدر تقفل وترجع تكمّل)";
    try { ta.value = localStorage.getItem(draftKey) || ""; } catch (e) {}
    card.appendChild(ta);

    var saved = el("p", "hw-saved", "");
    card.appendChild(saved);
    var saveTimer = null;
    ta.addEventListener("input", function () {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        try { localStorage.setItem(draftKey, ta.value); } catch (e) {}
        saved.textContent = "المسودة اتحفظت " + new Date().toLocaleTimeString("ar-EG-u-nu-latn", { hour: "2-digit", minute: "2-digit" });
      }, 700);
    });

    var key = el("div", "hw-key");
    hw.key.forEach(function (k) { key.appendChild(el("div", "", k)); });

    var row = el("div", "hw-row");
    var btn = el("button", "hw-btn", "شوف نموذج الإجابة");
    btn.type = "button";
    btn.addEventListener("click", function () {
      var on = key.classList.toggle("on");
      btn.textContent = on ? "اخفي نموذج الإجابة" : "شوف نموذج الإجابة";
    });

    var submitBtn = el("button", "hw-btn", "سلّم الواجب");
    submitBtn.type = "button";
    var status = el("p", "hw-note", "");

    function paintSubmitted(at) {
      submitBtn.hidden = true;
      ta.readOnly = true;
      key.classList.add("on");
      btn.hidden = false;
      status.textContent = "تم تسليم الواجب" + (at ? " · " + at : "") + " — نموذج الإجابة ظاهر تحت.";
    }
    var subAt = null;
    try { subAt = localStorage.getItem(subKey); } catch (e) {}
    if (subAt) paintSubmitted(subAt);
    else { btn.hidden = true; }

    /* ربط الواجب بصف في جدول assignments عشان التسليم يوصل لطابور التصحيح عند الأدمن. */
    var assignmentId = null;
    function sbClient() {
      if (window.__sb && window.__sb.from) return window.__sb;
      try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
      return null;
    }
    function showVideo(url) {
      if (!url || !/^https?:/i.test(url)) return;
      var a = document.createElement("a");
      a.className = "hw-btn";
      a.href = url; a.target = "_blank"; a.rel = "noopener";
      a.textContent = "▶ فيديو حل الواجب";
      a.style.cssText = "display:inline-block;text-decoration:none;margin-inline-start:8px";
      row.appendChild(a);
    }
    (function linkAssignment() {
      var c = sbClient();
      if (!c || !lesson || !lesson.unit) return;
      c.from("assignments").select("id,solution_video_url")
        .eq("grade", "grade12").eq("unit", Number(lesson.unit)).eq("title", hw.name).eq("published", true)
        .maybeSingle().then(function (r) {
          var a = r && r.data;
          if (!a) return;
          assignmentId = a.id;
          showVideo(a.solution_video_url);
          c.auth.getSession().then(function (sr) {
            var u = sr && sr.data && sr.data.session && sr.data.session.user;
            if (!u) return;
            c.from("assignment_submissions").select("submitted_at,answer_text")
              .eq("assignment_id", a.id).eq("user_id", u.id).maybeSingle().then(function (sub) {
                if (sub && sub.data && sub.data.submitted_at) {
                  if (sub.data.answer_text) ta.value = sub.data.answer_text;
                  paintSubmitted(new Date(sub.data.submitted_at).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" }));
                }
              }, function () {});
          }, function () {});
        }, function () {});
    })();

    submitBtn.addEventListener("click", function () {
      if (!ta.value.trim()) { status.textContent = "اكتب إجابتك الأول، وبعدها سلّم."; return; }
      var at = new Date().toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" });
      var c = sbClient();
      var finish = function (msg) {
        try { localStorage.setItem(subKey, at); localStorage.setItem(draftKey, ta.value); } catch (e) {}
        paintSubmitted(at);
        if (msg) status.textContent = msg;
      };
      if (!c || !assignmentId) { finish(); return; }
      submitBtn.disabled = true;
      c.auth.getSession().then(function (sr) {
        var u = sr && sr.data && sr.data.session && sr.data.session.user;
        if (!u) { submitBtn.disabled = false; finish(); return; }
        c.from("assignment_submissions").select("id").eq("assignment_id", assignmentId).eq("user_id", u.id).maybeSingle().then(function (ex) {
          var payload = { answer_text: ta.value };
          var q = (ex && ex.data && ex.data.id)
            ? c.from("assignment_submissions").update(payload).eq("id", ex.data.id)
            : c.from("assignment_submissions").insert(Object.assign({ assignment_id: assignmentId, user_id: u.id }, payload));
          q.then(function (res) {
            submitBtn.disabled = false;
            finish(res && res.error ? ("اتحفظ عندك، بس ماقدرتش أبعته للمدرس: " + res.error.message) : "تم التسليم للمدرس — هيظهر في طابور التصحيح.");
          }, function () { submitBtn.disabled = false; finish("اتحفظ عندك، بس ماقدرتش أبعته للمدرس."); });
        }, function () { submitBtn.disabled = false; finish(); });
      }, function () { submitBtn.disabled = false; finish(); });
    });

    row.appendChild(submitBtn);
    row.appendChild(btn);
    card.appendChild(row);
    card.appendChild(key);
    card.appendChild(status);
    card.appendChild(el("p", "hw-note", "نموذج الإجابة بيظهر بعد التسليم بس. إجابتك محفوظة على جهازك — التسليم للمدرس على المنصة مش مفعّل."));
    return card;
  }

  window.EngLessonHW = { find: find, build: build, count: HW.length };
})();
