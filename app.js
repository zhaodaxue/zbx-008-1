const STORAGE_KEYS = {
  SPEC: 'xiangfang_spec',
  PROGRESS: 'xiangfang_progress',
  BEST_RECORD: 'xiangfang_best_record'
};

const THRESHOLDS = {
  ALIGNED: 1.5,
  SKEW: 3.0
};

let spec = null;
let state = {
  cuts: [],
  currentIndex: 0,
  streak: 0,
  wasteCount: 0,
  lastValidIndex: -1,
  consecutiveWaste: 0,
  bestRecordSaved: false
};

async function loadSpec() {
  try {
    const response = await fetch('spec.json');
    if (!response.ok) throw new Error('无法加载规格文件');
    spec = await response.json();
    localStorage.setItem(STORAGE_KEYS.SPEC, JSON.stringify(spec));
  } catch (e) {
    const cached = localStorage.getItem(STORAGE_KEYS.SPEC);
    if (cached) {
      spec = JSON.parse(cached);
    } else {
      alert('无法加载规格文件 spec.json，请检查文件是否存在。');
      throw e;
    }
  }
}

function initState() {
  const saved = localStorage.getItem(STORAGE_KEYS.PROGRESS);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      state = { ...state, ...parsed };
      return true;
    } catch (e) {
      console.warn('恢复进度失败，开始新的一轮', e);
    }
  }
  return false;
}

function saveState() {
  localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(state));
}

function getBestRecord() {
  const record = localStorage.getItem(STORAGE_KEYS.BEST_RECORD);
  return record ? parseInt(record, 10) : null;
}

function saveBestRecord(waste) {
  const current = getBestRecord();
  if (current === null || waste < current) {
    localStorage.setItem(STORAGE_KEYS.BEST_RECORD, waste.toString());
    return true;
  }
  return false;
}

function evaluate(measured, target) {
  const error = Math.abs(measured - target);
  if (error <= THRESHOLDS.ALIGNED) return { status: 'aligned', error };
  if (error <= THRESHOLDS.SKEW) return { status: 'skew', error };
  return { status: 'waste', error };
}

function handleConsecutiveWaste(currentCutIndex) {
  if (state.consecutiveWaste >= 2) {
    const startDiscard = state.lastValidIndex + 1;
    for (let i = startDiscard; i <= currentCutIndex; i++) {
      if (state.cuts[i]) {
        state.cuts[i].discarded = true;
      }
    }
    recalculateState();
    state.currentIndex = state.lastValidIndex + 1;
    return true;
  }
  return false;
}

function addCut(measured) {
  const targetSpec = spec.cuts[state.currentIndex];
  const { status, error } = evaluate(measured, targetSpec.target);

  const cutRecord = {
    index: state.currentIndex,
    target: targetSpec.target,
    tolerance: targetSpec.tolerance,
    measured,
    error: parseFloat(error.toFixed(2)),
    status,
    discarded: false,
    timestamp: Date.now()
  };

  state.cuts[state.currentIndex] = cutRecord;

  if (status === 'waste') {
    state.wasteCount++;
    state.consecutiveWaste++;
    state.streak = 0;
  } else {
    state.consecutiveWaste = 0;
    state.lastValidIndex = state.currentIndex;
    state.streak++;
  }

  const wasDiscarded = handleConsecutiveWaste(state.currentIndex);

  if (!wasDiscarded) {
    state.currentIndex++;
  }

  saveState();
  return { cutRecord, wasDiscarded };
}

function undoLastCut() {
  if (state.currentIndex === 0 && state.cuts.length === 0) return false;

  let targetIndex = state.currentIndex - 1;
  
  while (targetIndex >= 0 && state.cuts[targetIndex]?.discarded) {
    targetIndex--;
  }

  if (targetIndex < 0) return false;

  const cutToUndo = state.cuts[targetIndex];
  if (!cutToUndo) return false;

  if (cutToUndo.status === 'waste' && !cutToUndo.discarded) {
    state.wasteCount--;
  }

  state.cuts = state.cuts.slice(0, targetIndex);
  state.currentIndex = targetIndex;

  recalculateState();
  saveState();
  return true;
}

function recalculateState() {
  state.streak = 0;
  state.wasteCount = 0;
  state.lastValidIndex = -1;
  state.consecutiveWaste = 0;

  for (let i = 0; i < state.cuts.length; i++) {
    const cut = state.cuts[i];
    if (cut.discarded) continue;

    if (cut.status === 'waste') {
      state.wasteCount++;
      state.consecutiveWaste++;
      state.streak = 0;
    } else {
      state.consecutiveWaste = 0;
      state.lastValidIndex = i;
      state.streak++;
    }
  }
}

function resetAll() {
  state = {
    cuts: [],
    currentIndex: 0,
    streak: 0,
    wasteCount: 0,
    lastValidIndex: -1,
    consecutiveWaste: 0,
    bestRecordSaved: false
  };
  saveState();
}

function render() {
  renderStats();
  renderCutsGrid();
  renderInputPanel();
  renderHistory();
  renderCompletePanel();
}

function renderStats() {
  const currentStreak = document.getElementById('currentStreak');
  const wasteCount = document.getElementById('wasteCount');
  const bestRecordEl = document.getElementById('bestRecord');
  const currentCut = document.getElementById('currentCut');
  const totalCuts = document.getElementById('totalCuts');
  const specName = document.getElementById('specName');
  
  if (currentStreak) currentStreak.textContent = state.streak;
  if (wasteCount) wasteCount.textContent = state.wasteCount;
  
  const bestRecord = getBestRecord();
  if (bestRecordEl) bestRecordEl.textContent = bestRecord !== null ? bestRecord : '-';
  
  if (currentCut) currentCut.textContent = state.currentIndex;
  if (totalCuts && spec && spec.cuts) totalCuts.textContent = spec.cuts.length;
  if (specName && spec) specName.textContent = spec.name;
}

function renderCutsGrid() {
  const grid = document.getElementById('cutsGrid');
  if (!grid || !spec || !spec.cuts) return;
  
  grid.innerHTML = '';

  spec.cuts.forEach((cutSpec, index) => {
    const block = document.createElement('div');
    block.className = 'cut-block';
    
    const cut = state.cuts[index];
    let status = 'pending';
    let statusText = '待切';

    if (cut) {
      status = cut.discarded ? 'discarded' : cut.status;
      statusText = cut.discarded ? '重计' : 
                   cut.status === 'aligned' ? 'A' :
                   cut.status === 'skew' ? 'S' : 'W';
    }

    block.classList.add(status);
    
    if (index === state.currentIndex && !isComplete()) {
      block.classList.add('current');
    }

    block.innerHTML = `
      <div class="cut-number">#${index + 1}</div>
      <div class="cut-status">${statusText}</div>
    `;

    block.title = `第 ${index + 1} 刀：目标 ${cutSpec.target}mm (±${cutSpec.tolerance}mm)`;
    if (cut) {
      block.title += `\n实测：${cut.measured}mm，误差：${cut.error}mm`;
      if (cut.discarded) block.title += '\n（因连续 Waste 已重计）';
    }

    grid.appendChild(block);
  });
}

function renderInputPanel() {
  const inputPanel = document.getElementById('inputPanel');
  if (!inputPanel) return;
  
  if (isComplete()) {
    inputPanel.style.display = 'none';
    return;
  }
  
  inputPanel.style.display = 'block';

  if (!spec || !spec.cuts) return;
  const currentCutSpec = spec.cuts[state.currentIndex];
  if (!currentCutSpec) return;
  
  const inputTitle = document.getElementById('inputTitle');
  const specTarget = document.getElementById('specTarget');
  const undoBtn = document.getElementById('undoBtn');
  const lengthInput = document.getElementById('lengthInput');
  const errorMessage = document.getElementById('errorMessage');
  
  if (inputTitle) {
    inputTitle.textContent = `第 ${state.currentIndex + 1} 刀 · 录入实测长度`;
  }
  
  if (specTarget) {
    specTarget.textContent = `目标长度：${currentCutSpec.target} mm（允许误差：±${currentCutSpec.tolerance} mm）`;
  }

  if (undoBtn) {
    undoBtn.disabled = state.currentIndex === 0 && state.cuts.filter(c => c && !c.discarded).length === 0;
  }

  if (lengthInput) {
    lengthInput.value = '';
    lengthInput.focus();
  }
  
  if (errorMessage) {
    errorMessage.textContent = '';
  }
}

function renderHistory() {
  const historyPanel = document.getElementById('historyPanel');
  const historyList = document.getElementById('historyList');
  if (!historyPanel || !historyList) return;
  
  const validCuts = state.cuts.filter(c => c);
  
  if (validCuts.length === 0) {
    historyPanel.style.display = 'none';
    return;
  }

  historyPanel.style.display = 'block';
  historyList.innerHTML = '';

  validCuts.forEach(cut => {
    const item = document.createElement('div');
    item.className = `history-item ${cut.status}${cut.discarded ? ' discarded' : ''}`;
    
    const errorSign = cut.measured >= cut.target ? '+' : '-';
    const statusText = cut.discarded ? '已重计' :
                       cut.status === 'aligned' ? 'Aligned ✓' :
                       cut.status === 'skew' ? 'Skew ⚠' : 'Waste ✗';

    item.innerHTML = `
      <div class="h-cut">#${cut.index + 1}</div>
      <div class="h-measure">${cut.measured} mm</div>
      <div class="h-error">${errorSign}${cut.error} mm</div>
      <div class="h-status">${statusText}</div>
    `;

    historyList.appendChild(item);
  });

  historyList.scrollTop = historyList.scrollHeight;
}

function renderCompletePanel() {
  const completePanel = document.getElementById('completePanel');
  if (!completePanel) return;
  
  if (!isComplete()) {
    completePanel.style.display = 'none';
    return;
  }

  completePanel.style.display = 'block';
  
  const completeTitle = document.getElementById('completeTitle');
  const finalWaste = document.getElementById('finalWaste');
  const newRecordBadge = document.getElementById('newRecordBadge');
  
  if (completeTitle && spec && spec.cuts) {
    completeTitle.textContent = `🎉 全部 ${spec.cuts.length} 刀已完成！`;
  }
  if (finalWaste) finalWaste.textContent = state.wasteCount;

  let isNewRecord = false;
  if (!state.bestRecordSaved) {
    isNewRecord = saveBestRecord(state.wasteCount);
    state.bestRecordSaved = true;
    saveState();
  }
  if (newRecordBadge) newRecordBadge.style.display = isNewRecord ? 'inline-block' : 'none';
}

function isComplete() {
  if (!spec || !spec.cuts) return false;
  return state.currentIndex >= spec.cuts.length;
}

function showError(message) {
  const errorEl = document.getElementById('errorMessage');
  const inputEl = document.getElementById('lengthInput');
  
  errorEl.textContent = message;
  inputEl.classList.add('error');
  
  setTimeout(() => {
    inputEl.classList.remove('error');
  }, 300);
}

function handleSubmit() {
  const inputEl = document.getElementById('lengthInput');
  const value = parseFloat(inputEl.value);

  if (isNaN(value) || value <= 0) {
    showError('请输入有效的长度数值');
    return;
  }

  if (value > 500) {
    showError('长度超出合理范围（≤ 500mm）');
    return;
  }

  addCut(value);
  render();
}

function handleUndo() {
  if (confirm('确定要回退上一刀吗？')) {
    if (undoLastCut()) {
      render();
    }
  }
}

function handleReset() {
  if (confirm('确定要重置所有进度吗？此操作不可撤销。')) {
    resetAll();
    render();
  }
}

function handleRestart() {
  resetAll();
  render();
}

async function init() {
  await loadSpec();
  initState();
  render();

  document.getElementById('submitBtn').addEventListener('click', handleSubmit);
  document.getElementById('undoBtn').addEventListener('click', handleUndo);
  document.getElementById('resetBtn').addEventListener('click', handleReset);
  document.getElementById('restartBtn').addEventListener('click', handleRestart);

  document.getElementById('lengthInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
