import {
  MAX_LOSS, MAX_SCENARIOS, MIN_COMMITTEE, exampleInputs,
  validateSchedule, validateScenarios, coverageIntervals, committeeReport,
} from './model.mjs';
import { startRuntime } from './runtime.mjs';
import { expectedSummary, expectedDetail } from './oracle.mjs';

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
  byId('scenario-select').disabled = busy;
  byId('inspect').disabled = busy || !result;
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
  const drawings = schedules.map((policy, index) => {
    const row = element('div', undefined, 'map-row');
    row.append(element('span', policyNames[index], 'map-name'));
    if (validateSchedule(policy)) {
      row.append(element('span', 'Check schedule fields', 'map-invalid'));
    } else {
      const items = coverageIntervals(policy);
      const names = {retained:'Deductible',one:'Layer 1',two:'Layer 2',gap:'Uncovered'};
      const graph = chartTrack(items.map(([tone,size]) => [tone,size,names[tone] + ' · ' + size + ' units']), MAX_LOSS);
      graph.setAttribute('role','img');
      graph.setAttribute('aria-label', items.filter(([,size]) => size > 0)
        .map(([tone,size]) => names[tone] + ' ' + size).join(', '));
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
  byId('report-empty').textContent = 'Available after a completed run of at least four scenarios.';
  byId('detail-output').replaceChildren();
  byId('export-status').textContent = '';
  showMessage('run-error','');
  if (stale) byId('run-status').textContent = 'Inputs changed. Run the comparison to refresh the results.';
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
  byId('run-status').textContent = 'Example loaded. Scenario values and keys stay in this browser.';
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
    ? 'Portfolio exposure is unchanged.'
    : (difference > 0 ? 'The proposal reduces exposure by ' : 'The proposal increases exposure by ')
      + formatAmount(Math.abs(difference),inputs.unit) + '.';

  const changed = [summary[3],summary[2],inputs.scenarios.length-summary[2]-summary[3]];
  byId('distribution-counts').replaceChildren(...changed.map((value,index) => {
    const cell = element('div',undefined,'outcome outcome-' + index);
    cell.append(element('strong',String(value)),element('span',outcomeNames[index]));
    return cell;
  }));
}

function renderAnalysis() {
  renderExposure();
  byId('scenario-select').replaceChildren(...result.inputs.scenarios.map(({name},index) => {
    const option = element('option',name);
    option.value = index;
    return option;
  }));
  byId('detail-status').textContent = 'Choose a scenario to open its encrypted waterfall.';
  byId('detail-output').replaceChildren();

  if (result.report) {
    const {scenarios, improved, worsened, unchanged} = result.report;
    const fields = [['Scenarios assessed',scenarios],['Improved',improved],['Worsened',worsened],['Unchanged',unchanged]];
    byId('report-preview').replaceChildren(...fields.map(([label,value]) => {
      const row = element('div');
      row.append(element('dt',label),element('dd',String(value)));
      return row;
    }));
    byId('report-empty').hidden = true;
    byId('report-preview').hidden = false;
  } else {
    byId('report-empty').textContent = 'Add more scenarios and rerun to create a committee brief.';
  }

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
  byId('run-status').textContent = 'Preparing Primus encryption…';
  try {
    runtime ||= await startRuntime();
    const losses = inputs.scenarios.map(scenario => scenario.loss);
    const key = losses.join(',');
    if (sealedBatch?.key !== key) {
      sealedBatch = {key, ciphertext:runtime.seal(losses)};
    }
    byId('run-status').textContent = 'Evaluating encrypted portfolio…';
    const {values, milliseconds} = await runtime.assess(inputs.schedules,sealedBatch.ciphertext,losses.length);
    checkOpened(values, expectedSummary(losses,inputs.schedules));
    result = {
      inputs,
      summary:values,
      runsInMs:Math.round(milliseconds),
      report:losses.length >= MIN_COMMITTEE ? committeeReport(values,losses.length) : null,
    };
    renderAnalysis();
    byId('run-status').textContent = 'Comparison complete · ' + (milliseconds/1000).toFixed(2) + ' s of encrypted evaluation';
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

function showDetail(actual, scenario, unit) {
  const chart = element('div',undefined,'waterfalls');
  const annotation = element('p','Select a waterfall segment to read its amount.','waterfall-focus');
  annotation.setAttribute('role','status');
  for (const [index, title] of policyNames.entries()) {
    const amounts = actual.slice(index * 4,index * 4 + 4);
    const heading = element('h4',title);
    const card = element('div',undefined,'waterfall');
    const segments = amounts.map((amount, component) =>
      [componentTones[component],amount,componentNames[component] + ' · ' + formatAmount(amount,unit)]);
    const breakdown = element('dl');
    amounts.forEach((amount, component) => {
      const row = element('div');
      const label = element('dt',componentNames[component]);
      label.prepend(element('i',undefined,'legend-dot tone-' + componentTones[component]));
      row.append(label,element('dd',formatAmount(amount,unit)));
      breakdown.append(row);
    });
    const graph = chartTrack(segments,Math.max(1,scenario.loss),selection => {
      annotation.textContent = title + ' · ' + selection;
    });
    card.append(heading,graph,breakdown);
    chart.append(card);
  }
  const [retained,,, uncovered, nextRetained,,, nextUncovered] = actual;
  const delta = retained + uncovered - nextRetained - nextUncovered;
  const verdict = delta > 0 ? 'Improved' : delta < 0 ? 'Worsened' : 'Unchanged';
  const label = element('p',verdict + ' · ' + scenario.name + ' · ' + formatAmount(scenario.loss,unit) + ' modelled loss','detail-verdict');
  byId('detail-output').replaceChildren(label,chart,annotation);
}

function resetDetail() {
  byId('detail-output').replaceChildren();
  byId('detail-status').textContent = 'Open the selected scenario to see its components.';
}

async function inspect() {
  if (busy || !result) return;
  const index = Number(byId('scenario-select').value);
  const {inputs} = result;
  const scenario = inputs.scenarios[index];
  if (!scenario) return;
  setBusy(true);
  byId('detail-output').replaceChildren();
  byId('detail-status').textContent = 'Evaluating the selected ciphertext…';
  try {
    const stride = sealedBatch.ciphertext.length / inputs.scenarios.length;
    const ciphertext = sealedBatch.ciphertext.slice(index * stride,(index + 1) * stride);
    const {values} = await runtime.assess(inputs.schedules,ciphertext,1,true);
    checkOpened(values, expectedDetail(scenario.loss,inputs.schedules));
    showDetail(values,scenario,inputs.unit);
    byId('detail-status').textContent = 'Waterfall opened locally and checked.';
  } catch (error) {
    invalidate();
    runtime?.dispose();
    runtime = undefined;
    sealedBatch = undefined;
    showMessage('run-error',error.message || 'The waterfall could not complete.');
    byId('run-status').textContent = 'Analysis cleared. Run the comparison again.';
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
  });
  byId('export-status').textContent = 'Private worksheet downloaded. It contains scenario values and policy terms.';
}

function exportCommittee() {
  if (!result?.report) return;
  download('lossfold-committee-report.json',result.report);
  byId('export-status').textContent = 'Committee report downloaded with outcome counts only.';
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
byId('scenario-select').addEventListener('change',resetDetail);
byId('inspect').addEventListener('click',inspect);
byId('worksheet').addEventListener('click',exportWorksheet);
byId('report').addEventListener('click',exportCommittee);
window.addEventListener('pagehide',event => {
  if (!event.persisted) runtime?.dispose();
});

restore();
byId('run-status').textContent = 'Scenario values and keys stay in this browser.';
