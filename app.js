(() => {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));

  const poses = Array.isArray(window.MANAWA_POSES) ? window.MANAWA_POSES : [];
  const poseById = new Map(poses.map(pose => [pose.id, pose]));
  const templates = Array.isArray(window.MANAWA_SEQUENCES) ? window.MANAWA_SEQUENCES : [];
  const catalogue = window.MANAWA_PRACTICES || {};

  const storageKey = 'manawa-state';
  const durations = [5, 10, 15, 20, 30, 45, 60];
  const feelings = ['grounded', 'energised', 'stiff', 'tender', 'unsettled', 'sleepy'];
  const intensities = ['gentle', 'steady'];
  const defaults = {
    feeling: 'grounded',
    duration: 15,
    intensity: 'steady',
    props: ['mat'],
    voice: false,
    guided: false,
    reduceMotion: false,
    showRitual: true,
    favourites: [],
    excluded: [],
    history: [],
    savedPractices: [],
    feedback: []
  };

  function validStep(step) {
    return step && typeof step.id === 'string' &&
      typeof step.cue === 'string' &&
      Number.isInteger(step.seconds) && step.seconds > 0 &&
      (step.props == null ||
        (Array.isArray(step.props) && step.props.every(prop => typeof prop === 'string')));
  }

  function normaliseState(data) {
    const input = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    const next = { ...defaults, ...input };
    for (const key of ['props', 'favourites', 'excluded', 'history', 'savedPractices', 'feedback']) {
      if (!Array.isArray(next[key])) next[key] = [...defaults[key]];
    }
    next.history = next.history.filter(item =>
      item && Array.isArray(item.poses) && Number.isFinite(Date.parse(item.date))
    ).slice(0, 50);
    next.savedPractices = next.savedPractices.filter(item =>
      item && typeof item.title === 'string' &&
      Array.isArray(item.steps) && item.steps.length && item.steps.every(validStep)
    );
    next.duration = durations.includes(Number(next.duration)) ? Number(next.duration) : 15;
    next.intensity = intensities.includes(next.intensity) ? next.intensity : 'steady';
    next.feeling = feelings.includes(next.feeling) ? next.feeling : 'grounded';
    next.guided = next.guided === true;
    return next;
  }

  function loadState() {
    try {
      return normaliseState(JSON.parse(localStorage.getItem(storageKey) || '{}'));
    } catch {
      return normaliseState({});
    }
  }

  let state = loadState();
  let screen = 'today';
  let activeFilter = 'all';
  let savedTab = 'favourites';
  let mode = 'dynamic';
  let selectedCurated = null;
  let playing = null;
  let playerIndex = 0;
  let practiceIntention = '';
  let toastId = null;
  let timerId = null;
  let leftMs = 0;
  let lastTick = 0;
  let paused = false;
  let voiceRun = 0;
  let utterance = null;
  let welcomePlaying = false;
  let practiceWakeLock = null;
  let wakeRequest = 0;
  let wakePending = false;

  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastId);
    toastId = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      return true;
    } catch {
      toast('Changes could not be saved on this device.');
      return false;
    }
  }

  function html(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function showScreen(name) {
    screen = name;
    $$('.screen').forEach(el => el.classList.toggle('active', el.id === `${name}-screen`));
    $$('.nav-item').forEach(button => {
      const active = button.dataset.screen === name;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    $('#app').focus({ preventScroll: true });
    if (name === 'library') renderLibrary();
    if (name === 'saved') renderSaved();
  }

  $$('.nav-item').forEach(button => {
    button.onclick = () => showScreen(button.dataset.screen);
  });

  // Pose library, favourites and exclusions.
  function art(pose) {
    return pose.illustration
      ? `<img src="${html(pose.illustration)}" alt="${html(pose.alt || pose.name)}" loading="lazy">`
      : '<div class="pose-art-empty" aria-hidden="true">MANAWA</div>';
  }

  function drawPoseList(box, list, empty) {
    box.innerHTML = list.length ? list.map((pose, index) => {
      const favourite = state.favourites.includes(pose.id);
      return `<article class="pose-item pose-card" tabindex="0" data-index="${index}" aria-label="Open ${html(pose.name)}">
        <div class="pose-thumb">${art(pose)}</div>
        <div class="pose-card-copy">
          <h3>${html(pose.name)}</h3>
          <p class="pose-alt">${html(pose.sanskritName || pose.alternateName || pose.categoryLabel)}</p>
          <p>${html(pose.categoryLabel)} · ${html(pose.summary)}</p>
        </div>
        <button type="button" class="small-icon" data-favourite aria-pressed="${favourite}" aria-label="Favourite ${html(pose.name)}">${favourite ? '♥' : '♡'}</button>
      </article>`;
    }).join('') : `<p class="empty-state">${html(empty)}</p>`;

    const ids = list.map(pose => pose.id);
    box.querySelectorAll('[data-index]').forEach(card => {
      const index = Number(card.dataset.index);
      card.onclick = event => {
        if (!event.target.closest('[data-favourite]')) openPose(ids, index);
      };
      card.onkeydown = event => {
        if (event.target === card && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          openPose(ids, index);
        }
      };
      card.querySelector('[data-favourite]').onclick = () => toggleFavourite(ids[index]);
    });
  }

  function renderLibrary() {
    const query = $('#pose-search').value.trim().toLowerCase();
    const list = poses.filter(pose =>
      (activeFilter === 'all' || pose.category === activeFilter) &&
      [pose.name, pose.summary, pose.categoryLabel, pose.sanskritName, pose.alternateName]
        .join(' ').toLowerCase().includes(query)
    );
    drawPoseList($('#pose-list'), list, poses.length
      ? 'No poses found. Try another search.'
      : 'No poses loaded. Check that data/poses.js loads before app.js.');
  }

  function toggleFavourite(id) {
    const wasSaved = state.favourites.includes(id);
    state.favourites = wasSaved
      ? state.favourites.filter(value => value !== id)
      : [...state.favourites, id];
    if (screen === 'library') renderLibrary();
    if (screen === 'saved') renderSaved();
    if (save()) toast(wasSaved ? 'Removed from favourites' : 'Added to favourites');
  }

  function openPose(ids, index) {
    const pose = poseById.get(ids[index]);
    if (!pose) return;

    const saved = state.favourites.includes(pose.id);
    const excluded = state.excluded.includes(pose.id);
    const props = pose.propOptions?.join(', ') || pose.prop;
    const standardSafety =
      'Come out of the pose if you feel sharp pain, numbness, dizziness or unusual discomfort. Adapt or skip the pose when it does not suit your body.';
    const safety = pose.safety?.trim();
    const specificSafety = safety && safety !== standardSafety;

    const groups = [
      ['Alignment & breathing', [
        ['Alignment', pose.alignment],
        ['Breathing', pose.breathing]
      ]],
      ['Options & props', [
        ['Make it your own', pose.modification || pose.accessibleVariation],
        ['Prop options', props]
      ]],
      ['More about this pose', [
        ['Benefits', pose.benefits],
        ['Suggested hold', pose.recommendedHold],
        ['Coming out of the pose', pose.entryExit],
        ['Safety & comfort', specificSafety ? '' : safety]
      ]]
    ];

    const guidanceRows = groups.map(([title, entries]) => {
      const items = entries.filter(([, text]) => text);
      if (!items.length) return '';
      return `<details class="pose-detail-row">
        <summary>${html(title)}</summary>
        <div class="pose-detail-row-content">
          ${items.map(([label, text]) =>
            `<p><strong>${html(label)}</strong><br>${html(text)}</p>`
          ).join('')}
        </div>
      </details>`;
    }).join('');

    const safetyMarkup = specificSafety
      ? `<p class="pose-safety"><strong>Take care:</strong> ${html(safety)}</p>` : '';

    $('#pose-detail').innerHTML = `
      <p class="eyebrow">${html(pose.categoryLabel)}</p>
      <h2>${html(pose.name)}</h2>
      ${pose.sanskritName ? `<p class="sanskrit-name">
        ${html(pose.sanskritName)}
        ${pose.sanskritPronunciation ? `<span>${html(pose.sanskritPronunciation)}</span>` : ''}
      </p>` : ''}
      ${pose.alternateName ? `<p class="alternate-name">Also known as: ${html(pose.alternateName)}</p>` : ''}
      <div class="detail-actions">
        <button type="button" class="secondary-btn" id="detail-fav" aria-pressed="${saved}">${saved ? '♥ Saved' : '♡ Save'}</button>
        <button type="button" class="secondary-btn" id="detail-exclude">${excluded ? 'Restore pose' : 'Exclude'}</button>
      </div>
      <div class="pose-art">${art(pose)}</div>
      ${pose.steps || pose.summary ? `<section class="pose-quick-guide">
        <h3>How to practise</h3>
        <p>${html(pose.steps || pose.summary)}</p>
        ${safetyMarkup}
      </section>` : safetyMarkup}
      <div class="pose-detail-rows">${guidanceRows}</div>
      <div class="pose-browse-controls">
        <button type="button" class="secondary-btn" id="pose-prev" ${index === 0 ? 'disabled' : ''}>← Previous pose</button>
        <span>${index + 1} / ${ids.length}</span>
        <button type="button" class="secondary-btn" id="pose-next" ${index === ids.length - 1 ? 'disabled' : ''}>Next pose →</button>
      </div>`;

    const dialog = $('#pose-dialog');
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;

    $('#detail-fav').onclick = () => {
      toggleFavourite(pose.id);
      openPose(ids, index);
      $('#detail-fav').focus({ preventScroll: true });
    };
    $('#detail-exclude').onclick = () => {
      state.excluded = excluded
        ? state.excluded.filter(id => id !== pose.id)
        : [...state.excluded, pose.id];
      refreshPreview();
      if (screen === 'saved') renderSaved();
      openPose(ids, index);
      $('#detail-exclude').focus({ preventScroll: true });
      if (save()) toast(excluded ? 'Pose restored' : 'Pose excluded from future practices');
    };
    $('#pose-prev').onclick = () => openPose(ids, index - 1);
    $('#pose-next').onclick = () => openPose(ids, index + 1);
  }

  $('#pose-search').oninput = renderLibrary;
  $$('.filter[data-filter]').forEach(button => {
    button.onclick = () => {
      activeFilter = button.dataset.filter;
      $$('.filter[data-filter]').forEach(item => item.classList.toggle('active', item === button));
      renderLibrary();
    };
  });

  const sum = steps => steps.reduce((total, step) => total + step.seconds, 0);
  const phase = (steps, name) => steps.map(step => ({ ...step, phase: name }));
  const cue = (id, seconds, text, props = []) => ({ id, seconds, cue: text, props });
  const both = (id, seconds, text, props = []) =>
    ['right', 'left'].map(side => cue(id, seconds, text(side), props));

  function cueTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    if (!minutes) return `${remainder} sec`;
    return remainder ? `${minutes} min ${remainder} sec` : `${minutes} min`;
  }

  function validationError(steps) {
    if (!Array.isArray(steps) || !steps.length || !steps.every(validStep)) {
      return 'This practice contains a step the app can’t play.';
    }
    const missing = steps.find(step => !poseById.has(step.id));
    if (missing) return `Missing pose in the library: ${missing.id}.`;

    const excluded = steps.find(step => state.excluded.includes(step.id));
    if (excluded) return `This sequence includes ${poseById.get(excluded.id).name}, which you’ve excluded.`;

    const required = [...new Set(steps.flatMap(step => step.props || []))];
    const missingProps = required.filter(prop => !state.props.includes(prop));
    return missingProps.length
      ? `This sequence needs: ${missingProps.join(', ')}. Select them under Available props if you have them.`
      : null;
  }

  // Saved sequences are separate from completed sessions.
  function savePractice(plan) {
    const previous = state.savedPractices;
    const snapshot = {
      id: plan.id,
      templateId: plan.templateId || null,
      title: plan.title,
      steps: plan.steps.map(step => ({
        id: step.id,
        title: step.title || '',
        phase: step.phase || '',
        seconds: step.seconds,
        cue: step.cue,
        props: [...(step.props || [])]
      }))
    };

    const signature = JSON.stringify(snapshot);
    if (previous.some(item => JSON.stringify(item) === signature)) {
      toast('This practice is already saved.');
      return;
    }
    state.savedPractices = [snapshot, ...previous];
    if (save()) toast('Saved for next time.');
    else state.savedPractices = previous;
  }

  function renderReplayablePractices(box) {
    box.innerHTML = state.savedPractices.length
      ? state.savedPractices.map((item, index) => `<article class="pose-item">
          <div class="pose-thumb" aria-hidden="true">◌</div>
          <div><h3>${html(item.title)}</h3>
            <p>${cueTime(sum(item.steps))} · ${item.steps.length} steps</p>
          </div>
          <div class="item-actions">
            <button type="button" class="secondary-btn" data-replay="${index}">Practise again</button>
            <button type="button" class="text-btn" data-remove-practice="${index}">Remove</button>
          </div>
        </article>`).join('')
      : '<p class="empty-state">Practices you save from the preview will appear here.</p>';

    box.querySelectorAll('[data-replay]').forEach(button => {
      button.onclick = () => {
        const item = state.savedPractices[Number(button.dataset.replay)];
        if (item) startPlayer({ ...item, seconds: sum(item.steps) });
      };
    });
    box.querySelectorAll('[data-remove-practice]').forEach(button => {
      button.onclick = () => {
        const previous = state.savedPractices;
        const index = Number(button.dataset.removePractice);
        state.savedPractices = previous.filter((_, i) => i !== index);
        if (save()) renderSaved();
        else state.savedPractices = previous;
      };
    });
  }

  function renderSaved() {
    const box = $('#saved-list');
    if (savedTab === 'practices') {
      renderReplayablePractices(box);
      return;
    }
    if (savedTab === 'history') {
      box.innerHTML = state.history.length
        ? state.history.map((item, index) => {
            const steps = item.practice?.steps;
            const canSave = Array.isArray(steps) &&
              steps.length > 0 && steps.every(validStep);

            return `<article class="pose-item">
              <div class="pose-thumb" aria-hidden="true">◌</div>
              <div>
                <h3>${html(item.title || 'Practice completed')}</h3>
                <p>${new Date(item.date).toLocaleDateString('en-NZ')} · ${html(item.minutes)} planned min · ${item.poses.length} steps</p>
              </div>
              ${canSave ? `<div class="item-actions">
                <button type="button" class="secondary-btn" data-save-history="${index}">Save for later</button>
              </div>` : ''}
            </article>`;
          }).join('')
        : '<p class="empty-state">Your completed practices will appear here.</p>';

      box.querySelectorAll('[data-save-history]').forEach(button => {
        button.onclick = () => {
          const item = state.history[Number(button.dataset.saveHistory)];
          if (item?.practice) savePractice(item.practice);
        };
      });
      return;
    }

    const ids = savedTab === 'excluded' ? state.excluded : state.favourites;
    drawPoseList(box, ids.map(id => poseById.get(id)).filter(Boolean),
      savedTab === 'excluded' ? 'You haven’t excluded any poses.' : 'Save poses you love and they’ll live here.');
  }

  function selectSavedTab(tab) {
    savedTab = tab;
    $$('.filter[data-saved]').forEach(button =>
      button.classList.toggle('active', button.dataset.saved === tab)
    );
    renderSaved();
  }

  $$('.filter[data-saved]').forEach(button => {
    button.onclick = () => selectSavedTab(button.dataset.saved);
  });

  // Practice previews and ready-made sequences.
  function scrollToResult() {
    $('#practice-result').scrollIntoView({
      behavior: state.reduceMotion ? 'auto' : 'smooth',
      block: 'start'
    });
  }

  function clearPreview() {
    const box = $('#practice-result');
    box.hidden = true;
    box.replaceChildren();
  }

  function showError(message, scroll = true) {
    clearPreview();
    const box = $('#practice-result');
    const paragraph = document.createElement('p');
    paragraph.textContent = message;
    box.append(paragraph);
    box.hidden = false;
    if (scroll) scrollToResult();
  }

  function showPlan(plan, scroll = true) {
    const box = $('#practice-result');
    const difference = plan.budget - plan.seconds;
    const timingNote = difference < 0
      ? '<p><strong>The shortest complete version is longer than the time you selected.</strong></p>'
      : difference >= 60
        ? `<p>This sequence is ${cueTime(difference)} shorter than the time you selected.</p>`
        : '';

    box.innerHTML = `
      <p class="eyebrow">${html(plan.label)}</p>
      <h3>${html(plan.title)}</h3>
      <p>${html(plan.description)}</p>
      <p><strong>${cueTime(plan.seconds)}</strong> at the suggested pace · ${plan.steps.length} steps</p>
      ${timingNote}
      <p>Choose Self-paced or Guided in the player. Final rest always waits for Finish.</p>
      <details class="sequence-details">
        <summary>View the full sequence <span>${plan.steps.length} steps</span></summary>
        <ol class="sequence-asana-list">${plan.steps.map(step => `
          <li>
            <div class="sequence-step-head">
              <strong>${html(step.title || poseById.get(step.id).name)}</strong>
              <span class="sequence-step-time">${cueTime(step.seconds)}</span>
            </div>
            <small class="sequence-step-phase">${html(step.phase)}</small>
            <p>${html(step.cue)}</p>
          </li>`).join('')}
        </ol>
      </details>
      <div class="result-actions">
        <button type="button" class="primary-btn" id="start-generated">Start practice ↗</button>
      </div>`;

    box.hidden = false;
    $('#start-generated').onclick = () => startPlayer(plan);
    if (scroll) scrollToResult();
  }

  function setMode(nextMode) {
    mode = nextMode;
    selectedCurated = null;
    $$('[data-practice-mode]').forEach(button => {
      const active = button.dataset.practiceMode === mode;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', String(active));
    });
    $('#curated-practice-list').hidden = mode !== 'curated';
    $('#generate-practice').hidden = mode === 'curated';
    clearPreview();
  }

  function chooseCurated(key, scroll = true) {
    selectedCurated = key;
    const definition = catalogue[key];
    if (!definition) {
      showError('Sequence not loaded. Check that data/yoga-sequences.js loads before app.js.', scroll);
      return;
    }

    const { warm, main, cool, finish } = definition;
    if (![warm, main, cool, finish].every(Array.isArray) || !main.length) {
      showError('This ready-made sequence is incomplete.', scroll);
      return;
    }
    const error = validationError([...warm, ...main, ...cool, ...finish]);
    if (error) {
      showError(error, scroll);
      return;
    }

    const budget = state.duration * 60;
    const fixed = sum(warm) + sum(cool) + sum(finish);
    const rounds = Math.max(1, Math.min(
      definition.maxRounds || 1,
      Math.floor((budget - fixed) / sum(main))
    ));
    const steps = [
      ...phase(warm, 'Warm-up'),
      ...Array.from({ length: rounds }, (_, i) =>
        phase(main, rounds === 1 ? 'Main practice' : `Main practice · Round ${i + 1} of ${rounds}`)
      ).flat(),
      ...phase(cool, 'Cool-down'),
      ...phase(finish, 'Final rest')
    ];

    const label = {
      adapted: 'Adaptation',
      inspired_adaptation: 'Inspired variation',
      manawa_curated: 'MANAWA sequence'
    }[definition.status] || 'Ready-made sequence';

    showPlan({
      id: `curated-${key}`,
      label,
      title: definition.title,
      description: definition.description,
      steps,
      seconds: sum(steps),
      budget
    }, scroll);
  }

  function populateCurated() {
    const grid = $('#curated-practice-list .curated-practice-grid');
    grid.replaceChildren();
    for (const [key, definition] of Object.entries(catalogue)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'curated-practice';
      button.dataset.curated = key;
      const title = document.createElement('strong');
      title.textContent = definition.title;
      const detail = document.createElement('small');
      detail.textContent = definition.description;
      button.append(title, detail);
      button.onclick = () => chooseCurated(key);
      grid.append(button);
    }
    if (!grid.childElementCount) {
      grid.textContent = 'No ready-made sequences loaded. Check data/yoga-sequences.js.';
    }
  }

  // Custom practice: templates guide the selection of timed movement blocks.
  const arriveStanding = cue('mountain-pose', 25,
    'Stand with feet comfortably apart. Soften the knees and let your arms rest.');
  const warmStanding = cue('shoulder-rolls', 30,
    'Standing comfortably, circle your shoulders slowly in each direction.');
  const arriveFloor = cue('constructive-rest', 25,
    'Lie on your back with knees bent and feet on the mat. Let your breathing settle.');
  const toFloor = {
    ...cue('constructive-rest', 25,
      'Take your time coming down to sit, then roll onto your back with knees bent and feet on the mat.'),
    title: 'Transition to the floor'
  };
  const tilts = cue('pelvic-tilts', 30,
    'With knees bent and feet grounded, tip your pelvis gently back and forth. Return to neutral.');
  const wipers = cue('windshield-wipers', 30,
    'With knees bent and feet a little wider, let the knees sway gently side to side. Finish with both feet grounded.');

  const closingRest = [
    cue('savasana', 90,
      'Rest on your back with knees bent or legs long. When you’re ready to finish, roll onto one side and sit up slowly.'),
    cue('constructive-rest', 90,
      'Rest on your back with knees bent and feet down. When you’re ready to finish, roll onto one side and sit up slowly.')
  ];
  const block = (level, steps) => ({ level, steps });

  const standingBlocks = [
    block('gentle', [cue('standing-side-to-side-reach', 35,
      'Alternate easy reaches through the sides of your body. Keep the arms low if helpful and finish with arms at your sides.')]),
    block('gentle', [cue('standing-hip-circles', 30,
      'Stand with soft knees and draw small circles with your hips in both directions. Return to centre.')]),
    block('gentle', [cue('wide-stance-sway', 35,
      'Step your feet wide and shift your weight gently side to side. Keep the knees soft, then step back in.')]),
    block('steady', [cue('chair-pose', 35,
      'Bend the knees a little and send the hips back, then stand again. Repeat slowly if comfortable. Finish upright.')]),
    block('steady', both('warrior-ii', 25, side =>
      `Take a wide stance and turn your ${side} foot out. Bend that knee a little and open your arms. Straighten and step feet together before moving on.`)),
    block('steady', both('tree-pose', 20, side =>
      `Keep your ${side} foot grounded. Use the other toes as a kickstand, or bring that foot to your ankle or calf, not the knee. Use a wall if helpful. Lower the foot before moving on.`)),
    block('steady', both('triangle-pose', 25, side =>
      `Take a wide stance and turn your ${side} foot out. Rest your lower hand lightly on your shin or a block. Rise slowly and step your feet together.`)),
    block('steady', [cue('heel-raises', 35,
      'Hold a stable chair. Lift your heels a little and lower slowly. Repeat if comfortable and finish with both feet flat.', ['chair'])])
  ];

  const floorBlocks = [
    block('gentle', [cue('pelvic-tilts', 35, tilts.cue)]),
    block('gentle', [cue('windshield-wipers', 35, wipers.cue)]),
    block('gentle', [cue('supine-marching', 35,
      'With knees bent, lift and lower one foot a little at a time, alternating sides. Finish with both feet down.')]),
    block('gentle', both('knee-to-chest', 25, side =>
      `Draw your ${side} knee gently towards you, holding behind your thigh. Keep the other foot down. Return both feet to the mat.`)),
    block('gentle', both('reclined-figure-four', 30, side =>
      `Cross your ${side} ankle over the opposite thigh. Keep the bottom foot down and the stretch mild. Uncross and return both feet to the mat.`)),
    block('gentle', both('supine-hamstring-stretch', 25, side =>
      `Lift your ${side} leg with a soft knee and hold behind the thigh. Keep the other foot on the mat. Lower gently before moving on.`)),
    block('gentle', [cue('reclined-butterfly-with-support', 60,
      'Bring the soles together and support both thighs with firm cushions or bolsters. To finish, bring knees together and return both feet to the mat.', ['bolster'])]),
    block('gentle', [cue('both-knees-to-chest', 30,
      'Draw both knees towards you gently, with hands behind the thighs. Take a few easy breaths, then return both feet to the mat.')]),
    block('gentle', [cue('happy-baby-variation', 30,
      'Bring bent knees a little wider and support the backs of your thighs. Keep the range easy, then bring both feet back to the mat.')]),
    block('steady', [cue('bridge-pose', 35,
      'With feet grounded, lift your hips a little and lower again. Repeat slowly if comfortable. Finish with hips on the mat.')])
  ];

  const coolBlocks = [
    block('gentle', both('supine-twist', 25, side =>
      `Let your bent knees drift a little to the ${side}. Keep it easy and bring knees back to centre before moving on.`)),
    block('gentle', [wipers]),
    block('gentle', [cue('legs-supported-on-chair', 60,
      'Rest your calves on a stable chair. Breathe naturally, then bring one foot at a time back to the mat when ready.', ['chair'])])
  ];

  function pickTemplate() {
    const options = templates.filter(item => item && Array.isArray(item.poses));
    const relevantCount = item =>
      new Set(item.poses.filter(id => poseById.has(id) && !state.excluded.includes(id))).size;
    return options.sort((a, b) =>
      Number(Boolean(b.feeling?.includes(state.feeling))) -
        Number(Boolean(a.feeling?.includes(state.feeling))) ||
      Number(b.intensity === state.intensity) - Number(a.intensity === state.intensity) ||
      Math.abs((a.minutes || 15) - state.duration) - Math.abs((b.minutes || 15) - state.duration) ||
      relevantCount(b) - relevantCount(a)
    )[0];
  }

  function fillBlocks(pool, seconds, first = null) {
    const selected = [];
    const counts = new Map();
    let remaining = seconds;

    function add(item) {
      const length = sum(item.steps);
      const count = counts.get(item) || 0;
      if (count >= 4 || length > remaining) return false;
      selected.push(item);
      counts.set(item, count + 1);
      remaining -= length;
      return true;
    }

    if (first && !add(first)) return { selected, remaining };
    for (let pass = 0; 4 > pass; pass++) {
      let added = false;
      for (const item of pool) {
        if (pass === 0 && item === first) continue;
        if (add(item)) added = true;
      }
      if (!added) break;
    }
    return { selected, remaining };
  }

  function createCustom({ startNow = false } = {}) {
    const fail = message => {
      if (startNow) toast(message);
      else showError(message);
    };

    if (!templates.length) {
      fail('Custom templates aren’t loaded. Check that data/sequences.js loads before app.js.');
      return;
    }
    const template = pickTemplate();
    if (!template) {
      fail('No usable custom templates were found in data/sequences.js.');
      return;
    }

    const budget = state.duration * 60;
    const steady = state.intensity === 'steady';
    const bias = new Set(template.poses);
    const usable = steps => !validationError(steps);
    const focus = new Set(state.feeling === 'stiff'
      ? ['standing-hip-circles', 'pelvic-tilts', 'supine-hamstring-stretch']
      : state.feeling === 'energised'
        ? ['chair-pose', 'warrior-ii', 'bridge-pose']
        : []);

    const score = item => {
      const ids = new Set(item.steps.map(step => step.id));
      return [...ids].reduce((total, id) => total +
        (bias.has(id) ? 4 : 0) + (focus.has(id) ? 2 : 0), 0) +
        Number(item.level === state.intensity);
    };
    const preferred = candidates => candidates
      .filter(item => (steady || item.level === 'gentle') && usable(item.steps))
      .sort((a, b) => score(b) - score(a));

    const finish = closingRest.find(step => usable([step]));
    const floorWarm = [arriveFloor, [tilts, wipers].find(step => usable([step]))]
      .filter(step => step && usable([step]));
    const standingWarm = [arriveStanding, warmStanding].filter(step => usable([step]));
    const canStand = steady &&
      !['tender', 'sleepy'].includes(state.feeling) &&
      usable([arriveStanding, toFloor]);

    if (!finish || (!floorWarm.length && !canStand)) {
      fail('A complete custom sequence isn’t available with these exclusions. Try restoring a warm-up or resting pose in Saved → Excluded.');
      return;
    }

    const standing = preferred(standingBlocks);
    const floor = preferred(floorBlocks);
    const cool = preferred(coolBlocks);
    const plans = [];

    for (const useStanding of canStand ? [true, false] : [false]) {
      const warm = useStanding ? standingWarm : floorWarm;
      if (!warm.length) continue;
      const warmIds = new Set(warm.map(step => step.id));

      for (const ending of cool) {
        if (ending.steps.some(step => warmIds.has(step.id))) continue;
        const fixed = sum(warm) + sum(ending.steps) + finish.seconds +
          (useStanding ? toFloor.seconds : 0);
        const available = budget - fixed;
        if (0 >= available) continue;

        const used = new Set([...warm, ...ending.steps].map(step => step.id));
        const availableBlocks = pool => pool.filter(item =>
          item.steps.every(step => !used.has(step.id))
        );
        const standingPool = availableBlocks(standing);
        const floorPool = availableBlocks(floor);
        let onFeet = [];
        let left = available;

        if (useStanding) {
          const first = standingPool.find(item =>
            item.level === 'steady' && available >= sum(item.steps)
          );
          if (!first) continue;
          const standingBudget = Math.min(available, Math.max(
            sum(first.steps), Math.floor(available * 0.45)
          ));
          const result = fillBlocks(standingPool, standingBudget, first);
          onFeet = result.selected;
          left -= standingBudget - result.remaining;
        }

        const needsSteadyFloor = steady && !useStanding;
        const firstFloor = needsSteadyFloor
          ? floorPool.find(item => item.level === 'steady' && left >= sum(item.steps))
          : null;
        if (needsSteadyFloor && !firstFloor) continue;

        const mat = fillBlocks(floorPool, left, firstFloor);
        if (!onFeet.length && !mat.selected.length) continue;

        const finalRest = { ...finish, seconds: finish.seconds + Math.min(60, mat.remaining) };
        const steps = [
          ...phase(warm, 'Warm-up'),
          ...phase(onFeet.flatMap(item => item.steps), 'Standing movement'),
          ...(useStanding ? phase([toFloor], 'Transition') : []),
          ...phase(mat.selected.flatMap(item => item.steps), 'Floor movement'),
          ...phase(ending.steps, 'Cool-down'),
          ...phase([finalRest], 'Final rest')
        ];
        plans.push({ steps, seconds: sum(steps), useStanding });
      }
    }

    plans.sort((a, b) =>
      b.seconds - a.seconds || Number(b.useStanding) - Number(a.useStanding)
    );
    const best = plans[0];
    if (!best) {
      fail('No complete custom sequence fits these choices. Try Gentle, allow more time, or review your excluded poses.');
      return;
    }

    const plan = {
      id: 'manawa-custom',
      templateId: template.id,
      label: 'Custom sequence',
      title: 'Your personalised MANAWA sequence',
      description: `${steady ? 'Steady' : 'Gentle'} · Starting template: ${template.title}.`,
      steps: best.steps,
      seconds: best.seconds,
      budget
    };
    if (startNow) startPlayer(plan);
    else showPlan(plan);
  }

  function refreshPreview() {
    if (mode === 'curated' && selectedCurated) chooseCurated(selectedCurated, false);
    else clearPreview();
  }

  $$('[data-practice-mode]').forEach(button => {
    button.onclick = () => setMode(button.dataset.practiceMode);
  });
  $$('.sequence-card button[data-sequence]').forEach(button => {
    button.onclick = () => {
      setMode('curated');
      chooseCurated(button.dataset.sequence);
    };
  });
  $('#generate-practice').onclick = () => createCustom();
  $('#create-today').onclick = () => createCustom({ startNow: true });

  // Voice, timer and screen wake lock.
  const voiceAvailable = () =>
    'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  function setVoiceButton(active) {
    const button = $('#speak-pose');
    if (button) button.textContent = active ? 'Stop voice' : 'Read aloud';
  }

  function stopVoice() {
    voiceRun++;
    welcomePlaying = false;
    const audio = $('#practice-welcome-audio');
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      try { audio.currentTime = 0; } catch {}
    }
    if (voiceAvailable()) window.speechSynthesis.cancel();
    utterance = null;
    setVoiceButton(false);
  }

  function speak(text) {
    stopVoice();
    if (!text || !voiceAvailable()) return;

    const run = voiceRun;
    utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-NZ';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 0.85;

    const finish = () => {
      if (run !== voiceRun) return;
      utterance = null;
      setVoiceButton(false);
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    setVoiceButton(true);
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      finish();
    }
  }

  function playStepVoice(step, playWelcome) {
    if (!state.voice) return;
    const audio = playWelcome ? $('#practice-welcome-audio') : null;
    if (!audio) {
      speak(step.cue);
      return;
    }

    const run = voiceRun;
    welcomePlaying = true;
    setVoiceButton(true);
    const readFirstCue = () => {
      if (run !== voiceRun || !welcomePlaying) return;
      welcomePlaying = false;
      if ($('#player-dialog').open && !document.hidden && state.voice) speak(step.cue);
      else stopVoice();
    };
    audio.onended = readFirstCue;
    audio.onerror = readFirstCue;
    audio.play().catch(readFirstCue);
  }

  function clock(seconds) {
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function stopTimer() {
    clearInterval(timerId);
    timerId = null;
  }

  function tick(allowAdvance = true) {
    if (!playing || !$('#player-dialog').open) return;
    const now = performance.now();
    const elapsed = now - lastTick;
    lastTick = now;
    if (document.hidden) return;

    if (!paused) leftMs = Math.max(0, leftMs - elapsed);
    $('#timer-display').textContent = clock(Math.ceil(leftMs / 1000));
    if (paused || leftMs > 0) return;

    const isFinalStep = playerIndex === playing.steps.length - 1;

    if (isFinalStep || !state.guided) {
      const button = $('#pause-timer');
      button.disabled = true;
      button.textContent = 'Done';
      button.setAttribute('aria-label', 'Timer complete');

      // Keep checking on other steps so switching to Guided at zero works.
      if (isFinalStep) stopTimer();
      return;
    }

    if (!allowAdvance || utterance || welcomePlaying) return;
    playerIndex++;
    renderPlayer();
  }

  async function keepPracticeScreenAwake() {
    if (!navigator.wakeLock || document.hidden || !$('#player-dialog').open) return;
    if (wakePending || (practiceWakeLock && !practiceWakeLock.released)) return;
    const request = ++wakeRequest;
    wakePending = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (request !== wakeRequest || !$('#player-dialog').open || document.hidden) {
        await lock.release();
        return;
      }
      practiceWakeLock = lock;
    } catch {
      // The player still works if the browser doesn’t grant a wake lock.
    } finally {
      if (request === wakeRequest) wakePending = false;
    }
  }

  function releasePracticeScreen() {
    wakeRequest++;
    wakePending = false;
    const lock = practiceWakeLock;
    practiceWakeLock = null;
    if (lock && !lock.released) lock.release().catch(() => {});
  }

  // Compact practice player.
  function startPlayer(plan) {
    const error = validationError(plan?.steps);
    if (error) {
      toast(error);
      return;
    }

    refreshMoonReflection();
    playing = plan;
    practiceIntention = $('#daily-intention-text')?.textContent.trim() || '';
    playerIndex = 0;

    const dialog = $('#player-dialog');
    if (!dialog.open) dialog.showModal();
    renderPlayer(true);
    keepPracticeScreenAwake();
  }

  function renderPlayer(playWelcome = false) {
    stopTimer();
    stopVoice();

    const step = playing.steps[playerIndex];
    const pose = poseById.get(step.id);
    const last = playerIndex === playing.steps.length - 1;
    const nextStep = playing.steps[playerIndex + 1];
    const nextPose = nextStep ? poseById.get(nextStep.id) : null;
    const progress = (playerIndex + 1) / playing.steps.length * 100;
    const paceLabel = () => state.guided ? 'Pace: Guided' : 'Pace: Self-paced';
    
    leftMs = step.seconds * 1000;
    paused = false;

    $('#player-content').innerHTML = `
     <div class="player-step-body">
      <p class="eyebrow">${html(step.phase || 'Practice')} · ${playerIndex + 1} of ${playing.steps.length}</p>
      <div class="player-progress" role="progressbar" aria-label="Practice progress by step"
           aria-valuemin="0" aria-valuemax="${playing.steps.length}"
           aria-valuenow="${playerIndex + 1}"
           aria-valuetext="Step ${playerIndex + 1} of ${playing.steps.length}">
        <span style="width:${progress}%"></span>
      </div>
      <h2 tabindex="-1" id="player-step-title">${html(step.title || pose.name)}</h2>
      <div class="pose-art">${art(pose)}</div>
      ${practiceIntention && (playerIndex === 0 || last) ? `
        <p class="player-intention">
          <strong>${last ? 'Return to your intention' : 'Today’s intention'}</strong><br>
          <em>${html(practiceIntention)}</em>
        </p>` : ''}
      <p>${html(step.cue)}</p>
      </div>

      <div class="player-footer">
        <div class="timer" id="timer-display">${clock(step.seconds)}</div>

        <div class="player-up-next">
          <div class="player-up-next-copy">
            <span>${last ? 'Final rest' : 'Up next'}</span>
            <strong>${last
              ? 'Finish when you’re ready'
              : html(nextStep?.title || nextPose?.name || 'Next step')}</strong>
          </div>
          ${nextPose?.illustration
            ? `<img src="${html(nextPose.illustration)}" alt="">`
            : ''}
        </div>
      <div class="player-controls">
        <button type="button" class="secondary-btn" id="prev-pose" ${playerIndex ? '' : 'disabled'}>Back</button>
        <button type="button" class="text-btn" id="pause-timer" aria-label="Pause timer">Pause</button>
        <button type="button" class="primary-btn" id="next-pose">${last ? 'Finish' : 'Next'} ↗</button>
      </div>
      <button type="button" class="text-btn" id="player-pace"
              aria-label="Guided pace" aria-pressed="${state.guided}">${paceLabel()}</button>
      <button type="button" class="text-btn" id="speak-pose">Read aloud</button>
      </div>`;

    $('#prev-pose').onclick = () => {
      if (playerIndex > 0) {
        playerIndex--;
        renderPlayer();
      }
    };
    $('#next-pose').onclick = () => {
      if (last) finishPractice();
      else {
        playerIndex++;
        renderPlayer();
      }
    };
    $('#pause-timer').onclick = () => {
      tick(false);
      const button = $('#pause-timer');
      if (button.disabled) return;
      paused = !paused;
      button.textContent = paused ? 'Resume' : 'Pause';
      button.setAttribute('aria-label', paused ? 'Resume timer' : 'Pause timer');
    };
    $('#player-pace').onclick = () => {
      state.guided = !state.guided;
      const button = $('#player-pace');
      button.setAttribute('aria-pressed', String(state.guided));
      button.textContent = paceLabel();
      save();
    };
    $('#speak-pose').onclick = () => {
      if (utterance || welcomePlaying) stopVoice();
      else if (!voiceAvailable()) {
        $('#speak-pose').textContent = 'Voice unavailable';
      } else {
        speak(step.cue);
      }
    };

    $('#player-content .player-step-body').scrollTop = 0;
    $('#player-step-title').focus({ preventScroll: true });
    lastTick = performance.now();
    playerLoop();
    playStepVoice(step, playWelcome);
  }

  function playerLoop() {
    timerId = setInterval(() => tick(), 200);
  }

  function finishPractice() {
    const completed = playing;
    if (!completed) return;

    stopTimer();
    stopVoice();
    releasePracticeScreen();
    state.history.unshift({
      date: new Date().toISOString(),
      title: completed.title,
      poses: completed.steps.map(step => step.id),
      minutes: Math.max(1, Math.round(completed.seconds / 60)),
     sequence: completed.id,
      templateId: completed.templateId || null,
      practice: {
        id: completed.id,
        templateId: completed.templateId || null,
        title: completed.title,
        steps: completed.steps
      }
    });
    state.history = state.history.slice(0, 50);
    $('#player-dialog').close();
    const saved = save();
    selectSavedTab('history');
    showScreen('saved');
    if (saved) toast('Practice complete. Thank you for showing up.');
  }

  for (const id of ['pose', 'player']) {
    const dialog = $(`#${id}-dialog`);
    $(`#close-${id}`).onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (rect.left > event.clientX || event.clientX > rect.right ||
          rect.top > event.clientY || event.clientY > rect.bottom) dialog.close();
    });
  }

  $('#player-dialog').addEventListener('close', () => {
    if ($('#player-dialog').open) return;
    releasePracticeScreen();
    stopTimer();
    stopVoice();
    playing = null;
  });

  document.addEventListener('visibilitychange', () => {
    if (!$('#player-dialog').open) return;
    lastTick = performance.now();
    if (document.hidden) {
      releasePracticeScreen();
      stopVoice();
    } else {
      keepPracticeScreenAwake();
    }
  });

  window.addEventListener('pagehide', () => {
    if ($('#player-dialog').open) $('#player-dialog').close();
    releasePracticeScreen();
    stopTimer();
    stopVoice();
  });

  // Preferences, backups and installation.
  const pickerIds = ['today-duration', 'practice-duration', 'default-duration'];
  const todayPicker = $('#today-duration');
  if (!todayPicker.querySelector('option[value="5"]')) todayPicker.prepend(new Option('5 minutes', '5'));
  if (!todayPicker.querySelector('option[value="60"]')) todayPicker.append(new Option('60 minutes', '60'));
  $('#practice-intensity').querySelector('option[value="strong"]')?.remove();

  function syncSettings() {
    for (const id of pickerIds) $(`#${id}`).value = String(state.duration);
    $('#practice-intensity').value = state.intensity;
    $('#voice-setting').checked = !!state.voice;
    $('#motion-setting').checked = !!state.reduceMotion;
    $('#ritual-setting').checked = state.showRitual !== false;
    document.documentElement.style.scrollBehavior = state.reduceMotion ? 'auto' : '';
    $$('[data-feeling], [data-prop]').forEach(button => {
      const selected = button.dataset.feeling
        ? button.dataset.feeling === state.feeling
        : state.props.includes(button.dataset.prop);
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  for (const id of pickerIds) {
    $(`#${id}`).onchange = event => {
      const minutes = Number(event.target.value);
      if (!durations.includes(minutes)) return;
      state.duration = minutes;
      syncSettings();
      save();
      refreshPreview();
    };
  }
  $('#practice-intensity').onchange = event => {
    state.intensity = intensities.includes(event.target.value) ? event.target.value : 'steady';
    save();
    if (mode === 'dynamic') clearPreview();
  };
  $$('[data-feeling]').forEach(button => {
    button.onclick = () => {
      state.feeling = button.dataset.feeling;
      syncSettings();
      save();
      if (mode === 'dynamic') clearPreview();
    };
  });
  $$('[data-prop]').forEach(button => {
    button.onclick = () => {
      const prop = button.dataset.prop;
      state.props = state.props.includes(prop)
        ? state.props.filter(value => value !== prop) : [...state.props, prop];
      syncSettings();
      save();
      refreshPreview();
    };
  });

  $('#voice-setting').onchange = event => {
    state.voice = event.target.checked;
    if (!state.voice) stopVoice();
    save();
  };
  $('#motion-setting').onchange = event => {
    state.reduceMotion = event.target.checked;
    syncSettings();
    save();
  };
  $('#ritual-setting').onchange = event => {
    state.showRitual = event.target.checked;
    save();
  };

  const welcome = $('#welcome-dialog');
  if (welcome && !welcome.open && state.showRitual !== false) {
    welcome.showModal();
  }
  $('#enter-quietly').onclick = () => {
    if ($('#skip-ritual').checked) {
      state.showRitual = false;
      syncSettings();
      save();
    }
    welcome.close();
  };

  $('#export-data').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'manawa-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  $('#import-data').onchange = async event => {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || Array.isArray(data) ||
          !Object.keys(defaults).some(key => Object.prototype.hasOwnProperty.call(data, key))) {
        throw new Error('Unrecognised backup');
      }

      const previous = state;
      state = normaliseState(data);
      if (!save()) {
        state = previous;
        return;
      }
      syncSettings();
      refreshPreview();
      renderSaved();
      toast('Backup restored');
    } catch {
      toast('That backup could not be read.');
    } finally {
      input.value = '';
    }
  };

  function onlineStatus() {
    const el = $('#online-status');
    el.classList.toggle('offline', !navigator.onLine);
    el.title = navigator.onLine ? 'Online' : 'Offline';
  }
  window.addEventListener('online', onlineStatus);
  window.addEventListener('offline', onlineStatus);

  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    $('#install-btn').hidden = false;
  });
  $('#install-btn').onclick = async () => {
    if (!installPrompt) {
      toast('Use your browser’s Add to Home Screen option.');
      return;
    }
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      toast('Open your browser menu to install MANAWA.');
    }
    $('#install-btn').hidden = true;
  };

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const register = () => navigator.serviceWorker.register('service-worker.js').catch(() => {});
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }

  // Moon reflection and intention for the New Zealand calendar date.
  const reflections = {
    'New moon': ['●', 'Presence',
      'The Moon is close to the Sun in the sky and usually out of view. When there’s little to see, there’s room to notice what’s already here.', [
        'I meet this moment as it is.',
        'I make room to notice how I feel.',
        'I come back to the breath I have.',
        'I give my attention to what’s here.',
        'I begin where I am.'
      ]],
    'Waxing crescent': ['☽', 'Curiosity',
      'A slender crescent is growing. A little more comes into view each day, without needing the whole picture at once.', [
        'I stay open to what I notice.',
        'I give myself permission to be a beginner.',
        'I meet the unfamiliar with curiosity.',
        'I listen before deciding what this moment means.',
        'I leave room to be surprised.'
      ]],
    'First quarter': ['◐', 'Steadiness',
      'About half the Moon’s visible face is lit, and the light is growing. It’s a reminder that being partway through doesn’t mean being behind.', [
        'I return to what steadies me.',
        'I meet effort with an easy breath.',
        'I trust a pace I can sustain.',
        'I find my footing without rushing.',
        'I stay with myself when I wobble.'
      ]],
    'Waxing gibbous': ['◕', 'Patience',
      'The Moon is more than half lit and still growing fuller. Not everything needs a final push; some things just need time.', [
        'I give growth the time it needs.',
        'I allow things to be unfinished.',
        'I keep trying without getting hard on myself.',
        'I give myself time to learn.',
        'I make room for progress I can’t see yet.'
      ]],
    'Full moon': ['○', 'Appreciation',
      'The Moon looks nearly or fully lit. Let the brightness draw your attention to something good you might otherwise pass by.', [
        'I notice what I’m glad is here.',
        'I appreciate what supports me.',
        'I make room to enjoy what’s going well.',
        'I receive kindness without brushing it aside.',
        'I let one ordinary good thing matter.'
      ]],
    'Waning gibbous': ['◕', 'Ease',
      'The Moon is past full but still mostly lit. As its light recedes, consider where a little less effort might be enough.', [
        'I let steady effort be enough.',
        'I give myself room to move at my own pace.',
        'I make room for ease in the things I already do.',
        'I stay with what matters without gripping it.',
        'I settle into a pace that feels like mine.'
      ]],
    'Last quarter': ['◑', 'Release',
      'About half the Moon’s visible face is lit again, but the light is receding. It’s a chance to notice what you’re ready to hold a little more lightly.', [
        'I loosen my grip on how things should be.',
        'I let an imperfect moment be enough.',
        'I give myself permission to change my mind.',
        'I make room for things to turn out differently.',
        'I let what’s finished be finished.'
      ]],
    'Waning crescent': ['☾', 'Gentleness',
      'The crescent is thinning as the cycle draws to a close. Let the quieter sky remind you that care doesn’t have to be earned.', [
        'I listen to what I need with kindness.',
        'I speak to myself as I would to a friend.',
        'I welcome a quieter pace.',
        'I allow myself to be cared for.',
        'I meet my limits with respect.'
      ]]
  };

  const nzDateFormat = new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland', year: 'numeric', month: 'numeric', day: 'numeric'
  });
  const nzHeadingFormat = new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland', weekday: 'long', day: 'numeric', month: 'long'
  });
  let lastNzDay = null;

  function refreshMoonReflection() {
    const parts = Object.fromEntries(
      nzDateFormat.formatToParts(new Date()).map(({ type, value }) => [type, value])
    );

    // Midnight UTC on the NZ calendar date is noon NZST or 1 pm NZDT.
    const referenceMs = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
    const dayNumber = Math.floor(referenceMs / 86400000);
    if (dayNumber === lastNzDay) return;

    // Mean-cycle estimate, not a reading for a named maramataka night.
    const cycle = 29.530588853;
    const elapsedDays = (referenceMs - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
    const position = (((elapsedDays % cycle) + cycle) % cycle) / cycle;
    const phaseName =
      0.03 > position || position >= 0.97 ? 'New moon'
      : 0.22 > position ? 'Waxing crescent'
      : 0.28 > position ? 'First quarter'
      : 0.47 > position ? 'Waxing gibbous'
      : 0.53 > position ? 'Full moon'
      : 0.72 > position ? 'Waning gibbous'
      : 0.78 > position ? 'Last quarter'
      : 'Waning crescent';

    const illumination = Math.round((1 - Math.cos(2 * Math.PI * position)) * 50);
    const [icon, theme, note, intentions] = reflections[phaseName];
    const count = intentions.length;
    const index = ((dayNumber % count) + count) % count;

    const fields = {
      'today-date': nzHeadingFormat.format(new Date(referenceMs)).toUpperCase(),
      'moon-visual': icon,
      'moon-phase': phaseName,
      'moon-illumination': `${illumination}% illuminated`,
      'moon-theme': `Moon theme · ${theme}`,
      'maramataka-guidance': note,
      'daily-intention-text': intentions[index]
    };
    for (const [id, text] of Object.entries(fields)) {
      const element = document.getElementById(id);
      if (element) element.textContent = text;
    }
    lastNzDay = dayNumber;
  }

  window.addEventListener('pageshow', refreshMoonReflection);
  window.addEventListener('focus', refreshMoonReflection);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshMoonReflection();
  });
  setInterval(refreshMoonReflection, 60_000);

  populateCurated();
  setMode('dynamic');
  syncSettings();
  renderLibrary();
  onlineStatus();
  refreshMoonReflection();
})();
