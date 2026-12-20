-- واجبات الدروس بقت صفوف في assignments (18 واجب لتالتة ثانوي) عشان التسليم يروح طابور التصحيح
begin;
alter table public.assignments add column if not exists unit smallint;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Present Simple: my school day','اكتب عن يومك الدراسي بالمضارع البسيط، وبعدها حوّل جُمل من اللي كتبته.

1. Write 8 sentences about your school day. Use at least 5 different verbs.
2. Turn 3 of the sentences into negatives with don''t / doesn''t.
3. Turn 3 other sentences into questions with Do / Does.
4. Underline every verb that ends in -s or -es and write next to it why it takes -s.',1,true,1,'Model: I get up at six o''clock. My sister helps my mother in the kitchen. I don''t eat breakfast at school. Does your school start at eight?
The -s appears only when the subject is he, she or it: my sister helps, the bus leaves.
After don''t / doesn''t the verb goes back to the base form: doesn''t eat, not doesn''t eats.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Personal Identity: a person I admire','اكتب فقرة عن شخص بتعرفه، واستخدم كلمات درس الهوية.

1. Write 6 sentences about a person you admire: who they are, what they do every day, and why you admire them.
2. Use these four words from the lesson: unique, confidence, weakness, encourage.
3. Use the Present Simple in every sentence.
4. Underline one sentence where you used doesn''t, and one where you used a question.',1,true,200,'Check that every he / she / it verb has -s.
Check the four words are used with their right form: confidence (noun), encourage (verb), weakness (noun), unique (adjective).
Model: My uncle is a nurse. He works in a big hospital and he never loses his confidence. He encourages young nurses and he says every person is unique.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','المعاصر exercises: the ones I got wrong','رجّع على تدريبات الحصة، واكتب تاني الأسئلة اللي غلطت فيها.

1. Open the exercises we solved and mark the questions you answered wrong.
2. Write each wrong question again in your notebook with the correct answer.
3. Next to each one, write one line: why was it wrong? (the -s, doesn''t, since / for, been / gone...)
4. Write 5 new sentences of your own using the same five rules.',1,true,201,'If you wrote ''doesn''t drinks'' the reason is: after doesn''t the verb is base.
If you wrote ''for 2019'' the reason is: since + a starting point.
If you wrote ''has went'' the reason is: the V3 of go is gone.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Present Perfect: have you ever...?','اعمل قائمة تجارب، واسأل حد في البيت عنها.

1. Write 8 questions with Have you ever...? about travel, food, sport and school.
2. Ask a family member the questions and write their short answers (Yes, I have. / No, I''ve never...).
3. Write 6 sentences about the answers using have / has + V3.
4. Use each of these once: ever, never, just, already, yet, twice.',1,true,202,'Questions: Have you ever eaten sushi? Has he ever been to Alexandria?
Answers: She has never tried Japanese food. He has just come back from Cairo.
Remember: the V3 of eat is eaten, of go is gone / been, of see is seen.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Present Perfect: for, since, been and gone','اكتب عن التغييرات اللي حصلت في حياتك وبلدك.

1. Write 4 sentences with for + a period of time (for three years, for two months).
2. Write 4 sentences with since + a starting point (since 2020, since I was ten).
3. Write 2 sentences with has / have been to and 2 with has / have gone to.
4. Write a short paragraph (4 sentences) about how your town has changed.',1,true,203,'for three years / since 2022: never ''for 2022''.
been to = went and came back. gone to = is there now: She has gone to the market, so she isn''t home.
Model paragraph: My town has changed a lot. They have built a new bridge since 2021. The old market has become a mall, and many families have moved to the new district.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Sports: a word map','اعمل خريطة كلمات لدرس الرياضة.

1. Choose 10 words from the lesson (championship, discipline, individual, inspiration, refreshed, cheer for, take part, achievement, beat, win).
2. For each word write: the meaning in English, and one sentence of your own.
3. Write the opposite or the other word form for 4 of them (encourage / discourage, achieve / achievement).
4. Summarise the reading of the two lessons in 4 sentences.',2,true,204,'Check the pairs: beat + a team / win + a match or a cup; individual sport / team sport; encourage / discourage.
A good summary answers: what is the text about, who is in it, what happens, and why it matters.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Lesson 3: questions and word families','حوّل درس الحصة لأسئلة، واجمع عائلات الكلمات.

1. Read the lesson text again and write 5 comprehension questions with their answers.
2. Write 5 words from the text and give the noun, verb and adjective form of each where they exist.
3. Find 3 words with a prefix that changes the meaning (un-, dis-, im-) and explain each.',2,true,205,'Model question: Why did the Japanese people give Mohamed Rashwan an award?: Because he refused to attack his opponent''s injury.
Word families: achieve → achievement → achievable; inspire → inspiration → inspiring.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','The Olympic Games: a fact sheet','اعمل ورقة حقائق عن الألعاب الأولمبية من القراءة.

1. Write 6 facts about the ancient Olympic Games from the lesson, each in your own words.
2. Write 3 facts about the modern Olympic Games.
3. Write one sentence about the prize in ancient times and one about the prize today.
4. Write 2 sentences comparing the ancient and the modern games, using although.',2,true,206,'Ancient facts: started to spread peace and friendship; only boys and men competed; the prize was a crown of olive leaves; the games were held in Greece.
Model: Although the ancient games were only for men, the modern games include women in every sport.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Sports part 2: beat, win and word forms','رتّب الكلمات اللي بتتلخبط، واكتب عن ماتش حقيقي.

1. Make a table with two columns: beat / win, and put 5 sentences in the right column.
2. Write 5 sentences about a real match you watched, using beat, won, cheered for, refreshed, take part in.
3. Write 3 sentences with although, where and a singular verb after athletics.',2,true,207,'Our team beat the other team and won the cup. Everyone cheered for the players.
Athletics is my favourite sport. This is the stadium where the final was played.
Although the players were tired, they did not stop.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Skills: a paragraph and a dialogue','اكتب براجراف بالمخطط اللي في الحصة، وحوار قصير.

1. Write a paragraph (100-120 words) about a sport you love: a topic sentence, three supporting sentences with examples, and a conclusion.
2. Use at least 6 words from the unit.
3. Write a dialogue (6 lines) between a student and a club receptionist who is booking a sports course.
4. Check every sentence starts with a capital letter and ends with a full stop.',2,true,208,'Topic sentence model: Football is more than a game for me, because it taught me discipline and teamwork.
A good paragraph has one idea, examples that support it, and a short conclusion that returns to the topic.
Dialogue model: ''Good morning, I''d like to join the swimming course.'' / ''Of course. Which days suit you?''','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Used to: then and now','قارن بين زمان ودلوقتي في حياتك وحياة حد أكبر منك.

1. Write 6 sentences about yourself: I used to ... , but now I ... .
2. Write 3 questions with Did you use to...? and ask an older family member, then write their answers.
3. Write 2 negative sentences with didn''t use to.
4. Write 1 sentence with be used to + ing to show something you are used to now.',3,true,209,'I used to play football in the street, but now I play in a club.
Did you use to walk to school?: Yes, I did. I didn''t use to take the bus.
I am used to studying at night now.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Story chapter 1: characters and events','اعمل كروت شخصيات وترتيب أحداث الفصل الأول.

1. Write a card for Professor Aronnax, Conseil and Ned Land: who they are, their job, and one thing they did.
2. Write the six main events of chapter 1 in the right order.
3. Answer in one sentence: what was the monster really?
4. Write 3 predictions for chapter 2 using will.',3,true,210,'Aronnax: a French marine scientist who joined the search for the creature. Conseil: his loyal servant. Ned Land: a Canadian harpooner.
Events: ships report a huge sea monster → the government sends a ship → Aronnax, Conseil and Ned Land join → the crew fires at the creature → the creature hits the ship → the three fall into the sea.
The monster was a submarine built by humans, commanded by Captain Nemo.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Zero conditional: facts and habits','اكتب حقائق علمية وعادات بشرط الحالة الصفرية.

1. Write 4 sentences with general facts: If you heat ice, ... .
2. Write 3 sentences about your own habits: If I sleep late, ... .
3. Make 2 of your sentences negative.
4. Check that both halves are in the Present Simple.',4,true,211,'If you heat ice, it melts. If you don''t water a plant, it dies.
If I sleep late, I miss the bus. If I miss the bus, I walk to school.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','First conditional: my plans for tomorrow','خطّط لبكرة بجُمل الحالة الأولى.

1. Write 5 sentences about your real plans: If I finish my homework early, I will ... .
2. Write 2 promises to a friend with will.
3. Write 1 sentence where the result is an order: If you come late, ... .
4. Check that the if-clause has no will.',4,true,212,'If it rains tomorrow, I will study at home.
If you come late, wait for me outside.
Never: If it will rain.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Second conditional: if I were...','اكتب أحلام وخيالات بجُمل الحالة الثانية.

1. Write 5 sentences starting with If I had ... or If I were ... .
2. Write 3 pieces of advice with If I were you, I would ... .
3. Write 1 sentence about a place you would visit if you could.
4. Check that the if-clause is in the Past Simple and the result has would / could / might.',4,true,213,'If I had a million pounds, I would build a school in my village.
If I were you, I would apologise to him.
If I could travel anywhere, I would go to Japan.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Third conditional: what I would have done','ارجع لحاجة حصلت في الماضي واكتب بدائلها.

1. Think of a day that went wrong. Write 5 sentences about what would have happened if you had done something different.
2. Use the past perfect in the if-clause and would have + V3 in the result.
3. Rewrite 3 of them as regrets with should have / shouldn''t have.
4. Check every V3: gone, seen, taken, made, written.',4,true,214,'If I had set my alarm, I would have arrived on time.
Regret form: I should have set my alarm.
Never: If I would have set my alarm.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Modals: rules and advice','اعمل لوحة قواعد للمدرسة، ونصائح، وندم على الماضي.

1. Write 6 school rules with must, mustn''t, have to, don''t have to.
2. Write 4 pieces of advice with should / shouldn''t.
3. Write 2 regrets about last week with should have / shouldn''t have + V3.
4. Write 2 sentences with the passive after a modal: should be + V3.',5,true,215,'Students must wear the uniform. You mustn''t run in the corridor. You don''t have to bring your own laptop.
You should revise every day. You shouldn''t sleep after midnight.
You should have gone to bed early. The classroom should be cleaned every day.','homework') on conflict do nothing;
insert into public.assignments(grade,title,description,unit,published,position,model_answer,grp) values ('grade12','Vocabulary review: word cards','اعمل كروت للكلمات الثمانية، واستخدم خمسة منهم في فقرة.

1. Write a card for each word: kick off, paramedics, prescription, gratitude, infrastructure, standstill, mitigate, tangible.
2. On each card: the meaning in English and one sentence of your own.
3. Write one synonym or opposite for 4 of the words.
4. Write a paragraph (60-80 words) using 5 of the words.',6,true,217,'kick off = start; gratitude = thankfulness; standstill = a complete stop; mitigate = make less severe; tangible = real and can be touched.
Model: The storm brought the city to a standstill. Paramedics could not reach the hospital quickly, and the government promised to improve the infrastructure so it could mitigate such problems in future.','homework') on conflict do nothing;
commit;