/* Englirise: مراجعة الوحدة (unit review): تالتة ثانوي.

   Static, read-only content written from the lessons of each unit and from the
   questions of the unit-end exam: the grammar the unit teaches, the words it
   adds, the mistakes that keep costing marks, and a short self-check.

   Everything inside the grammar examples, the words and the self-check is
   English, the same language as the exam. The headings are Arabic like the
   rest of the course page.

   window.EngUnitReview = { has(grade, unit), get(grade, unit), build(grade, unit) }
   build() returns a detached element the course page mounts. Nothing here
   writes, sends or changes data. */
(function () {
  "use strict";
  if (window.__engUnitReviews) return;
  window.__engUnitReviews = 1;

  var DATA = {
    grade12: {
      1: {
        en: "Personal Identity · Present Simple and Present Perfect",
        minutes: 12,
        intro: "الوحدة دي بتجمع حاجتين: الأزمنة اللي بتسأل عنها في كل امتحان، وكلمات الهوية والشخصية. المراجعة هنا بتمشي على نفس ترتيب الدروس، وفي الآخر ست أسئلة تقيس نفسك بيها قبل اختبار الوحدة.",
        grammar: [
          {
            h: "Present Simple",
            rule: [
              "للعادات والروتين والحقائق العامة اللي مش بتتغير.",
              "الفاعل he / she / it بياخد الفعل + s، وباقي الضمائر بتاخد الفعل في المصدر.",
              "النفي بيبدأ بـ don't أو doesn't، والسؤال بيبدأ بـ Do أو Does."
            ],
            forms: [
              "I / you / we / they + base verb",
              "he / she / it + verb + s",
              "don't / doesn't + base verb",
              "Do / Does + subject + base verb?"
            ],
            examples: [
              "The nurse takes care of patients every day.",
              "Do your parents volunteer at the hospital?",
              "He doesn't drink coffee at night because it keeps him awake."
            ],
            watch: "أشهر غلطة: بعد does / doesn't الفعل بيرجع للمصدر من غير s: doesn't drink، مش doesn't drinks. وظروف التكرار (always, usually, often, sometimes, never) بتيجي قبل الفعل الأساسي وبعد فعل be."
          },
          {
            h: "Present Perfect",
            forms: [
              "have / has + past participle (V3)",
              "for + a period of time",
              "since + a starting point",
              "has / have been + V3 (passive)"
            ],
            rule: [
              "التكوين: have / has + التصريف التالت (V3).",
              "بنستخدمه لما مفيش وقت محدد في الماضي: تجربة في حياتك، حاجة بدأت ولسه مستمرة، أو حاجة لسه حصلت.",
              "for + مدة زمنية (for three years)، since + نقطة بداية (since 2019).",
              "been to = راح ورجع. gone to = راح ولسه هناك.",
              "وفي المبني للمجهول بنستخدم been + V3 بعد have أو has."
            ],
            examples: [
              "Rami has lost his keys, so he can't open the door.",
              "She has worked in this school since 2019.",
              "Have you ever been to Alexandria?",
              "The Pyramids have been visited by millions of tourists."
            ],
            watch: "لو فيه وقت محدد في الماضي (yesterday, last week, in 2019) يبقى Past Simple ومش Present Perfect: I saw him yesterday، مش I have seen him yesterday."
          }
        ],
        vocab: [
          { w: "weakness", d: "the opposite of strength; something that makes you less strong", ex: "Being quiet is not a point of weakness; it is a point of strength." },
          { w: "confidence", d: "the feeling that you can do something well", ex: "Encourage your children and support them; this will give them great confidence." },
          { w: "effect (noun) / affect (verb)", d: "the change that something causes / to cause a change in something", ex: "What is the effect of pollution on the environment? Pollution affects the environment." },
          { w: "unique", d: "different from everything else and special", ex: "Every fingerprint is unique." },
          { w: "quite", d: "an adverb that means 'very' or 'completely'", ex: "Reading on the beach is quite relaxing." },
          { w: "quiet", d: "not noisy", ex: "She is a quiet student who prefers to listen." },
          { w: "encourage", d: "to give someone hope and support to do something", ex: "Her teacher encouraged her to join the competition." }
        ],
        mistakes: [
          { bad: "He don't like coffee.", good: "He doesn't like coffee.", why: "he / she / it بياخدوا doesn't، والباقي don't." },
          { bad: "She work at the charity every Friday.", good: "She works at the charity every Friday.", why: "الفاعل مفرد غايب، فالفعل بياخد s." },
          { bad: "I have seen him yesterday.", good: "I saw him yesterday.", why: "yesterday وقت محدد في الماضي، فالمكان Past Simple." },
          { bad: "She has worked here for 2019.", good: "She has worked here since 2019.", why: "since + نقطة بداية، for + مدة." },
          { bad: "He has went to the club.", good: "He has gone to the club.", why: "التصريف التالت من go هو gone، و has gone معناها إنه هناك دلوقتي." },
          { bad: "This will effect your health.", good: "This will affect your health.", why: "affect فعل، و effect اسم." },
          { bad: "The Pyramids has been visited by millions.", good: "The Pyramids have been visited by millions.", why: "الفاعل جمع، فبناخد have been." }
        ],
        check: [
          { q: "My brother ____ getting up early. He prefers to sleep late.", o: ["don't like", "doesn't like", "isn't like", "not like"], a: 1, why: "brother مفرد غايب، فالنفي doesn't + المصدر." },
          { q: "____ she ever ____ a horse?", o: ["Did / rode", "Has / ridden", "Have / ridden", "Does / ride"], a: 1, why: "ever مع Present Perfect، و she بتاخد has، والتصريف التالت من ride هو ridden." },
          { q: "We have lived in Mansoura ____ 2018.", o: ["for", "since", "from", "during"], a: 1, why: "2018 نقطة بداية، فنستخدم since." },
          { q: "I can't find my phone. I think I ____ it.", o: ["lose", "lost", "have lost", "am losing"], a: 2, why: "النتيجة ظاهرة دلوقتي (مش لاقيه)، فالمكان Present Perfect." },
          { q: "The trophy ____ by the winning team, and it is in their club now.", o: ["has lifted", "has been lifted", "have been lifted", "was lifting"], a: 1, why: "الكأس هو اللي اترفع (مبني للمجهول)، ومفرد، فـ has been + V3." },
          { q: "Being quiet is not a point of ____; it is a point of strength.", o: ["weakness", "weak", "weakly", "weaken"], a: 0, why: "المطلوب اسم بعد point of، والاسم هو weakness." }
        ]
      },

      2: {
        en: "Sports · vocabulary, reading and skills",
        minutes: 12,
        intro: "الوحدة دي كلمات وقراءة أكتر منها جرامر: رياضة، الألعاب الأولمبية، وقصة محمد رشوان. المراجعة بتلم الكلمات اللي بتتكرر في الامتحان، والفرق بين كلمات بتتلخبط، والقواعد الصغيرة اللي جوه القراءة.",
        grammar: [
          {
            h: "Although / though",
            rule: [
              "بتربط فكرتين متضادتين في جملة واحدة.",
              "الجملة اللي بعدها لازم تكون جملة كاملة فيها فاعل وفعل."
            ],
            examples: [
              "Although the other team was very strong, our team competed bravely.",
              "Though he was injured, he finished the race."
            ],
            watch: "ممنوع تجيب although و but في نفس الجملة. واحدة كفاية."
          },
          {
            h: "where + أسماء الأنشطة",
            rule: [
              "where بترجع على المكان اللي حصلت فيه الحاجة.",
              "أسماء الأنشطة اللي شكلها جمع زي athletics و gymnastics بتاخد فعل مفرد."
            ],
            examples: [
              "This is the stadium where the final was played.",
              "Athletics is a popular sport in my school."
            ],
            watch: "Athletics مفرد مش جمع، حتى لو آخرها s."
          }
        ],
        vocab: [
          { w: "championship", d: "the competition you try to win", ex: "Our team trained hard to win the championship this year." },
          { w: "discipline", d: "training and self-control that help you reach a goal", ex: "Without discipline, it is hard to achieve any goal in sport." },
          { w: "discourage", d: "the opposite of encourage", ex: "The prefix dis- reverses the meaning: encourage → discourage." },
          { w: "individual sport", d: "a sport you play alone against one other person", ex: "Tennis is an individual sport, because you compete alone." },
          { w: "inspiration", d: "someone who makes other people want to do great things", ex: "Great athletes often become an inspiration for future generations." },
          { w: "refreshed", d: "having new energy again after a rest", ex: "After the half-time break, the players felt refreshed." },
          { w: "cheer for", d: "to support a team loudly", ex: "Everyone cheered for their team when the winning goal was scored." },
          { w: "take part in", d: "to join an activity", ex: "Many students like to take part in the school sports every year." },
          { w: "achievement", d: "the noun from the verb achieve", ex: "Winning the cup was a great achievement." },
          { w: "beat / win", d: "beat + الفريق المنافس، win + المباراة أو الكأس", ex: "Salah beat his opponent, and our team won the final match." },
          { w: "homophones", d: "words that sound the same but are spelled differently", ex: "Night and knight are homophones." }
        ],
        mistakes: [
          { bad: "Our team won the other team.", good: "Our team beat the other team.", why: "beat + المنافس، win + المباراة أو البطولة." },
          { bad: "Athletics are a popular sport.", good: "Athletics is a popular sport.", why: "اسم نشاط واحد، فالفعل مفرد." },
          { bad: "Although he was tired, but he played well.", good: "Although he was tired, he played well.", why: "although و but مش بيجتمعوا." },
          { bad: "The coach tried to courage the players.", good: "The coach tried to encourage the players.", why: "الفعل encourage، والعكس discourage." },
          { bad: "He is a very achieve player.", good: "He is a very successful player. / He has great achievements.", why: "achieve فعل، achievement اسم، successful صفة." }
        ],
        check: [
          { q: "Al Ahly ____ Zamalek in the final, and ____ the cup.", o: ["won / beat", "beat / won", "won / won", "beat / beat"], a: 1, why: "beat + الفريق، win + الكأس." },
          { q: "Athletics ____ my favourite sport at school.", o: ["are", "is", "were", "be"], a: 1, why: "Athletics اسم نشاط مفرد." },
          { q: "____ the weather was bad, the match continued.", o: ["Although", "But", "However", "Despite"], a: 0, why: "المطلوب رابط يربط جملتين متضادتين، و after it جملة كاملة." },
          { q: "Losing the first set did not ____ the players; they kept fighting.", o: ["encourage", "discourage", "inspire", "refresh"], a: 1, why: "المعنى إن الخسارة مش كسرتهم، فـ discourage." },
          { q: "Winning the championship was the greatest ____ of his career.", o: ["achieve", "achiever", "achievement", "achievable"], a: 2, why: "المطلوب اسم بعد greatest." },
          { q: "More than 200 students ____ the school sports this year.", o: ["took part", "took part in", "joined in", "attended in"], a: 1, why: "take part in = يشارك في." }
        ]
      },

      3: {
        en: "Used to · chapter 1 of the story",
        minutes: 10,
        intro: "الوحدة دي درسين بس: قاعدة used to، والفصل الأول من القصة. الاتنين بيتسألوا في نفس الامتحان، فخد بالك من الفرق بين used to و be used to، ومن أسماء الشخصيات في القصة.",
        grammar: [
          {
            h: "used to + المصدر",
            rule: [
              "للعادة أو الحالة اللي كانت في الماضي ومش موجودة دلوقتي.",
              "النفي بـ didn't use to، والسؤال بـ Did + الفاعل + use to؟",
              "بعد used to الفعل دايمًا في المصدر."
            ],
            forms: [
              "used to + base verb",
              "didn't use to + base verb",
              "Did + subject + use to + base verb?"
            ],
            examples: [
              "My grandmother used to live in the countryside.",
              "My father didn't use to work in a bank.",
              "Did your father use to smoke when he was younger?",
              "She used to be fat, but now she is thin."
            ],
            watch: "الجزء التاني من الجملة بيكون في الحاضر لو بتقارن: used to ... but now I don't."
          },
          {
            h: "used to مش زي be used to",
            rule: [
              "be used to + اسم أو فعل + ing = متعوّد على حاجة (في أي زمن).",
              "used to + مصدر = كان بيعملها زمان وخلاص."
            ],
            examples: [
              "I am used to waking up early. (متعوّد)",
              "I used to wake up late. (زمان، ومش دلوقتي)"
            ],
            watch: "لو بعدها ing يبقى be used to، ولو بعدها مصدر يبقى used to."
          }
        ],
        vocab: [
          { w: "marine scientist", d: "a scientist who studies the sea", ex: "Professor Aronnax was a French marine scientist." },
          { w: "harpooner", d: "a person who hunts large sea animals with a harpoon", ex: "Ned Land was a Canadian harpooner." },
          { w: "servant", d: "a person who works for someone and helps them at home", ex: "Conseil was Professor Aronnax's loyal servant." },
          { w: "creature", d: "a living animal, especially an unusual one", ex: "The ships reported a huge sea creature." },
          { w: "submarine", d: "a ship that travels under the water", ex: "The monster was really a submarine built by humans." },
          { w: "crew", d: "the people who work on a ship", ex: "The crew fired at the monster." }
        ],
        mistakes: [
          { bad: "I used to lived in Cairo.", good: "I used to live in Cairo.", why: "بعد used to الفعل مصدر." },
          { bad: "He didn't used to smoke.", good: "He didn't use to smoke.", why: "بعد didn't الكلمة use من غير d." },
          { bad: "Did you used to play football?", good: "Did you use to play football?", why: "نفس السبب: did + use to." },
          { bad: "I am used to play football.", good: "I am used to playing football.", why: "be used to + ing." },
          { bad: "I use to have a bike.", good: "I used to have a bike.", why: "في الإثبات لازم used to بالـ d." }
        ],
        check: [
          { q: "My grandfather ____ five kilometres to school every day.", o: ["used walk", "used to walk", "use to walk", "used to walked"], a: 1, why: "الإثبات: used to + مصدر." },
          { q: "She ____ like fish, but now she loves it.", o: ["didn't used to", "didn't use to", "doesn't used to", "not used to"], a: 1, why: "النفي: didn't use to." },
          { q: "____ you use to live near the sea?", o: ["Do", "Did", "Were", "Have"], a: 1, why: "السؤال عن الماضي: Did + use to." },
          { q: "After a month in Cairo, I ____ the traffic.", o: ["used to", "am used to", "use to", "used"], a: 1, why: "المعنى متعوّد، فـ be used to." },
          { q: "The 'monster' in chapter 1 was really ____.", o: ["a giant fish", "a submarine built by humans", "an island", "a fishing boat"], a: 1, why: "الفصل بيوضح إن الوحش سفينة تحت الماء بصناعة بشرية." },
          { q: "Who went with Professor Aronnax on the ship?", o: ["Captain Nemo and his crew", "Conseil and Ned Land", "only the captain", "his family"], a: 1, why: "خادمه Conseil والصياد Ned Land." }
        ]
      },

      4: {
        en: "The four conditionals",
        minutes: 12,
        intro: "أربع دروس، أربع حالات. أهم حاجة في الوحدة دي إنك تعرف تختار الحالة الصح من المعنى، مش تحفظ الشكل بس. المراجعة بتمشي حالة حالة، وفي الآخر أسئلة بتخلط بينهم زي الامتحان.",
        grammar: [
          {
            h: "Zero conditional: if + present simple, present simple",
            rule: ["لحقائق عامة ونتائج مضمونة دائمًا."],
            examples: ["If you put water in the freezer, it freezes.", "Plants die if they aren't watered."],
            watch: "مفيش will خالص في الحالة دي."
          },
          {
            h: "First conditional: if + present simple, will + المصدر",
            rule: ["لموقف حقيقي محتمل في المستقبل. الجزء التاني ممكن يكون أمر أو بفعل modal."],
            examples: ["If it rains tomorrow, I will stay at home.", "If you are ill, don't go to school."],
            watch: "بعد if بنستخدم المضارع، مش will: If it rains، مش If it will rain."
          },
          {
            h: "Second conditional: if + past simple, would + المصدر",
            rule: ["لموقف خيالي في الحاضر أو المستقبل، عكس الواقع."],
            examples: ["If I had enough money, I would lend you.", "If I were you, I wouldn't smoke."],
            watch: "مع كل الضمائر في الحالة دي بنفضل were: If I were you."
          },
          {
            h: "Third conditional: if + past perfect, would have + V3",
            rule: ["لموقف في الماضي حصل فعلاً عكسه، وغالبًا فيه ندم."],
            examples: ["If I had found his number, I would have rung him.", "If she had studied hard, she could have succeeded."],
            watch: "مش would of ولا would have went: دائمًا would have + V3."
          }
        ],
        vocab: [],
        mistakes: [
          { bad: "If it will rain, I will stay at home.", good: "If it rains, I will stay at home.", why: "بعد if مضارع بسيط." },
          { bad: "If I would have known, I would have come.", good: "If I had known, I would have come.", why: "الحالة التالتة: if + past perfect." },
          { bad: "If I was you, I would apologise.", good: "If I were you, I would apologise.", why: "في الحالة التانية بنستخدم were مع كل الضمائر." },
          { bad: "If he studied, he will pass.", good: "If he studied, he would pass. / If he studies, he will pass.", why: "متنفعش تخلط الحالة الأولى بالتانية." },
          { bad: "If you heat ice, it will melt.", good: "If you heat ice, it melts.", why: "حقيقة علمية = حالة صفرية، present في الجزئين." }
        ],
        check: [
          { q: "If you don't water the plants, they ____.", o: ["will die", "die", "would die", "died"], a: 1, why: "حقيقة عامة = zero conditional." },
          { q: "If I ____ my umbrella, I would lend it to you.", o: ["have", "had", "will have", "would have"], a: 1, why: "الحالة التانية: if + past simple." },
          { q: "If she had taken the medicine, she ____ better now.", o: ["would feel", "would have felt", "will feel", "felt"], a: 1, why: "الحالة التالتة: would have + V3." },
          { q: "If you finish early, ____ me.", o: ["call", "will call", "called", "would call"], a: 0, why: "الجزء التاني ممكن يكون أمر: call me." },
          { q: "If it ____ cold tonight, the roads will freeze.", o: ["will be", "is", "was", "were"], a: 1, why: "الحالة الأولى: بعد if مضارع بسيط." },
          { q: "Which sentence talks about an imaginary present, not the past?", o: ["If I had studied, I would have passed.", "If I studied, I would pass.", "If I study, I will pass.", "If you heat ice, it melts."], a: 1, why: "الحالة التانية = حاضر خيالي." }
        ]
      },

      5: {
        en: "Modals: obligation, advice and the passive",
        minutes: 10,
        intro: "درس واحد، بس فيه قرارات كتير بتتلخبط: لازم / مش لازم / ممنوع / كان المفروض. المراجعة بتفصل بينهم بجملة واحدة لكل واحدة، وبعدها أسئلة زي اللي في الامتحان.",
        grammar: [
          {
            h: "must / have to / had to",
            rule: [
              "must = التزام قوي أو نصيحة قوية من المتكلم.",
              "have to = التزام من بره (قانون، شغل، نظام المدرسة). had to = نفس المعنى في الماضي.",
              "mustn't = ممنوع. don't have to = مش لازم (مسموح لكن مش إجباري)."
            ],
            examples: [
              "You must stop smoking. It is very dangerous for your health.",
              "You mustn't smoke in the hospital. It is forbidden.",
              "You don't have to bring your book; I have an extra copy.",
              "I had to wake up early yesterday."
            ],
            watch: "mustn't و don't have to مش نفس الحاجة، والفرق بينهم سؤال شبه مضمون في الامتحان."
          },
          {
            h: "should / should have",
            rule: [
              "should = نصيحة في الحاضر أو المستقبل.",
              "should have + V3 = كان المفروض تعملها في الماضي (نقد أو ندم). shouldn't have = كان المفروض متعملهاش.",
              "بعد الـ modal الفعل مصدر من غير to، والمبني للمجهول: modal + be + V3."
            ],
            examples: [
              "You should drink more water every day.",
              "You should have gone to bed early yesterday.",
              "You shouldn't have slept late last night.",
              "Your lessons should be studied on time."
            ],
            watch: "بعد should الفعل من غير to: should study، مش should to study."
          }
        ],
        vocab: [
          { w: "need to", d: "need فعل عادي لما بييجي بعده to", ex: "She needed to buy a new dress last week." },
          { w: "forbidden", d: "not allowed at all", ex: "Smoking here is forbidden." }
        ],
        mistakes: [
          { bad: "You must to study.", good: "You must study.", why: "بعد must الفعل من غير to." },
          { bad: "You mustn't bring your book; I have one.", good: "You don't have to bring your book.", why: "مش ممنوع، بس مش لازم." },
          { bad: "You should have went to bed early.", good: "You should have gone to bed early.", why: "بعد should have بنستخدم V3: gone." },
          { bad: "I didn't must wake up early.", good: "I didn't have to wake up early.", why: "must مالوش ماضي في النفي، بنستخدم didn't have to." },
          { bad: "Your lessons should study on time.", good: "Your lessons should be studied on time.", why: "الدروس هي اللي بتتذاكر، فمبني للمجهول." }
        ],
        check: [
          { q: "You ____ smoke here. It is forbidden.", o: ["don't have to", "mustn't", "shouldn't have", "needn't"], a: 1, why: "forbidden = ممنوع = mustn't." },
          { q: "You ____ bring your book; I have an extra copy.", o: ["mustn't", "don't have to", "shouldn't", "must"], a: 1, why: "مش لازم، فـ don't have to." },
          { q: "You look tired. You ____ gone to bed early last night.", o: ["should have", "should", "must", "have to"], a: 0, why: "نقد لتصرف في الماضي: should have + V3." },
          { q: "I ____ wake up early yesterday, although it was the weekend.", o: ["must", "had to", "have to", "should"], a: 1, why: "التزام في الماضي: had to." },
          { q: "Your lessons ____ on time.", o: ["should study", "should be studied", "should studied", "should be study"], a: 1, why: "مبني للمجهول بعد modal: should be + V3." },
          { q: "You ____ stop smoking. It is your choice, but it is bad for you.", o: ["must", "should", "have to", "had to"], a: 1, why: "نصيحة بتسيب القرار للشخص = should." }
        ]
      },

      6: {
        en: "Vocabulary review: the words that keep coming back",
        minutes: 8,
        intro: "الوحدة دي كلمات بس، والامتحان بيقيس معناها واستخدامها في جملة. المراجعة بتحط كل كلمة في جملة زي اللي في الامتحان، وبعدها أسئلة على المعنى والاستخدام.",
        grammar: [],
        vocab: [
          { w: "kick off", d: "to begin or start (a meeting, a match, an event)", ex: "The conference will kick off at nine." },
          { w: "paramedics", d: "people who give emergency medical help before a patient reaches hospital", ex: "Paramedics arrived before the ambulance." },
          { w: "prescription", d: "a written order from a doctor for medicine", ex: "The doctor wrote a prescription for antibiotics." },
          { w: "gratitude", d: "thankfulness", ex: "She wrote a letter of gratitude to her teacher." },
          { w: "infrastructure", d: "the basic systems and structures a country needs (roads, power, water)", ex: "The government is investing in roads, bridges and power lines: the country's infrastructure." },
          { w: "standstill", d: "a complete stop", ex: "The storm brought the whole city to a standstill." },
          { w: "mitigate", d: "to make a problem less severe", ex: "Planting trees can mitigate the effects of pollution." },
          { w: "tangible", d: "real and can be touched or clearly seen", ex: "The new plan produced tangible results." }
        ],
        mistakes: [
          { bad: "The doctor gave me a description for my medicine.", good: "The doctor gave me a prescription for my medicine.", why: "prescription = روشتة، description = وصف." },
          { bad: "We must mitigate the problem completely.", good: "We must solve the problem completely. / We must mitigate the effects of the problem.", why: "mitigate = يخفف، مش يحل نهائيًا." },
          { bad: "The city came to standstill.", good: "The city came to a standstill.", why: "التعبير فيه a." },
          { bad: "I have gratitude for you.", good: "I am grateful to you. / I feel gratitude towards you.", why: "الاستخدام الطبيعي: grateful to someone." }
        ],
        check: [
          { q: "The meeting will ____ at nine with a short speech.", o: ["kick off", "kick out", "kick in", "kick up"], a: 0, why: "kick off = يبدأ." },
          { q: "____ are trained to give emergency help before the patient reaches hospital.", o: ["Paramedics", "Pharmacists", "Surgeons", "Dentists"], a: 0, why: "paraphrase of paramedics." },
          { q: "The storm brought the whole city to a ____; nothing moved for hours.", o: ["standstill", "standby", "standpoint", "standard"], a: 0, why: "come to a standstill = يقف تمامًا." },
          { q: "The government is investing in roads, bridges and power lines: the country's ____.", o: ["infrastructure", "institute", "instruction", "instrument"], a: 0, why: "الطرق والكباري والكهرباء = infrastructure." },
          { q: "To ____ a problem means to make it less severe.", o: ["mitigate", "migrate", "motivate", "meditate"], a: 0, why: "mitigate = يخفف." },
          { q: "Something 'tangible' is ____.", o: ["real and can be touched", "imaginary", "very expensive", "difficult to explain"], a: 0, why: "tangible = ملموس." }
        ]
      }
    }
  };

  var CSS = [
    ".rv-wrap{display:flex;flex-direction:column;gap:14px;margin-top:6px}",
    ".rv-hero{background:linear-gradient(160deg,rgba(34,184,207,.14),rgba(10,147,166,.02));border:1px solid #1B2D42;border-radius:18px;padding:16px}",
    ".rv-hero h1{margin:0 0 6px;font-size:1.28rem;line-height:1.5}",
    ".rv-hero .rv-en{color:var(--brand-300);font-size:.84rem;direction:ltr;text-align:start;unicode-bidi:isolate;margin:0 0 8px}",
    ".rv-hero p{margin:0;color:var(--muted);font-size:.88rem;line-height:1.85}",
    ".rv-meta{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
    ".rv-chip{font-size:.74rem;border:1px solid rgba(94,224,245,.3);border-radius:99px;padding:2px 10px;color:#9FC4D6}",
    ".rv-card{background:linear-gradient(180deg,#0C1B2A,var(--navy-900));border:1px solid #1B2D42;border-radius:16px;padding:14px}",
    ".rv-card>h2{margin:0 0 10px;font-size:1rem;display:flex;align-items:center;gap:8px}",
    ".rv-point{border-top:1px dashed #1B2D42;padding-top:10px;margin-top:10px}",
    ".rv-point:first-of-type{border-top:0;padding-top:0;margin-top:0}",
    ".rv-point h3{margin:0 0 6px;font-size:.94rem;color:#BFEFFA;direction:ltr;text-align:start;unicode-bidi:isolate}",
    ".rv-point ul{margin:0;padding-inline-start:18px;font-size:.86rem;line-height:1.9}",
    ".rv-point li{margin-bottom:2px;unicode-bidi:plaintext}",
    ".rv-card>h2::after{display:none}",
    ".rv-form{color:var(--brand-300);font-weight:600}",
    ".rv-ex{margin:8px 0 0;padding:8px 10px;border-radius:10px;background:rgba(34,184,207,.06);border:1px solid rgba(94,224,245,.18)}",
    ".rv-ex div{font-size:.86rem;direction:ltr;text-align:start;unicode-bidi:isolate;line-height:1.8}",
    ".rv-watch{margin:8px 0 0;font-size:.82rem;color:var(--brand-500);line-height:1.8;background:rgba(18,200,220,.08);border-radius:10px;padding:8px 10px;unicode-bidi:plaintext}",
    ".rv-words{display:flex;flex-direction:column;gap:8px}",
    ".rv-word{border:1px solid var(--line);border-radius:11px;padding:8px 10px;background:var(--bg)}",
    ".rv-word b{display:block;direction:ltr;text-align:start;unicode-bidi:isolate;color:var(--brand-300);font-size:.88rem}",
    ".rv-word span{display:block;font-size:.82rem;color:var(--muted);direction:ltr;text-align:start;unicode-bidi:isolate;line-height:1.7}",
    ".rv-word em{display:block;font-size:.8rem;font-style:normal;margin-top:4px;direction:ltr;text-align:start;unicode-bidi:isolate;color:var(--text)}",
    ".rv-mis{border:1px solid var(--line);border-radius:11px;padding:9px 10px;margin-top:8px;background:var(--bg)}",
    ".rv-mis .bad,.rv-mis .good{direction:ltr;text-align:start;unicode-bidi:isolate;font-size:.85rem;line-height:1.7}",
    ".rv-mis .bad{color:#FF8A8A;text-decoration:line-through}",
    ".rv-mis .good{color:#4ADE80;font-weight:700}",
    ".rv-mis .why{font-size:.8rem;color:var(--muted);margin-top:4px;line-height:1.7;unicode-bidi:plaintext}",
    ".rv-q{border:1px solid var(--line);border-radius:12px;padding:10px;margin-top:10px;background:var(--bg)}",
    ".rv-q .stem{direction:ltr;text-align:start;unicode-bidi:isolate;font-size:.88rem;line-height:1.7;margin-bottom:8px}",
    ".rv-opts{display:flex;flex-direction:column;gap:6px}",
    ".rv-opt{display:block;width:100%;text-align:start;font:inherit;font-size:.85rem;padding:9px 11px;border-radius:9px;border:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer;direction:ltr;unicode-bidi:isolate;min-height:40px}",
    ".rv-opt:hover{border-color:rgba(94,224,245,.45)}",
    ".rv-opt.ok{border-color:#4ADE80;background:rgba(74,222,128,.12)}",
    ".rv-opt.no{border-color:#FF8A8A;background:rgba(255,138,138,.1)}",
    ".rv-opt[disabled]{cursor:default;opacity:.95}",
    ".rv-why{margin-top:7px;font-size:.8rem;color:#9FC4D6;line-height:1.75;display:none;unicode-bidi:plaintext}",
    ".rv-why.on{display:block}",
    ".rv-score{margin-top:10px;font-size:.84rem;color:var(--brand-300)}",
    ".rv-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}",
    ".rv-links a{flex:1 1 160px;display:flex;align-items:center;gap:8px;padding:11px 12px;border:1px solid rgba(94,224,245,.3);border-radius:12px;background:rgba(34,184,207,.07);color:var(--text);text-decoration:none;font-size:.86rem;min-height:44px}",
    ".rv-links a span{margin-inline-start:auto;color:#9FC4D6;font-size:.76rem}",
    ".rv-note{font-size:.8rem;color:var(--muted);line-height:1.8}",
    ":root[data-theme=\"light\"] .rv-hero{background:linear-gradient(160deg,#E9F6F8,#F7FCFD);border-color:#CFE0EA}",
    ":root[data-theme=\"light\"] .rv-hero .rv-en{color:var(--brand-600)}",
    ":root[data-theme=\"light\"] .rv-card{background:#fff;border-color:#CFE0EA}",
    ":root[data-theme=\"light\"] .rv-point{border-top-color:#E1ECF3}",
    ":root[data-theme=\"light\"] .rv-point h3{color:#0B5A69}",
    ":root[data-theme=\"light\"] .rv-word b{color:var(--brand-600)}",
    ":root[data-theme=\"light\"] .rv-chip{color:var(--brand-600);border-color:rgba(10,147,166,.35)}",
    ":root[data-theme=\"light\"] .rv-why{color:#4C6B7A}",
    ":root[data-theme=\"light\"] .rv-score{color:var(--brand-600)}",
    "@media(max-width:520px){.rv-hero{padding:13px}.rv-card{padding:12px}.rv-opt{font-size:.83rem}}"
  ].join("\n");

  function style() {
    if (document.getElementById("eng-rv")) return;
    var s = document.createElement("style");
    s.id = "eng-rv";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function has(grade, unit) {
    return !!(DATA[grade] && DATA[grade][unit]);
  }
  function get(grade, unit) {
    return (DATA[grade] && DATA[grade][unit]) || null;
  }

  function build(grade, unit, opts) {
    opts = opts || {};
    var d = get(grade, unit);
    if (!d) return null;
    style();
    var wrap = el("div", "rv-wrap");

    var hero = el("div", "rv-hero");
    hero.appendChild(el("h1", "", "مراجعة الوحدة " + unit));
    hero.appendChild(el("p", "rv-en", d.en));
    hero.appendChild(el("p", "", d.intro));
    var meta = el("div", "rv-meta");
    var chips = [];
    if (d.grammar.length) chips.push(d.grammar.length === 1 ? "قاعدة واحدة" : d.grammar.length + " قواعد");
    if (d.vocab.length) chips.push(d.vocab.length + " كلمة");
    chips.push(d.mistakes.length + " أخطاء شائعة");
    chips.push(d.check.length + " أسئلة تقيس نفسك");
    chips.push("حوالي " + d.minutes + " دقيقة");
    chips.forEach(function (c) { meta.appendChild(el("span", "rv-chip", c)); });
    hero.appendChild(meta);
    wrap.appendChild(hero);

    if (d.grammar.length) {
      var g = el("section", "rv-card");
      g.appendChild(el("h2", "", "القاعدة"));
      d.grammar.forEach(function (p) {
        var box = el("div", "rv-point");
        box.appendChild(el("h3", "", p.h));
        if (p.rule && p.rule.length) {
          var ul = el("ul");
          p.rule.forEach(function (r) { ul.appendChild(el("li", "", r)); });
          box.appendChild(ul);
        }
        if ((p.forms && p.forms.length) || (p.examples && p.examples.length)) {
          var ex = el("div", "rv-ex");
          (p.forms || []).forEach(function (x) { ex.appendChild(el("div", "rv-form", x)); });
          (p.examples || []).forEach(function (x) { ex.appendChild(el("div", "", x)); });
          box.appendChild(ex);
        }
        if (p.watch) box.appendChild(el("p", "rv-watch", "خد بالك: " + p.watch));
        g.appendChild(box);
      });
      wrap.appendChild(g);
    }

    if (d.vocab.length) {
      var v = el("section", "rv-card");
      v.appendChild(el("h2", "", "كلمات الوحدة"));
      var list = el("div", "rv-words");
      d.vocab.forEach(function (w) {
        var row = el("div", "rv-word");
        row.appendChild(el("b", "", w.w));
        row.appendChild(el("span", "", w.d));
        if (w.ex) row.appendChild(el("em", "", w.ex));
        list.appendChild(row);
      });
      v.appendChild(list);
      wrap.appendChild(v);
    }

    var m = el("section", "rv-card");
    m.appendChild(el("h2", "", "أخطاء بتتكرر في الامتحان"));
    d.mistakes.forEach(function (x) {
      var row = el("div", "rv-mis");
      row.appendChild(el("div", "bad", x.bad));
      row.appendChild(el("div", "good", x.good));
      row.appendChild(el("div", "why", x.why));
      m.appendChild(row);
    });
    wrap.appendChild(m);

    var c = el("section", "rv-card");
    c.appendChild(el("h2", "", "اختبر نفسك"));
    c.appendChild(el("p", "rv-note", "اختار إجابة، وهتعرف على طول صح ولا غلط وليه. الأسئلة دي غير أسئلة اختبار نهاية الوحدة، فحل الاتنين."));
    var answered = 0, right = 0;
    var score = el("p", "rv-score", "");
    d.check.forEach(function (q, qi) {
      var box = el("div", "rv-q");
      box.appendChild(el("div", "stem", (qi + 1) + ") " + q.q));
      var opts = el("div", "rv-opts");
      var why = el("p", "rv-why", q.why);
      var done = false;
      q.o.forEach(function (text, oi) {
        var b = el("button", "rv-opt", text);
        b.type = "button";
        b.addEventListener("click", function () {
          if (done) return;
          done = true;
          answered++;
          if (oi === q.a) { b.classList.add("ok"); right++; }
          else {
            b.classList.add("no");
            var good = opts.children[q.a];
            if (good) good.classList.add("ok");
          }
          Array.prototype.forEach.call(opts.children, function (x) { x.disabled = true; });
          why.classList.add("on");
          score.textContent = "جاوبت " + answered + " من " + d.check.length + " · صح " + right;
        });
        opts.appendChild(b);
      });
      box.appendChild(opts);
      box.appendChild(why);
      c.appendChild(box);
    });
    c.appendChild(score);
    wrap.appendChild(c);

    var links = el("div", "rv-links");
    if (opts.examLink) {
      var a = el("a", "", "اختبار نهاية الوحدة " + unit);
      a.href = "#";
      a.appendChild(el("span", "", "ابدأ"));
      a.addEventListener("click", function (ev) { ev.preventDefault(); opts.examLink(); });
      links.appendChild(a);
    }
    if (opts.backLink) {
      var b2 = el("a", "", "رجوع للدروس");
      b2.href = opts.backLink;
      b2.appendChild(el("span", "", "الكورس"));
      links.appendChild(b2);
    }
    if (links.children.length) wrap.appendChild(links);
    return wrap;
  }

  window.EngUnitReview = { has: has, get: get, build: build, units: function (grade) { return Object.keys(DATA[grade] || {}).map(Number); } };
})();
