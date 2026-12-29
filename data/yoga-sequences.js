window.MANAWA_YOGA_SEQUENCES = {
  version: 1,
  sequences: [
    {
      id: 'sun-salutation-a-adapted',
      name: 'Sun Salutation A — accessible adaptation',
      tradition: 'Surya Namaskar',
      type: 'recognised_sequence',
      status: 'adapted',
      description: 'A gentle adaptation inspired by Sun Salutation, not a canonical lineage-specific version.',
      energy: 'warming',
      poses: [
        'mountain-pose', 'mountain-with-overhead-reach',
        'standing-forward-fold', 'half-lift', 'low-lunge',
        'downward-facing-dog', 'low-lunge', 'half-lift',
        'standing-forward-fold', 'mountain-pose'
      ],
      repeatable: true
    },
    {
      id: 'moon-salutation-inspired',
      name: 'Moon Salutation — inspired flow',
      tradition: 'Chandra Namaskar',
      type: 'recognised_sequence',
      status: 'inspired_adaptation',
      description: 'A MANAWA adaptation inspired by side-to-side Moon Salutation patterns.',
      energy: 'cooling',
      poses: [
        'mountain-pose', 'standing-side-stretch', 'wide-stance-sway',
        'goddess-pose', 'supported-side-lunge', 'wide-leg-forward-fold',
        'supported-side-lunge', 'goddess-pose', 'wide-stance-sway',
        'standing-side-stretch', 'mountain-pose'
      ],
      repeatable: true
    },
    {
      id: 'gentle-vinyasa-wave',
      name: 'Gentle Vinyasa Wave',
      tradition: 'Vinyasa',
      type: 'flow_pattern',
      status: 'manawa_curated',
      description: 'A modern MANAWA flow, not a fixed traditional series.',
      energy: 'warming',
      poses: [
        'tabletop-pose', 'cat-cow', 'downward-facing-dog', 'low-lunge',
        'half-split', 'low-lunge', 'downward-facing-dog',
        'wide-knee-child-s-pose'
      ],
      repeatable: true
    }
  ]
};

// Timed yoga sequences: used by the updated practice builder in app.js.
// Seconds are suggested cue times, including movement or transition where
// described. They aren't a requirement to hold a pose until the timer ends.
// Instructions and illustrations should be reviewed by a qualified yoga teacher.
(() => {
  const step = (id, seconds, cue, props = []) => ({ id, seconds, cue, props });
  const sides = ['right', 'left'];
  const both = (id, seconds, cue, props = []) =>
    sides.map(side => step(id, seconds, cue(side), props));

  const mountain = (seconds = 15, cue = 'Stand tall. Let your arms rest and breathe naturally.') =>
    step('mountain-pose', seconds, cue);

  const rolls = step('shoulder-rolls', 35,
    'Circle your shoulders slowly in both directions. Keep the circles small if you prefer.');

  const sideReach = step('standing-side-to-side-reach', 35,
    'Reach one arm up at a time, alternating sides slowly. Keep the arms low if that feels better.');

  const tabletop = step('tabletop-pose', 15,
    'Come onto hands and knees and pause. Pad your knees if helpful.');

  const cat = step('cat-cow', 45,
    'On hands and knees, inhale to lift the chest gently and exhale to round. Repeat for a few easy cycles.');

  const thread = both('thread-the-needle', 25, side =>
    `From hands and knees, slide the ${side} arm under the other. Keep the reach small. Return to hands and knees before moving on.`);

  const dog = step('downward-facing-dog', 18,
    'From hands and knees, tuck your toes and lift your hips. Keep your knees soft. Lower to hands and knees early if you need a break.');

  const lunge = (side, seconds = 25) => step('low-lunge', seconds,
    `From hands and knees, bring the ${side} foot forwards, using a hand to guide it if needed. Keep the back knee down and take a short stance. Use blocks if helpful, or rest your hands on your front thigh if steady.`);

  const reach = step('mountain-with-overhead-reach', 8,
    'Inhale and reach up only as far as comfortable.');

  const fold = step('standing-forward-fold', 8,
    'Exhale and hinge forwards with soft knees. Rest hands on thighs or shins.');

  const lift = step('half-lift', 8,
    'Inhale and lengthen the spine with hands on thighs or shins.');

  const rise = step('mountain-with-overhead-reach', 10,
    'Soften your knees and rise to standing. Let your arms float up if comfortable.');

  const chair = step('chair-pose', 12,
    'Bend your knees a little and send your hips back. Come upright whenever you need a break.');

  const halfSun = [reach, fold, lift, fold, rise, mountain(6)];

  const toSeat = step('easy-seat', 25,
    'Take your time coming down to sit. Use a stable support if helpful.');

  const lower = step('constructive-rest', 25,
    'Come down to sit if needed, then roll onto your back with knees bent and feet on the mat.');

  const settle = (seconds = 45) => step('constructive-rest', seconds,
    'Lie on your back with knees bent and feet on the mat. Let your breathing settle.');

  const rest = (seconds = 120) => step('savasana', seconds,
    'Rest on your back with legs long or knees bent, whichever feels easier. When ready to finish, roll to one side and sit up slowly.');

  const butterfly = (seconds = 35) => step('bound-angle', seconds,
    'Sit with soles together and let the knees open naturally. Move feet farther away if helpful. Don’t press the knees down.');

  const figureFour = (seconds = 35) => both('reclined-figure-four', seconds, side =>
    `On your back, cross the ${side} ankle over the opposite thigh. Keep the bottom foot down or draw the legs in a little. Uncross before moving on.`);

  const twist = (seconds = 30) => both('supine-twist', seconds, side =>
    `Let your bent knees move a little to the ${side}. Use a cushion if helpful. Return to centre before moving on.`);

  const tree = both('tree-pose', 20, side =>
    `Keep the ${side} foot grounded. Use the other toes as a kickstand, or place that foot at your ankle or calf, not on the knee. Step down to reset. Use a wall for support if helpful.`);

  const triangle = side => step('triangle-pose', 22,
    `Turn the ${side} foot out if needed. Reach over that leg and rest the lower hand on your shin or a block. Keep the knee soft.`);

  const warriorRound = sides.flatMap(side => [
    step('warrior-ii', 22,
      `Take a wide stance with the ${side} foot turned out. Bend that knee a little and open your arms.`),
    step('reverse-warrior', 12,
      `Keep the ${side} knee softly bent. Turn the front palm up and reach gently overhead.`),
    step('extended-side-angle', 18,
      `Come back through Warrior II, then rest the ${side} forearm lightly on the front thigh.`),
    triangle(side),
    mountain(12, 'Come upright, step your feet together and take an easy breath.')
  ]);

  const sunA = [
    reach, fold, lift,
    step('tabletop-pose', 20,
      'Bend your knees and bring your hands to the mat if comfortable. Step back one foot at a time and lower your knees. Take an extra breath if needed.'),
    dog,
    step('standing-forward-fold', 18,
      'Soften your knees and take small steps towards your hands. Pause in a soft fold with hands on thighs or shins. Take more time if you need it.'),
    lift, fold, rise, mountain(6)
  ];

  const sunB = [
    chair, fold, lift, rise,
    ...sides.flatMap(side => [
      step('warrior-i', 25,
        `Keep the ${side} foot forwards and step the other foot back. Ground the back heel if comfortable, soften the front knee and keep hands on hips or reach up.`),
      mountain(10, 'Step in and stand tall before changing sides.')
    ]),
    chair, mountain(8)
  ];

  const star = step('star-pose', 10,
    'Face the long edge of the mat with your feet wide. Open your arms or keep hands on hips.');

  const goddess = step('goddess-pose', 15,
    'Turn toes slightly out and bend both knees a little. Keep your torso upright.');

  const sway = step('wide-stance-sway', 30,
    'Face the long edge with feet wide and knees soft. Shift gently right, through centre, then left. Stay high.');

  const moonRound = [
    star, goddess, star, triangle('right'), star, sway,
    triangle('left'), star, goddess, star,
    mountain(15, 'Step feet in and let your arms rest.')
  ];

  const hipRound = sides.flatMap(side => [
    lunge(side, 30),
    step('half-split', 25,
      `With the ${side} leg forwards, shift your hips back. Keep the front knee soft and place your hands on blocks.`, ['blocks']),
    step('low-lunge', 15,
      `Bend the ${side} knee again and shift gently forwards. Keep the back knee down and your hands on blocks.`, ['blocks']),
    step('lizard-pose-preparation', 25,
      `Move the ${side} foot a little wider. Keep the back knee down and your hands on blocks. Stay high.`, ['blocks']),
    tabletop
  ]);

  const practice = (
    title, description, feeling, intensity, warm, main, cool, finish,
    maxRounds = 1, status = 'manawa_curated'
  ) => ({
    title, description, feeling, intensity, warm, main, cool, finish,
    maxRounds, status
  });

  window.MANAWA_PRACTICES = {
    morning: practice(
      'Morning Wake-Up',
      'Easy spine movement, half salutations and standing work.',
      ['energised', 'stiff', 'grounded'], 'steady',
      [cat, mountain(25, 'Come up to standing slowly, using support if needed.'), sideReach],
      [...halfSun, ...warriorRound],
      [lower, ...twist()],
      [rest(150)],
      4
    ),

    sun: practice(
      'Sun Salutation A — accessible adaptation',
      'A step-back round through hands and knees, without Chaturanga or cobra.',
      ['energised', 'grounded'], 'steady',
      [mountain(25), rolls, ...halfSun],
      sunA,
      [lower, ...figureFour()],
      [rest(120)],
      6, 'adapted'
    ),

    'sun-b': practice(
      'Sun Salutation B — standing adaptation',
      'A B-inspired standing round with Chair and Warrior I on both sides.',
      ['energised', 'grounded'], 'steady',
      [mountain(25), sideReach, ...halfSun],
      sunB,
      [lower, ...twist()],
      [rest(120)],
      6, 'adapted'
    ),

    moon: practice(
      'Moon Salutation — inspired flow',
      'A slow side-to-side pattern with Star, Goddess and Triangle.',
      ['grounded', 'unsettled', 'stiff'], 'gentle',
      [mountain(30), rolls, sideReach],
      moonRound,
      [toSeat, butterfly(), lower, ...twist()],
      [rest(150)],
      4, 'inspired_adaptation'
    ),

    vinyasa: practice(
      'Gentle Warrior Vinyasa',
      'An adapted Sun round, standing poses, balance and floor work.',
      ['energised', 'grounded'], 'steady',
      [cat, mountain(25, 'Come up to standing at your own pace.'), ...halfSun],
      [...sunA, ...warriorRound],
      [
        ...tree, lower,
        step('bridge-pose', 35,
          'Lift your hips a little, then lower. Repeat slowly if comfortable; don’t hold the lift for the whole cue.'),
        ...figureFour(), ...twist()
      ],
      [rest(180)],
      5
    ),

    balance: practice(
      'Standing Balance',
      'Practise weight shifts and Tree, with a kickstand option.',
      ['grounded', 'energised'], 'steady',
      [mountain(30), rolls, ...halfSun],
      [chair, mountain(10), sway, mountain(10), ...tree],
      [fold, lower],
      [rest(120)],
      5
    ),

    hips: practice(
      'Hip-Opening Flow',
      'Low lunges and gentle hip work. Blocks required.',
      ['stiff', 'grounded'], 'steady',
      [cat, tabletop],
      hipRound,
      [toSeat, butterfly(), lower, ...figureFour(40), ...twist()],
      [rest(150)],
      3
    ),

    evening: practice(
      'Evening Wind Down',
      'Gentle shoulder and hip movement with a quiet finish.',
      ['sleepy', 'tender', 'unsettled'], 'gentle',
      [cat, ...thread],
      [
        lunge('right'), tabletop, lunge('left'), toSeat, butterfly(45),
        step('seated-forward-fold', 35,
          'Sit with legs forwards and knees soft. Hinge a little at the hips and rest your hands on your thighs.')
      ],
      [lower, ...figureFour(40), ...twist(35)],
      [rest(180)]
    ),

    restorative: practice(
      'Restorative Reset',
      'Quiet supported rest. Select Chair and Bolster under Available props. Firm cushions can stand in for the bolster.',
      ['tender', 'sleepy', 'unsettled'], 'gentle',
      [settle(120)],
      [
        step('reclined-butterfly-with-support', 180,
          'Support both thighs with firm cushions. If the stretch feels strong, bring your knees together and rest with feet down.', ['bolster']),
        step('legs-on-chair-with-breath', 240,
          'Rest your calves on a stable chair and let your breathing stay natural.', ['chair'])
      ],
      both('supported-supine-twist', 120, side =>
        `Bring your feet to the mat if needed. Rest bent knees towards the ${side} on a bolster or firm cushions. Keep the range small and return to centre before moving on.`, ['bolster']),
      [
        step('supported-savasana-with-bolster', 420,
          'Rest with a bolster or firm cushions under your knees. This is quiet rest, not a stretch. Finish sooner if you prefer.', ['bolster'])
      ]
    ),

    yin: practice(
      'Yin-Style Floor Practice',
      'Short, mild holds with neutral pauses and time to rest.',
      ['grounded', 'sleepy', 'unsettled'], 'gentle',
      [settle(60), toSeat],
      [
        butterfly(75),
        step('sphinx-pose', 40,
          'Ease onto your front and prop onto your forearms. Keep the lift low. Lower early if you feel pressure in your lower back.'),
        step('crocodile-rest', 25, 'Lower and rest your forehead on stacked hands.'),
        step('constructive-rest', 20, 'Roll gently onto your back and pause with knees bent.'),
        ...figureFour(60)
      ],
      twist(45),
      [rest(180)]
    )
  };
})();
