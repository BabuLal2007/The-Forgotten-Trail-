window.TFT = window.TFT || {};

window.TFT.PuzzleManager = class PuzzleManager {
  constructor(audio, vfx) {
    this.audio = audio;
    this.vfx = vfx;
    this.activePuzzleId = null;
    this.onSolvedCallback = null;

    // Puzzle 1: Cloud-Catcher (3 rotatable rooftop sandstone channels + valve)
    // Target states: [1, 2, 1] (East Slope -> Cistern Drop -> Cistern Intake)
    this.cloudState = { channels: [0, 0, 0], valveOpen: false };

    // Puzzle 2: Aravalli Spring (3-step bazaar water activation sequence)
    // Correct order: ['silt_filter', 'check_valve', 'loom_cistern']
    this.springState = { sequence: [] };

    // Puzzle 3: Seven Steps (7-stage temple hydrological sequence)
    // Correct order: [0..6]
    this.stepsState = { sequence: [] };
  }

  open(puzzleId, progress, onSolved) {
    this.activePuzzleId = puzzleId;
    this.onSolvedCallback = onSolved;
    this.audio.setMusicState('puzzle');
    this.audio.playUI('open');

    const overlay = document.getElementById('puzzle-overlay');
    const zoneTag = document.getElementById('puzzle-zone-tag');
    const title = document.getElementById('puzzle-title');
    const instr = document.getElementById('puzzle-instructions');
    const feedback = document.getElementById('puzzle-feedback');
    const activateBtn = document.getElementById('puzzle-activate-btn');

    feedback.textContent = '';

    if (puzzleId === 'cloud_catcher') {
      zoneTag.textContent = 'BANYAN SQUARE • PUZZLE 01';
      title.textContent = 'Cloud-Catcher Rooftop Channels';
      instr.textContent = 'Rotate the three sandstone roof channels to align [Slope E → Drop Pipe → Banyan Cistern], then open the rooftop wheel valve and test water flow.';
      activateBtn.style.display = 'inline-block';
      activateBtn.textContent = 'Test Water Flow';
      if (progress.puzzles.cloud_catcher) {
        this.cloudState = { channels: [1, 2, 1], valveOpen: true };
      } else {
        this.cloudState = { channels: [0, 0, 0], valveOpen: false };
      }
      this._renderCloudBoard();
    } else if (puzzleId === 'aravalli_spring') {
      zoneTag.textContent = 'OLD BAZAAR • PUZZLE 02';
      title.textContent = 'Aravalli Spring Conduits';
      instr.textContent = 'Activate the three bazaar water nodes in hydrological order: 1) Clear Silt Filter → 2) Turn Brass Check-Valve → 3) Unseal Loom Cistern.';
      activateBtn.style.display = 'none';
      this.springState.sequence = progress.puzzles.aravalli_spring ? ['silt_filter', 'check_valve', 'loom_cistern'] : [];
      this._renderSpringBoard(progress.puzzles.aravalli_spring);
    } else if (puzzleId === 'seven_steps') {
      zoneTag.textContent = 'TEMPLE RUINS • PUZZLE 03';
      title.textContent = 'The Seven Steps Mechanism';
      instr.textContent = 'Follow the Temple Tablet inscription! Depress the 7 sandstone step-plates in descending order from Monsoon Sky (1) down to Subterranean Aquifer (7).';
      activateBtn.style.display = 'none';
      this.stepsState.sequence = progress.puzzles.seven_steps ? [0, 1, 2, 3, 4, 5, 6] : [];
      this._renderStepsBoard(progress.puzzles.seven_steps);
    }

    overlay.classList.add('active');
  }

  close() {
    this.activePuzzleId = null;
    document.getElementById('puzzle-overlay').classList.remove('active');
  }

  resetActive() {
    const fb = document.getElementById('puzzle-feedback');
    this.audio.playPuzzleStep();
    if (this.activePuzzleId === 'cloud_catcher') {
      this.cloudState = { channels: [0, 0, 0], valveOpen: false };
      fb.textContent = 'Channels reset to resting alignment.';
      this._renderCloudBoard();
    } else if (this.activePuzzleId === 'aravalli_spring') {
      this.springState.sequence = [];
      fb.textContent = 'Bazaar valves closed. Select step 1 first.';
      this._renderSpringBoard(false);
    } else if (this.activePuzzleId === 'seven_steps') {
      this.stepsState.sequence = [];
      fb.textContent = 'Stone plates raised. Begin from step 1 (Monsoon Sky).';
      this._renderStepsBoard(false);
    }
  }

  _renderCloudBoard() {
    const board = document.getElementById('puzzle-board');
    const labels = [
      ['Blocked', 'Slope East →', 'Vertical ↓'],
      ['Blocked', 'Tilt West ←', 'Drop Pipe ↓'],
      ['Blocked', 'Banyan Cistern →', 'Overflow ×']
    ];
    board.innerHTML = '';
    const row = document.createElement('div');
    row.className = 'puzzle-grid-row';

    this.cloudState.channels.forEach((val, idx) => {
      const btn = document.createElement('button');
      btn.className = 'puzzle-node-btn' + ((idx === 0 && val === 1) || (idx === 1 && val === 2) || (idx === 2 && val === 1) ? ' active' : '');
      btn.innerHTML = `<img src="assets/props/prop_water_channel.png" alt="Channel ${idx + 1}" /><strong>Conduit ${idx + 1}</strong><span>${labels[idx][val]}</span>`;
      btn.onclick = () => {
        this.cloudState.channels[idx] = (this.cloudState.channels[idx] + 1) % 3;
        this.audio.playPuzzleStep();
        this._renderCloudBoard();
      };
      row.appendChild(btn);
    });

    const valveBtn = document.createElement('button');
    valveBtn.className = 'puzzle-node-btn' + (this.cloudState.valveOpen ? ' active' : '');
    valveBtn.innerHTML = `<img src="assets/props/prop_wheel_valve.png" alt="Wheel Valve" /><strong>Roof Valve</strong><span>${this.cloudState.valveOpen ? 'OPEN' : 'CLOSED'}</span>`;
    valveBtn.onclick = () => {
      this.cloudState.valveOpen = !this.cloudState.valveOpen;
      this.audio.playMaterialInteract('metal');
      this._renderCloudBoard();
    };
    row.appendChild(valveBtn);

    board.appendChild(row);
  }

  testActive() {
    if (this.activePuzzleId !== 'cloud_catcher') return;
    const fb = document.getElementById('puzzle-feedback');
    const c = this.cloudState.channels;
    const aligned = c[0] === 1 && c[1] === 2 && c[2] === 1;
    if (!aligned) {
      this.audio.playPuzzleFail();
      fb.textContent = 'Water spills onto the roof! Align Conduit 1 (Slope East →), Conduit 2 (Drop Pipe ↓), and Conduit 3 (Banyan Cistern →).';
      return;
    }
    if (!this.cloudState.valveOpen) {
      this.audio.playPuzzleFail();
      fb.textContent = 'Channels aligned, but the Roof Valve is still CLOSED.';
      return;
    }
    this._completePuzzle('cloud_catcher', 'Rainwater surges cleanly into the Banyan Cistern! Cloud-Catcher Seal unlocked.');
  }

  _renderSpringBoard(alreadySolved) {
    const board = document.getElementById('puzzle-board');
    board.innerHTML = '';
    const nodes = [
      { id: 'loom_cistern', label: 'Loom Dye Cistern', img: 'assets/props/prop_clay_pots_stacked.png' },
      { id: 'silt_filter',  label: 'Silt Trap & Stone', img: 'assets/props/prop_movable_stone.png' },
      { id: 'check_valve',  label: 'Brass Check-Valve', img: 'assets/props/prop_wheel_valve.png' }
    ];
    const order = ['silt_filter', 'check_valve', 'loom_cistern'];
    const row = document.createElement('div');
    row.className = 'puzzle-grid-row';

    nodes.forEach(n => {
      const done = this.springState.sequence.includes(n.id);
      const btn = document.createElement('button');
      btn.className = 'puzzle-node-btn' + (done ? ' active' : '');
      btn.innerHTML = `<img src="${n.img}" alt="${n.label}" /><strong>${n.label}</strong><span>${done ? 'Active' : 'Sealed'}</span>`;
      btn.onclick = () => {
        if (alreadySolved || done) return;
        const expected = order[this.springState.sequence.length];
        const fb = document.getElementById('puzzle-feedback');
        if (n.id === expected) {
          this.springState.sequence.push(n.id);
          this.audio.playMaterialInteract('water');
          fb.textContent = `${n.label} opened (${this.springState.sequence.length}/3).`;
          this._renderSpringBoard(false);
          if (this.springState.sequence.length === 3) {
            this._completePuzzle('aravalli_spring', 'Subterranean spring water rushes through the Bazaar conduit! Aravalli Spring Seal unlocked.');
          }
        } else {
          this.springState.sequence = [];
          this.audio.playPuzzleFail();
          fb.textContent = 'Back-pressure blocked the conduit! Start by clearing the Silt Trap first, then Check-Valve, then Loom Cistern.';
          this._renderSpringBoard(false);
        }
      };
      row.appendChild(btn);
    });
    board.appendChild(row);
  }

  _renderStepsBoard(alreadySolved) {
    const board = document.getElementById('puzzle-board');
    board.innerHTML = '';
    const stepNames = [
      '1. Monsoon Sky',
      '2. Aravalli Ridge',
      '3. Roof Catchment',
      '4. Silt Basin',
      '5. Stone Conduit',
      '6. Temple Reservoir',
      '7. Deep Aquifer'
    ];
    // Shuffled display order so player genuinely reads and solves the 7-step order
    const displayOrder = [3, 0, 5, 1, 6, 2, 4];
    const row = document.createElement('div');
    row.className = 'puzzle-grid-row';

    displayOrder.forEach(stepIdx => {
      const active = this.stepsState.sequence.includes(stepIdx);
      const btn = document.createElement('button');
      btn.className = 'puzzle-node-btn' + (active ? ' active' : '');
      btn.innerHTML = `<img src="assets/props/${active ? 'prop_pressure_plate_down' : 'prop_pressure_plate_up'}.png" alt="${stepNames[stepIdx]}" /><strong>${stepNames[stepIdx]}</strong>`;
      btn.onclick = () => {
        if (alreadySolved || active) return;
        const expected = this.stepsState.sequence.length;
        const fb = document.getElementById('puzzle-feedback');
        if (stepIdx === expected) {
          this.stepsState.sequence.push(stepIdx);
          this.audio.playPuzzleStep();
          fb.textContent = `Step ${expected + 1} of 7 locked into place.`;
          this._renderStepsBoard(false);
          if (this.stepsState.sequence.length === 7) {
            this._completePuzzle('seven_steps', 'All seven sandstone tiers resonate! The Seven Steps Seal is unlocked and the Great Baori path opens.');
          }
        } else {
          this.stepsState.sequence = [];
          this.audio.playPuzzleFail();
          fb.textContent = `Incorrect tier! Follow the hydrological descent from 1 to 7 (expected step ${expected + 1}).`;
          this._renderStepsBoard(false);
        }
      };
      row.appendChild(btn);
    });
    board.appendChild(row);
  }

  _completePuzzle(puzzleId, msg) {
    const fb = document.getElementById('puzzle-feedback');
    fb.textContent = msg;
    this.audio.playPuzzleSuccess();
    setTimeout(() => {
      const cb = this.onSolvedCallback;
      this.close();
      if (cb) cb(puzzleId);
    }, 650);
  }
};
