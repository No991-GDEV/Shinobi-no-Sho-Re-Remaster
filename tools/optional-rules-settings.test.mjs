import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  OPTIONAL_RULE_GROUPS,
  OPTIONAL_RULES,
  ACCELERATED_RECOVERY_PROFILES,
  ruleEnabled,
  ruleValue,
  detectRuleConflicts
} from '../src/system/sns-v14-dev/data/optional-rules.mjs';
import { OPTIONAL_SOURCES, sourceEnabled } from '../src/system/sns-v14-dev/data/optional-sources.mjs';

test('Catálogo declarativo possui 29 toggles em 5 grupos com defaults seguros (Básico OFF / Motores ON)', () => {
  assert.equal(OPTIONAL_RULE_GROUPS.length, 5);
  assert.equal(OPTIONAL_RULES.length, 29);
  assert.equal(ACCELERATED_RECOVERY_PROFILES.length, 3);
  assert.equal(new Set(OPTIONAL_RULES.map(r => r.key)).size, 29);

  for (const r of OPTIONAL_RULES) {
    if (['gas', 'encyclopedia', 'killer'].includes(r.group)) {
      assert.equal(r.default, false, `${r.key} deve iniciar desativado por padrão`);
    } else {
      assert.equal(r.default, true, `${r.key} (motor/subsistema) deve iniciar ativo por padrão`);
    }
  }
  assert.equal(OPTIONAL_SOURCES.length, 4);
  assert.equal(OPTIONAL_SOURCES.find(s => s.id === 'bestiario-inimigos')?.default, true);
});

test('ruleEnabled, ruleValue e detectRuleConflicts funcionam com segurança e detectam conflitos', () => {
  assert.equal(ruleEnabled('ruleThreePpPerNc', () => undefined), false);
  assert.equal(ruleEnabled('featureHachimonEngine', () => undefined), true);
  assert.equal(ruleEnabled('ruleThreePpPerNc', k => k === 'ruleThreePpPerNc'), true);
  assert.equal(ruleValue('acceleratedRecoveryProfile', '2nc', () => 'full'), 'full');

  const conflicts = detectRuleConflicts({
    ruleMultipleHijutsus: true,
    ruleTwoLimitedHijutsus: true,
    ruleCriticalSpecialization: true,
    ruleKillerAdvancedTaijutsu: true
  });
  assert.equal(conflicts.length, 2);
  assert.ok(conflicts.some(c => c.a === 'ruleMultipleHijutsus' || c.b === 'ruleMultipleHijutsus'));
  assert.ok(conflicts.some(c => c.a === 'ruleCriticalSpecialization' || c.b === 'ruleCriticalSpecialization'));
});

test('Painel de configurações registra todas as chaves no system-settings.mjs e template exibe todos os grupos', () => {
  const js = fs.readFileSync(new URL('../src/system/sns-v14-dev/scripts/system-settings.mjs', import.meta.url), 'utf8');
  const hbs = fs.readFileSync(new URL('../src/system/sns-v14-dev/templates/system-settings.hbs', import.meta.url), 'utf8');
  assert.ok(js.includes('for(const rule of OPTIONAL_RULES)'));
  assert.ok(js.includes('acceleratedRecoveryProfile'));
  assert.ok(js.includes('heroicActionSessionState'));
  assert.ok(js.includes('resetBasicDefaults'));
  assert.ok(hbs.includes('ruleGroups'));
  assert.ok(hbs.includes('conflicts'));
  assert.ok(hbs.includes('resetBasicDefaults'));
  assert.equal(sourceEnabled('bestiario-inimigos', () => undefined), true);
});
