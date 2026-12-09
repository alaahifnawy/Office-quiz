// Creates a fresh demo room of opinion polls (majority vote, no right answer).
const B = process.env.BASE || 'http://localhost:3111';
(async () => {
  const room = await (await fetch(B + '/api/room', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
  const quiz = {
    title: 'كويز المكتب — تصويت الأغلبية',
    questions: [
      { id: 'q1', text: 'مين أكتر واحد في المكتب مش بيهمه حد؟', timer: 20,
        options: [{ id: 'a1', text: 'محمد عثمان' }, { id: 'a2', text: 'سيد رحيم' }, { id: 'a3', text: 'أحمد' }, { id: 'a4', text: 'كريم' }] },
      { id: 'q2', text: 'أحلى حاجة في المكتب؟', timer: 15,
        options: [{ id: 'b1', text: 'القهوة' }, { id: 'b2', text: 'الأكل يوم الخميس' }, { id: 'b3', text: 'قعدة الضحك' }, { id: 'b4', text: 'الخروجة بعد الشغل' }] },
      { id: 'q3', text: 'أكتر حاجة بتضايق في الشغل؟', timer: 20,
        options: [{ id: 'c1', text: 'الاجتماعات' }, { id: 'c2', text: 'الإيميلات' }, { id: 'c3', text: 'الزنقة في الطريق' }, { id: 'c4', text: 'مفيش حاجة' }] },
    ],
  };
  const r = await fetch(B + '/api/room/' + room.code + '/quiz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-host-token': room.hostToken },
    body: JSON.stringify(quiz),
  });
  console.log(JSON.stringify({ code: room.code, hostToken: room.hostToken, saveStatus: r.status }, null, 1));
})();
