const fs = require('fs');
const B = process.env.BASE || 'https://h2enud-ip-44-243-161-45.tunnelmole.net';
(async () => {
  const img = 'data:image/jpeg;base64,' + fs.readFileSync('demo/tower.jpg').toString('base64');
  const up = await (await fetch(B + '/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl: img }) })).json();
  const room = await (await fetch(B + '/api/room', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
  const quiz = {
    title: 'كويز المكتب — الأربعاء',
    questions: [
      { id: 'q1', text: 'البرج اللي في الصورة ده في أي مدينة؟', image: up.url, timer: 20, correctId: 'p1',
        options: [{ id: 'p1', text: 'باريس' }, { id: 'p2', text: 'لندن' }, { id: 'p3', text: 'روما' }, { id: 'p4', text: 'برشلونة' }] },
      { id: 'q2', text: 'كام ثانية في ربع ساعة؟', image: null, timer: 15, correctId: 's1',
        options: [{ id: 's1', text: '900' }, { id: 's2', text: '600' }, { id: 's3', text: '1200' }] },
      { id: 'q3', text: 'أنهي واحد من دول مش من Google؟', image: null, timer: 20, correctId: 'g3',
        options: [{ id: 'g1', text: 'Nano Banana' }, { id: 'g2', text: 'Veo' }, { id: 'g3', text: 'Claude' }, { id: 'g4', text: 'Gemini' }] }
    ]
  };
  const r = await fetch(B + '/api/room/' + room.code + '/quiz', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-host-token': room.hostToken }, body: JSON.stringify(quiz) });
  console.log(JSON.stringify({ code: room.code, host: room.hostUrl, join: room.joinUrl, image: up.url, saveStatus: r.status }, null, 1));
})();
