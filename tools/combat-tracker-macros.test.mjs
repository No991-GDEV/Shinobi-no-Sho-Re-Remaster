import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Hooks = { on() {}, once() {}, off() {} };
globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B, DialogV2: class {} },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }
  },
  documents: { Combat: class {}, Combatant: class {}, ChatMessage: { getSpeaker: () => ({}) } }
};
globalThis.game = {
  user: { id: 'u-p1', isGM: false },
  users: { activeGM: { id: 'u-gm' } }
};

const { combatantHealthBadge, resetCombatantReactionOnTurn } = await import(
  '../src/system/sns-v14-dev/scripts/module/encounter/combat-tracker-ui.mjs'
);
const { buildMacroPayload } = await import(
  '../src/system/sns-v14-dev/scripts/module/system/macros.mjs'
);
const { checkFlavor } = await import(
  '../src/system/sns-v14-dev/scripts/chat-card.mjs'
);

test('combatantHealthBadge oculta valores exatos de inimigos para jogadores e reseta reação no turno', async () => {
  const npc = {
    name: 'Bandido',
    system: {
      resources: {
        vitality: { value: 9, max: 30 },
        chakra: { value: 12, max: 20 }
      }
    }
  };

  const playerView = combatantHealthBadge(npc, { canSeeExact: false });
  assert.equal(playerView.mode, 'qualitative');
  assert.equal(playerView.state, 'wounded');
  assert.equal(playerView.label, 'Ferido');
  assert.equal(playerView.vitality, undefined);

  const gmView = combatantHealthBadge(npc, { canSeeExact: true });
  assert.equal(gmView.mode, 'exact');
  assert.equal(gmView.vitality, 9);
  assert.equal(gmView.vitalityMax, 30);
  assert.equal(gmView.vitalityPct, 30);

  let reactionFlag = true;
  const combatant = {
    id: 'cmb1',
    getFlag: (_ns, k) => (k === 'reactionUsed' ? reactionFlag : null),
    setFlag: async (_ns, k, v) => {
      if (k === 'reactionUsed') reactionFlag = v;
    }
  };
  const resetOk = await resetCombatantReactionOnTurn({ combatants: new Map([['cmb1', combatant]]) }, 'cmb1');
  assert.equal(resetOk, true);
  assert.equal(reactionFlag, false);
});

test('buildMacroPayload gera comandos válidos e checkFlavor aplica classes is-bonus e is-penalty', () => {
  const strikeMacro = buildMacroPayload({
    type: 'SnsMacro',
    macroKind: 'strike',
    actorId: 'a1',
    slug: 'w1',
    variant: 'cc',
    label: 'Kunai (CC)'
  });
  assert.equal(strikeMacro.name, 'Kunai (CC)');
  assert.match(strikeMacro.command, /game\.sns\.macros\.rollStrike\("a1", "w1", "cc"\)/);

  const jutsuMacro = buildMacroPayload({
    type: 'SnsMacro',
    macroKind: 'jutsu',
    actorId: 'a1',
    itemId: 'j1',
    label: 'Katon'
  });
  assert.match(jutsuMacro.command, /game\.sns\.macros\.useJutsu\("a1", "j1"\)/);

  const flavor = checkFlavor({
    key: 'cc',
    name: 'Ataque',
    precision: 7,
    adjustment: 1,
    components: [
      { label: 'Base', type: 'base', value: 4, enabled: true },
      { label: 'Foco', type: 'bonus', value: 2, enabled: true },
      { label: 'Ferimento', type: 'penalty', value: -1, enabled: true }
    ]
  });
  assert.match(flavor, /is-bonus/);
  assert.match(flavor, /is-penalty/);
});
