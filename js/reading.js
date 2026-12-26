/* دروس القراءة: قطعة قراءة مستقلة مستوحاة من نص الاستماع بنفس الموضوع، مع سؤالين
   فهم وكلمات صعبة بمعناها بالإنجليزي (مفيش ترجمة — نفس قاعدة الاستماع).
   البيانات هنا بس؛ إضافة درس = عنصر جديد في المصفوفة. */
(function () {
  "use strict";
  function R(slug, level, title, passage, q1, o1, a1, q2, o2, a2, vocab) {
    return { slug: slug, level: level, title: title, passage: passage,
             qs: [{ stem: q1, opts: o1, ans: a1 }, { stem: q2, opts: o2, ans: a2 }],
             vocab: vocab };
  }
  var ROWS = [
    R('telephone', 'A1', 'The Wrong Number',
      'A man calls a house and asks for Mary. The woman who answers says, "I am sorry, you have the wrong number." The man says, "Oh, is this 6855290?" The woman answers, "No, it is not. I am sorry." The man thanks her and ends the call. Wrong numbers happen all the time. The best thing to do is to say sorry, check the number, and call again.',
      'Why does the woman say "wrong number"?', ['The man called a different house.', 'Mary was not at home.', 'The line was busy.'], 0,
      'What does the man do next?', ['He says sorry and ends the call.', 'He calls again at once.', 'He asks for another person.'], 0,
      [['wrong number', 'a telephone call to a house that is not the one you wanted'],
       ['answer', 'to pick up the phone when it rings'],
       ['end the call', 'to stop talking on the phone']]),
    R('a1-01-request-from-your-boss', 'A1', 'A Request From Your Boss',
      'A boss sends a short message to an employee. She asks him to finish the report before Friday and to send it by email. The employee answers that he needs two more days because one part of the data is missing. The boss agrees and moves the meeting to Monday. Good offices work like this: people say what they need, and they say it early.',
      'What does the boss want?', ['The report before Friday.', 'A new meeting room.', 'Two more days of holiday.'], 0,
      'Why does the employee ask for more time?', ['Some data is missing.', 'He is on holiday.', 'The email did not work.'], 0,
      [['report', 'a written document about a piece of work'],
       ['missing', 'not there, absent'],
       ['move a meeting', 'to change the day or time of a meeting']]),
    R('a1-12-the-first-english-class', 'A1', 'The First English Class',
      'The teacher welcomes a new class and gives the important information. The room is 13, on the first floor. The class meets twice a week, on Monday and Wednesday, from 4.30 to 6 p.m. Students must arrive on time. The teacher has an office hour on Friday at 6 p.m. in room 7B for questions. The course starts on 13 March and ends on 20 May. Everyone needs the level 1 student book, and photocopies are not allowed.',
      'When does the class meet?', ['Monday and Wednesday.', 'Tuesday and Thursday.', 'Friday only.'], 0,
      'What does every student need?', ['The level 1 student book.', 'A photocopy of the book.', 'A new computer.'], 0,
      [['office hour', 'a fixed time when a teacher is available for questions'],
       ['on time', 'not early and not late'],
       ['photocopy', 'a copy of a document made by a machine']]),
    R('a2-01-a-morning-briefing', 'A2', 'A Morning Briefing',
      'A manager gives a quick briefing. The head of department is leaving at the end of the week, and his replacement starts next month. The staff car park will be closed for a few weeks because of building work, so drivers can use the church car park. People who arrive before 8.30 use the small car park on Brown Street; after that they go to the church. Cars must leave the church before 6 p.m. The canteen no longer takes cash: staff pay with a phone or a company card, and the amount comes off their salary at the end of the month.',
      'Where should a driver who arrives at 9 a.m. park?', ['In the church car park.', 'In the small car park on Brown Street.', 'In the canteen car park.'], 0,
      'How can staff pay in the canteen now?', ['With a phone or a company card.', 'With cash only.', 'With a paper ticket.'], 0,
      [['briefing', 'a short meeting where information is given'],
       ['replacement', 'the person who takes another person\'s job'],
       ['cashless', 'paid without using notes or coins']]),
    R('a2-03-changing-a-meeting-time', 'A2', 'Changing a Meeting Time',
      'Lucy asks Anna to move next Tuesday\'s meeting. Anna offers the afternoon or earlier in the morning, and they agree on 9 o\'clock because Lucy has another meeting at 12. Anna says she will email everyone to confirm the new time. Lucy\'s report is ready, and she is looking forward to presenting it. Anna is glad the meeting does not have to be cancelled.',
      'Why does Lucy want to change the time?', ['She has another meeting at 12.', 'She is on holiday.', 'She has not written her report.'], 0,
      'Who will tell everyone about the new time?', ['Anna, by email.', 'Lucy, by phone.', 'Sven, in person.'], 0,
      [['move a meeting', 'to change the time of a meeting'],
       ['confirm', 'to say that something is now certain'],
       ['cancel', 'to decide that something will not happen']]),
    R('a2-06-four-conversations', 'A2', 'Four Short Conversations',
      'Four short conversations show how people speak in daily life. In the first, two friends decide where to eat. In the second, a woman asks for directions to the station. In the third, a student asks a teacher for more time. In the fourth, a man books a table for two. In every conversation, the speakers are polite, they ask short questions, and they check that the other person understands.',
      'What do the four conversations have in common?', ['The speakers are polite and check understanding.', 'They all happen in a restaurant.', 'They are all about work.'], 0,
      'What does the woman in the second conversation want?', ['Directions to the station.', 'A table for two.', 'More time for homework.'], 0,
      [['directions', 'instructions that tell you how to get to a place'],
       ['polite', 'behaving in a kind and correct way'],
       ['book a table', 'to reserve a table in a restaurant']])
  ];
  var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  var NAMES = { A1: 'A1 · مبتدئ', A2: 'A2 · أساسي', B1: 'B1 · متوسط', B2: 'B2 · فوق المتوسط', C1: 'C1 · متقدم', C2: 'C2 · إتقان' };
  var GROUPS = LEVELS.map(function (lv) {
    return { level: lv, t: NAMES[lv], rows: ROWS.filter(function (r) { return r.level === lv; }) };
  }).filter(function (g) { return g.rows.length; });
  window.ENG_READING = GROUPS;
  window.ENG_READING_ALL = ROWS;
})();
