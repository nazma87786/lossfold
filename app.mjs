import {
  MAX_LOSS, MAX_SCENARIOS, MIN_COMMITTEE, exampleInputs,
  validateSchedule, validateScenarios, coverageIntervals, committeeReport,
} from './model.mjs';
import { startRuntime } from './runtime.mjs';
import { expectedSummary, expectedDetail, expectedGaps } from './oracle.mjs';

const byId = id => document.getElementById(id);
const scheduleFields = byId('schedule-fields');
const scenarioFields = byId('scenario-fields');
const policyNames = ['Baseline','Proposed'];
const outcomeNames = ['Improved','Worsened','Unchanged'];
const componentNames = ['Deductible','Layer 1 pays','Layer 2 pays','Uncovered'];
const componentTones = ['retained','one','two','gap'];
const currency = new Intl.NumberFormat('en-US', {
  style:'currency', currency:'USD', maximumFractionDigits:0,
});

let runtime;
let sealedBatch;
let result;
let busy = false;

function element(tag, content, classes) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (classes) node.className = classes;
  return node;
}

function numberInput(value, label) {
  const input = element('input');
  input.type = 'number';
  input.min = 0;
  input.max = MAX_LOSS;
  input.step = 1;
  input.inputMode = 'numeric';
  input.value = value;
  input.setAttribute('aria-label', label);
  input.autocomplete = 'off';
  return input;
}

function showMessage(id, value) {
  const node = byId(id);
  node.textContent = value;
  node.hidden = !value;
}

function drawSchedules(schedules) {
  const labels = ['Deductible','L1 attach','L1 limit','L2 attach','L2 limit'];
  const fullLabels = ['deductible','layer 1 attachment','layer 1 limit','layer 2 attachment','layer 2 limit'];
  const sections = schedules.map((values, index) => {
    const group = element('fieldset', undefined, 'schedule-group');
    group.append(element('legend', policyNames[index]));
    const fields = element('div', undefined, 'policy-grid');
    values.forEach((value, field) => {
      const label = element('label');
      const input = numberInput(value, policyNames[index] + ' ' + fullLabels[field]);
      input.setAttribute('aria-describedby','schedule-help schedule-error');
      label.append(element('span', labels[field]), input);
      fields.append(label);
    });
    group.append(fields);
    return group;
  });
  scheduleFields.replaceChildren(...sections);
}

function scenarioRow(scenario) {
  const row = element('div', undefined, 'scenario-row');
  const name = element('input');
  name.type = 'text';
  name.value = scenario.name;
  name.maxLength = 40;
  name.className = 'scenario-name';
  name.autocomplete = 'off';
  const loss = numberInput(scenario.loss, 'Scenario loss');
  loss.className = 'scenario-loss';
  const remove = element('button','×','remove-button');
  remove.type = 'button';
  remove.dataset.remove = '';
  row.append(name, loss, remove);
  return row;
}

function refreshControls() {
  const rows = Array.from(scenarioFields.children);
  byId('scenario-count').textContent = rows.length + ' of ' + MAX_SCENARIOS;
  rows.forEach((row, index) => {
    row.querySelector('.scenario-name').setAttribute('aria-label','Scenario ' + (index+1) + ' name');
    row.querySelector('.scenario-loss').setAttribute('aria-label','Scenario ' + (index+1) + ' loss units');
    const remove = row.querySelector('button');
    remove.setAttribute('aria-label','Remove scenario ' + (index+1));
    remove.disabled = busy || rows.length === 1;
  });

  for (const input of document.querySelectorAll('#schedule-fields input, #scenario-fields input, #unit, #restore, #run')) {
    input.disabled = busy;
  }
  byId('add').disabled = busy || rows.length >= MAX_SCENARIOS;
  for (const button of byId('case-strip').querySelectorAll('button')) button.disabled = busy;
  byId('sensitivity').disabled = busy || !result?.sensitivityTerms;
  byId('include-direction').disabled = busy || !result?.report;
  byId('worksheet').disabled = busy || !result;
  byId('report').disabled = busy || !result?.report;
}

function readInputs() {
  return {
    unit:Number(byId('unit').value),
    schedules:Array.from(scheduleFields.children, group =>
      Array.from(group.querySelectorAll('input'), field => field.valueAsNumber)),
    scenarios:Array.from(scenarioFields.children, row => ({
      name:row.querySelector('.scenario-name').value.trim(),
      loss:row.querySelector('.scenario-loss').valueAsNumber,
    })),
  };
}

function setBusy(value) {
  busy = value;
  refreshControls();
}

function chartTrack(segments, max, onSelect) {
  const track = element('div', undefined, 'bar-track');
  for (const [tone, size, tooltip] of segments) {
    if (!size) continue;
    const segment = element(onSelect ? 'button' : 'span', undefined, 'bar-segment tone-' + tone);
    segment.style.flexBasis = (size / max * 100) + '%';
    if (tooltip) segment.title = tooltip;
    if (onSelect) {
      segment.type = 'button';
      segment.setAttribute('aria-label', tooltip);
      segment.addEventListener('click', () => onSelect(tooltip));
    }
    track.append(segment);
  }
  return track;
}

function drawMaps(schedules) {
  byId('map-focus').textContent = 'Select a band to inspect its attachments.';
  const drawings = schedules.map((policy, index) => {
    const row = element('div', undefined, 'map-row');
    row.append(element('span', policyNames[index], 'map-name'));
    if (validateSchedule(policy)) {
      row.append(element('span', 'Invalid terms', 'map-invalid'));
    } else {
      const items = coverageIntervals(policy);
      const names = {retained:'Deductible',one:'Layer 1',two:'Layer 2',gap:'Uncovered'};
      let start = 0;
      const bands = items.map(([tone,size]) => {
        const range = start + '–' + (start + size);
        start += size;
        return [tone,size,policyNames[index] + ' · ' + names[tone] + ' · ' + range + ' units'];
      });
      const graph = chartTrack(bands, MAX_LOSS, selection => {
        byId('map-focus').textContent = selection;
      });
      graph.setAttribute('role','group');
      graph.setAttribute('aria-label',policyNames[index] + ' coverage bands');
      row.append(graph);
    }
    return row;
  });
  byId('coverage-map').replaceChildren(...drawings);
}

function showValidation(inputs) {
  const problems = inputs.schedules.map(validateSchedule);
  problems.forEach((problem,index) => {
    for (const input of scheduleFields.children[index].querySelectorAll('input')) {
      if (problem) input.setAttribute('aria-invalid','true');
      else input.removeAttribute('aria-invalid');
    }
  });
  const scheduleError = problems.map((problem,index) => problem && policyNames[index] + '. ' + problem)
    .filter(Boolean).join(' ');
  const scenarioError = validateScenarios(inputs.scenarios);
  showMessage('schedule-error', scheduleError);
  showMessage('scenario-error', scenarioError);
  return !scheduleError && !scenarioError;
}

function invalidate() {
  const stale = Boolean(result);
  result = undefined;
  byId('result').hidden = true;
  byId('empty-analysis').hidden = false;
  byId('verified').hidden = true;
  byId('report-preview').hidden = true;
  byId('report-preview').replaceChildren();
  byId('report-empty').hidden = false;
  byId('report-empty').textContent = 'Run at least four cases to prepare an extract.';
  byId('case-strip').replaceChildren();
  byId('include-direction').checked = false;
  byId('sensitivity-output').hidden = true;
  byId('sensitivity-output').textContent = '';
  byId('sensitivity-status').textContent = '';
  byId('detail-output').replaceChildren();
  byId('export-status').textContent = '';
  showMessage('run-error','');
  if (stale) byId('run-status').textContent = 'Losses or terms changed. Re-evaluate before releasing results.';
  refreshControls();
}

function edit() {
  invalidate();
  const inputs = readInputs();
  drawMaps(inputs.schedules);
  if (!byId('schedule-error').hidden || !byId('scenario-error').hidden) showValidation(inputs);
}

function restore() {
  const sample = exampleInputs();
  drawSchedules(sample.schedules);
  scenarioFields.replaceChildren(...sample.scenarios.map(scenarioRow));
  byId('unit').value = sample.unit;
  invalidate();
  showValidation(sample);
  drawMaps(sample.schedules);
  byId('run-status').textContent = 'Sample loss book restored.';
}

function checkOpened(actual, expected) {
  if (actual.length !== expected.length || actual.some((value,index) => value !== expected[index])) {
    throw new Error('The encrypted result disagreed with the independent local check. Run the comparison again.');
  }
}

function formatAmount(amount, unit) {
  return currency.format(amount * unit);
}

function renderExposure() {
  const {inputs, summary} = result;
  const maximum = Math.max(1, ...summary.slice(0,2));
  const bars = policyNames.map((name, index) => {
    const line = element('div', undefined, 'exposure-row');
    const label = element('div', undefined, 'chart-label');
    label.append(element('span',name), element('strong',formatAmount(summary[index],inputs.unit)));
    line.append(label,chartTrack([[index === 0 ? 'baseline' : 'proposal',summary[index]]],maximum));
    return line;
  });
  byId('exposure-bars').replaceChildren(...bars);
  const difference = summary[0] - summary[1];
  byId('exposure-summary').textContent = difference === 0
    ? 'Total is unchanged. Check whether individual cases still shift.'
    : 'Protocol retains '
      + formatAmount(Math.abs(difference),inputs.unit)
      + (difference > 0 ? ' less. ' : ' more. ')
      + summary[2] + ' of ' + inputs.scenarios.length + ' cases worsen.';

  const changed = [summary[3],summary[2],inputs.scenarios.length-summary[2]-summary[3]];
  byId('distribution-counts').replaceChildren(...changed.map((value,index) => {
    const cell = element('div',undefined,'outcome outcome-' + index);
    cell.append(element('strong',String(value)),element('span',outcomeNames[index]));
    return cell;
  }));
}

function drawCaseStrip() {
  const {scenarios, unit} = result.inputs;
  const ordered = scenarios.map((scenario,index) => ({...scenario,index}))
    .sort((a,b) => b.loss-a.loss);
  const buttons = ordered.map(({name,loss,index}) => {
    const button = element('button',undefined,'case-choice');
    button.type = 'button';
    button.dataset.case = index;
    button.setAttribute('aria-pressed','false');
    const bar = element('em');
    bar.setAttribute('aria-hidden','true');
    bar.style.width = (100 * loss / MAX_LOSS) + '%';
    button.append(element('strong',formatAmount(loss,unit)),element('span',name),bar);
    return button;
  });
  byId('case-strip').replaceChildren(...buttons);
}

function committeePayload() {
  if (!result?.report) return null;
  const [baseline, proposed] = result.summary;
  const direction = proposed < baseline ? 'lower' : proposed > baseline ? 'higher' : 'unchanged';
  return byId('include-direction').checked
    ? {...result.report, totalExposureDirection:direction}
    : {...result.report};
}

function drawCommittee() {
  const payload = committeePayload();
  if (!payload) {
    byId('report-empty').textContent = 'The committee extract needs at least four cases.';
    return;
  }
  const {scenarios, improved, worsened, unchanged, totalExposureDirection} = payload;
  const fields = [['Cases',scenarios],['Improved',improved],['Worsened',worsened],['Unchanged',unchanged]];
  if (totalExposureDirection) fields.push(['Total exposure',totalExposureDirection]);
  byId('report-preview').replaceChildren(...fields.map(([label,value]) => {
    const row = element('div');
    row.append(element('dt',label),element('dd',String(value)));
    return row;
  }));
  byId('report-empty').hidden = true;
  byId('report-preview').hidden = false;
}

function renderAnalysis() {
  renderExposure();
  drawCaseStrip();
  byId('detail-status').textContent = 'Select a case to open its payout and retained-loss split.';
  byId('detail-output').replaceChildren();
  drawCommittee();
  byId('sensitivity-status').textContent = result.sensitivityTerms
    ? 'Tests the upper layer without changing the stored schedule.'
    : 'Layer 2 already reaches the 15-unit model boundary.';
  byId('empty-analysis').hidden = true;
  byId('result').hidden = false;
  byId('verified').hidden = false;
}

async function run() {
  if (busy) return;
  const inputs = readInputs();
  if (!showValidation(inputs)) {
    byId('run-status').textContent = 'Resolve the highlighted inputs before running.';
    return;
  }

  invalidate();
  setBusy(true);
  byId('run-status').textContent = 'Starting the local FHE session…';
  try {
    runtime ||= await startRuntime();
    const losses = inputs.scenarios.map(scenario => scenario.loss);
    const key = losses.join(',');
    if (sealedBatch?.key !== key) {
      sealedBatch = {key, ciphertext:runtime.seal(losses)};
    }
    byId('run-status').textContent = 'Computing on sealed losses…';
    const {values, milliseconds} = await runtime.assess(inputs.schedules,sealedBatch.ciphertext,losses.length);
    checkOpened(values, expectedSummary(losses,inputs.schedules));
    const extra = inputs.schedules[1].map((value,index) => index === 4 ? value+1 : value);
    result = {
      inputs,
      summary:values,
      details:new Map(),
      sensitivityTerms:validateSchedule(extra) ? undefined : extra,
      report:losses.length >= MIN_COMMITTEE ? committeeReport(values,losses.length) : null,
    };
    renderAnalysis();
    byId('run-status').textContent = 'Exposure checked · ' + (milliseconds/1000).toFixed(2) + ' s encrypted run';
  } catch (error) {
    runtime?.dispose();
    runtime = undefined;
    sealedBatch = undefined;
    showMessage('run-error',error.message || 'The encrypted comparison could not complete.');
    byId('run-status').textContent = 'Comparison incomplete.';
  } finally {
    setBusy(false);
  }
}

function showDetail({waterfall:actual, gaps}, scenario, unit) {
  const chart = element('div',undefined,'waterfalls');
  const annotation = element('p','Select a waterfall segment to read its amount.','waterfall-focus');
  annotation.setAttribute('role','status');
  for (const [index, title] of policyNames.entries()) {
    const amounts = actual.slice(index * 4,index * 4 + 4);
    const heading = element('h4',title);
    const card = element('div',undefined,'waterfall');
    let base = 0;
    const plot = element('div',undefined,'step-plot');
    amounts.forEach((amount,component) => {
      const cell = element('div',undefined,'step-cell');
      const step = element(amount ? 'button' : 'span',undefined,
        amount ? 'step-block tone-' + componentTones[component] : 'step-block step-dash');
      const extent = Math.max(1,scenario.loss);
      step.style.bottom = Math.min(98,100 * base / extent) + '%';
      step.style.height = (100 * amount / extent) + '%';
      base += amount;
      if (amount) {
        step.type = 'button';
        const selection = componentNames[component] + ' · ' + formatAmount(amount,unit);
        step.setAttribute('aria-label',selection);
        step.addEventListener('click',() => { annotation.textContent = title + ' · ' + selection; });
      }
      cell.append(step);
      plot.append(cell);
    });
    const breakdown = element('dl');
    amounts.forEach((amount, component) => {
      const row = element('div');
      const label = element('dt',componentNames[component]);
      label.prepend(element('i',undefined,'legend-dot tone-' + componentTones[component]));
      row.append(label,element('dd',formatAmount(amount,unit)));
      breakdown.append(row);
    });
    card.append(heading,plot,breakdown);
    chart.append(card);
  }
  const [retained,,, uncovered, nextRetained,,, nextUncovered] = actual;
  const delta = retained + uncovered - nextRetained - nextUncovered;
  const verdict = delta > 0 ? 'Improved' : delta < 0 ? 'Worsened' : 'Unchanged';
  const label = element('p',verdict + ' · ' + scenario.name + ' · ' + formatAmount(scenario.loss,unit) + ' modelled loss','detail-verdict');
  const gapSection = element('section',undefined,'gap-detail');
  const title = element('h4','Where the loss goes uncovered');
  const gapTable = element('table',undefined,'gap-table');
  const header = element('thead');
  const headerRow = element('tr');
  for (const name of ['Uninsured band', ...policyNames]) {
    const cell = element('th',name);
    cell.scope = 'col';
    headerRow.append(cell);
  }
  header.append(headerRow);
  const rows = element('tbody');
  ['Below layer 1','Between layers','Above layer 2'].forEach((band,index) => {
    const row = element('tr');
    const caption = element('th',band);
    caption.scope = 'row';
    row.append(caption,...gaps.slice(index * 2,index * 2 + 2).map(value => element('td',formatAmount(value,unit))));
    rows.append(row);
  });
  gapTable.append(header,rows);
  gapSection.append(title,gapTable);
  byId('detail-output').replaceChildren(label,chart,annotation,gapSection);
}

async function inspect(index) {
  if (busy || !result) return;
  const {inputs,details} = result;
  const scenario = inputs.scenarios[index];
  if (!scenario) return;
  for (const button of byId('case-strip').querySelectorAll('button')) {
    button.setAttribute('aria-pressed',String(Number(button.dataset.case) === index));
  }
  setBusy(true);
  byId('detail-output').replaceChildren();
  byId('detail-status').textContent = 'Opening the selected loss ciphertext…';
  try {
    if (!details.has(index)) {
      const stride = sealedBatch.ciphertext.length / inputs.scenarios.length;
      const ciphertext = sealedBatch.ciphertext.slice(index * stride,(index + 1) * stride);
      const {values:waterfall} = await runtime.assess(inputs.schedules,ciphertext,1,true);
      const {values:gaps} = await runtime.assess(inputs.schedules,ciphertext,1,'gaps');
      checkOpened(waterfall, expectedDetail(scenario.loss,inputs.schedules));
      checkOpened(gaps, expectedGaps(scenario.loss,inputs.schedules));
      checkOpened([gaps[0] + gaps[2] + gaps[4],gaps[1] + gaps[3] + gaps[5]], [waterfall[3],waterfall[7]]);
      details.set(index,{waterfall,gaps});
    }
    showDetail(details.get(index),scenario,inputs.unit);
    byId('detail-status').textContent = 'Loss split checked in this browser.';
  } catch (error) {
    invalidate();
    runtime?.dispose();
    runtime = undefined;
    sealedBatch = undefined;
    showMessage('run-error',error.message || 'The loss split could not be verified.');
    byId('run-status').textContent = 'Re-evaluate the portfolio to recover.';
  } finally {
    setBusy(false);
  }
}

async function sensitivity() {
  if (busy || !result?.sensitivityTerms) return;
  const {inputs,sensitivityTerms,summary} = result;
  const pair = [inputs.schedules[1],sensitivityTerms];
  const losses = inputs.scenarios.map(scenario => scenario.loss);
  setBusy(true);
  byId('sensitivity-output').hidden = true;
  byId('sensitivity-status').textContent = 'Testing extra cover on the sealed losses…';
  try {
    const {values} = await runtime.assess(pair,sealedBatch.ciphertext,losses.length);
    checkOpened(values,expectedSummary(losses,pair));
    if (values[0] !== summary[1]) throw new Error('The control portfolio changed. Re-evaluate the loss book.');
    const delta = values[0] - values[1];
    const scenarioCount = values[3];
    result.sensitivity = {extensionUnits:1,retainedBefore:values[0],retainedAfter:values[1],improved:scenarioCount};
    byId('sensitivity-output').textContent = delta === 0
      ? 'The extra limit does not reduce loss in this book.'
      : formatAmount(delta,inputs.unit) + ' less retained loss · ' + scenarioCount + ' ' + (scenarioCount === 1 ? 'case improves.' : 'cases improve.');
    byId('sensitivity-output').hidden = false;
    byId('sensitivity-status').textContent = 'Sensitivity checked. The original comparison remains in the extract.';
  } catch (error) {
    result.sensitivity = undefined;
    byId('sensitivity-status').textContent = error.message || 'Sensitivity failed. The original comparison is still available.';
  } finally {
    setBusy(false);
  }
}

function download(filename, value) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
  const link = element('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

function exportWorksheet() {
  if (!result) return;
  const [baseline, proposed, worsened, improved] = result.summary;
  download('lossfold-private-worksheet.json',{
    schema:'lossfold-private-worksheet-v1',
    inputs:result.inputs,
    exposureUnits:{baseline,proposed},
    outcomes:{improved,worsened,unchanged:result.inputs.scenarios.length-improved-worsened},
    ...(result.sensitivity ? {layerTwoSensitivity:result.sensitivity} : {}),
  });
  byId('export-status').textContent = 'Private worksheet downloaded. It contains scenario values and policy terms.';
}

function exportCommittee() {
  if (!result?.report) return;
  download('lossfold-committee-extract.json',committeePayload());
  byId('export-status').textContent = 'Committee extract saved with the fields shown in the preview.';
}

scheduleFields.addEventListener('input',edit);
scenarioFields.addEventListener('input',edit);
byId('unit').addEventListener('change',edit);
byId('restore').addEventListener('click',restore);
byId('add').addEventListener('click',() => {
  if (busy || scenarioFields.children.length >= MAX_SCENARIOS) return;
  const names = new Set(readInputs().scenarios.map(scenario => scenario.name.toLowerCase()));
  let index = scenarioFields.children.length + 1;
  while (names.has('scenario ' + index)) index++;
  const added = scenarioRow({name:'Scenario ' + index,loss:0});
  scenarioFields.append(added);
  edit();
  added.querySelector('input').focus();
});
scenarioFields.addEventListener('click',event => {
  const remove = event.target.closest('[data-remove]');
  if (busy || !remove || scenarioFields.children.length <= 1) return;
  const row = remove.closest('.scenario-row');
  const neighbor = row.nextElementSibling || row.previousElementSibling;
  row.remove();
  edit();
  neighbor.querySelector('input').focus();
});
byId('run').addEventListener('click',run);
byId('case-strip').addEventListener('click',event => {
  const selected = event.target.closest('[data-case]');
  if (selected) inspect(Number(selected.dataset.case));
});
byId('sensitivity').addEventListener('click',sensitivity);
byId('include-direction').addEventListener('change',drawCommittee);
byId('worksheet').addEventListener('click',exportWorksheet);
byId('report').addEventListener('click',exportCommittee);
window.addEventListener('pagehide',event => {
  if (!event.persisted) runtime?.dispose();
});

restore();
byId('run-status').textContent = 'Loss inputs and keys stay on this device.';
