window.MANAWA_MARAMATAKA = {
  source: {
    title: 'Plan your life by the maramataka',
    hostedBy: 'Te Papa',
    url: 'https://blog.tepapa.govt.nz/2020/07/21/plan-your-life-by-the-maramataka/'
  },

  // Grouped in wheel order, beginning at Whiro.
  // These are named lunar nights, not Gregorian dates.
  groups: [
    {
      nights: ['Whiro'],
      guidance: 'Lowest energy',
      onMat: 'Take a few quiet breaths, choose supported rest, or take today off.',
      intention: 'Rest is enough today.'
    },
    {
      nights: ['Tirea'],
      guidance: 'Give back',
      onMat: 'Keep your practice simple and make time for one small act of care.',
      intention: 'What can I offer without overextending myself?'
    },
    {
      nights: ['Ohoata', 'Ouenuku', 'Okoro'],
      guidance: 'Moderate–high energy',
      onMat: 'Try Morning Wake-Up or a few Half Sun Salutations if you feel like moving.',
      intention: 'I can build momentum without rushing.'
    },
    {
      nights: ['Tamatea a Ngana', 'Tamatea a Hotu', 'Tamatea a Io'],
      guidance: 'Fishing',
      onMat: 'Try a steady balance practice. Take your time before changing sides.',
      intention: 'I can pause and pay attention.'
    },
    {
      nights: ['Tamatea Kai Ariki'],
      guidance: 'Give back',
      onMat: 'Leave a little room in your day for someone else. Keep your own practice as short as you need.',
      intention: 'A small act of care counts.'
    },
    {
      nights: ['Huna', 'Ariroa', 'Hotu'],
      guidance: 'Low energy',
      onMat: 'Try Evening Wind Down or a short floor sequence. Skip any shape that asks too much today.',
      intention: 'I can do less and still make time for myself.'
    },
    {
      nights: ['Mawharu', 'Atua', 'Ohua'],
      guidance: 'Planting',
      onMat: 'Choose one movement you’d like to return to. Practise it gently rather than adding more.',
      intention: 'What small habit would I like to grow?'
    },
    {
      nights: ['Oturu', 'Rakaunui', 'Rakaunui ma Tohi'],
      guidance: 'High energy',
      onMat: 'If you feel up for it, try Gentle Warrior Vinyasa. Keep your breath easy and rest when you need to.',
      intention: 'I can use my energy without using it all up.'
    },
    {
      nights: ['Takirau'],
      guidance: 'Give back',
      onMat: 'Take a few quiet breaths before deciding where your time and attention could help.',
      intention: 'Where could a little care make a difference?'
    },
    {
      nights: ['Okie', 'Korekore te Whiwhia', 'Korekore te Rawea'],
      guidance: 'Low energy',
      onMat: 'Choose an easy stretch, a comfortable rest, or no mat practice at all.',
      intention: 'I don’t have to push through.'
    },
    {
      nights: ['Korekore Piri nga Tangaroa', 'Tangaroa a Mua', 'Tangaroa a Roto'],
      guidance: 'Training in, near, on water / Fishing',
      onMat: 'If you’re practising on the mat, try a familiar flow and notice how you shift your weight.',
      intention: 'I can stay steady while moving.'
    },
    {
      nights: ['Tangaroa Kio Kio', 'Otane', 'Orongonui'],
      guidance: 'Planting / Bush days / Give back',
      onMat: 'If it suits your day, take your movement outside or do a short standing practice near an open window.',
      intention: 'I can notice what’s happening around me.'
    },
    {
      nights: ['Omauri', 'Mutuwhenua'],
      guidance: 'Lowest energy',
      onMat: 'Give yourself permission to keep things quiet. A comfortable rest is a complete choice.',
      intention: 'I can leave some space unfilled.'
    }
  ]
};

// New Zealand calendar date → lunar night, using the Te Papa dial
// alignment chosen for this app. Night names must match groups above.
window.MANAWA_MARAMATAKA.nightsByDate = {
  // Add confirmed entries here in this format:
  // 'YYYY-MM-DD': 'Rakaunui',
};

