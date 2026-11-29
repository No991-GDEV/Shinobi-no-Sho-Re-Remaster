import { rollStructuredJutsuAttack, updateStructuredJutsuTargets } from './cast-pipeline.mjs';

const ns = 'sns-v14-dev';
const TEST_LABELS = {
  cc: 'Corpo a corpo',
  cd: 'À distância',
  lm: 'Ler Movimento'
};

function makeButton(label, fn, { primary = false } = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  if (primary) b.className = 'sns-jutsu-card-attack';
  b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      await fn();
    } catch (e) {
      globalThis.ui?.notifications?.warn?.(e.message);
    } finally {
      if (b.isConnected) b.disabled = false;
    }
  });
  return b;
}

/**
 * Renders tactical controls on Card-First structured jutsu messages in order:
 * Targets status -> Refresh targets -> Roll attack -> Post-attack status.
 */
export async function decorateJutsuCard(message, element) {
  if (message.isContentVisible === false) return;
  const card = message.getFlag?.(ns, 'jutsuCard');
  if (!card || element.querySelector('[data-sns-jutsu-card]')) return;
  const actor = await globalThis.fromUuid?.(card.actorUuid).catch(() => null);
  if (!actor) return;

  const box = document.createElement('section');
  box.className = 'sns-npc-jutsu-controls sns-jutsu-card-controls';
  box.dataset.snsJutsuCard = '';

  const targets = Array.isArray(card.targets) ? card.targets : [];
  const summary = document.createElement('small');
  summary.className = 'sns-jutsu-card-targets';
  summary.textContent = targets.length
    ? `Alvos (${targets.length}): ${targets.map(t => t.name).join(', ')}`
    : card.hasArea
      ? 'Nenhum alvo marcado · posicione a área acima ou marque tokens na cena.'
      : 'Nenhum alvo marcado · marque tokens ou role o ataque direto.';
  box.append(summary);

  const canControl = Boolean(actor.isOwner || globalThis.game?.user?.isGM);
  if (card.status === 'ready') {
    if (canControl) {
      box.append(makeButton('Atualizar alvos marcados', () => updateStructuredJutsuTargets(message)));
      const testLabel = TEST_LABELS[card.testKey] ?? String(card.testKey ?? 'Ataque').toUpperCase();
      box.append(
        makeButton(`Rolar ataque (${testLabel})`, () => rollStructuredJutsuAttack(message), {
          primary: true
        })
      );
    } else {
      const wait = document.createElement('small');
      wait.textContent = 'Aguardando rolagem de ataque do usuário.';
      box.append(wait);
    }
  } else if (card.status === 'attacked') {
    const done = document.createElement('p');
    done.textContent = 'Ataque realizado · defesas, dano e efeitos no cartão da rolagem.';
    box.append(done);
  }

  if (!element.querySelector('[data-sns-jutsu-card]')) {
    (element.querySelector('.message-content') ?? element).append(box);
  }
}
