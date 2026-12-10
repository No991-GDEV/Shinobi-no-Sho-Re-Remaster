import { decorateChatCard } from '../../chat-card.mjs';
import { decorateTechniqueText } from '../../technique-card.mjs';
import { decoratePendingNoRollJutsu } from '../../jutsu-use.mjs';
import { decorateCombatInternals } from '../../combat-chat-ui.mjs';
import { decoratePostRollReactions } from '../system/action/defense-flow.mjs';
import { decorateTestVerdict } from '../../test-verdict.mjs';
import { decorateAreaMessage } from '../../area-service.mjs';
import { decorateJutsuCard } from '../system/jutsu/jutsu-card.mjs';
import { decorateNpcJutsu } from '../../npc-jutsu-ui.mjs';
import { decorateDamageMessage } from '../../damage-chat.mjs';
import { decorateVisualAttack } from '../../visual-attack.mjs';
import { decorateEnvironmentVision } from '../../environment-vision.mjs';
import { decorateJutsuUse } from '../../jutsu-application.mjs';
import { decorateMagenMessage } from '../../magen-ui.mjs';
import { decoratePhantasmMessage } from '../../phantasm-ui.mjs';
import { decorateSupportMessage } from '../../support-ui.mjs';
import { decorateEnvironmentMessage } from '../../environment-ui.mjs';
import { decorateAdvancedEvent } from '../../advanced-ui.mjs';
import { decorateCraftMessage } from '../../crafting-ui.mjs';
import { decorateV2ChatCard } from '../../v2/chrome.mjs';

/**
 * Deterministic chat card pipeline preserving tactical SNS order:
 * Metadata/Text -> 1. Area -> 2. Attack/Targets -> 3. Damage/Visual -> 4. Effects -> Crafting/Events -> Undo footer.
 */
export const CARD_DECORATOR_ORDER = Object.freeze([
  ['decorateChatCard', decorateChatCard],
  ['decorateTechniqueText', decorateTechniqueText],
  ['decoratePendingNoRollJutsu', decoratePendingNoRollJutsu],
  ['decorateCombatInternals', decorateCombatInternals],
  ['decoratePostRollReactions', decoratePostRollReactions],
  ['decorateTestVerdict', decorateTestVerdict],
  ['decorateAreaMessage', decorateAreaMessage],
  ['decorateJutsuCard', decorateJutsuCard],
  ['decorateNpcJutsu', decorateNpcJutsu],
  ['decorateDamageMessage', decorateDamageMessage],
  ['decorateVisualAttack', decorateVisualAttack],
  ['decorateEnvironmentVision', decorateEnvironmentVision],
  ['decorateJutsuUse', decorateJutsuUse],
  ['decorateMagenMessage', decorateMagenMessage],
  ['decoratePhantasmMessage', decoratePhantasmMessage],
  ['decorateSupportMessage', decorateSupportMessage],
  ['decorateEnvironmentMessage', decorateEnvironmentMessage],
  ['decorateAdvancedEvent', decorateAdvancedEvent],
  ['decorateCraftMessage', decorateCraftMessage]
]);

export async function renderSnsChatCard(message, element) {
  if (!element) return;
  for (const [name, fn] of CARD_DECORATOR_ORDER) {
    try {
      await fn(message, element);
    } catch (error) {
      console.warn(`SNS · CardRouter (${name})`, error);
    }
  }
  const undoFooter = element.querySelector?.('[data-cast-undo]');
  const container = element.querySelector?.('.message-content') ?? element;
  if (undoFooter && container && undoFooter.parentElement === container) {
    container.append(undoFooter);
  }
  decorateV2ChatCard(message, element);
}
