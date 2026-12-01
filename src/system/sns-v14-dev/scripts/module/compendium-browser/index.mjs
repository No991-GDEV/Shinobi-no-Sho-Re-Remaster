import { SnsCatalog } from '../../catalog-browser.mjs';
import { initialCatalogTab } from '../../catalog-core.mjs';

/**
 * Canonical Foundry V14 packFolders grouping SNS compendium packs by domain (PF2e style).
 */
export const PACK_FOLDER_DEFINITIONS = Object.freeze([
  {
    name: 'SNS · Livro Básico',
    sorting: 'm',
    color: '#8f2117',
    packs: ['basico']
  },
  {
    name: 'SNS · Expansões Oficiais',
    sorting: 'm',
    color: '#2d5986',
    packs: ['hijutsus-1', 'hijutsus-2', 'guia-avancado']
  },
  {
    name: 'SNS · Bestiário e Parceiros',
    sorting: 'm',
    color: '#4b6b2f',
    packs: ['parceiros', 'parceiros-homebrew', 'marionetes', 'bestiario-homebrew', 'bestiario-anime', 'bestiario-inimigos']
  },
  {
    name: 'SNS · Homebrews e Opcionais',
    sorting: 'm',
    color: '#7a5425',
    packs: ['enciclopedia', 'manual', 'ryori', 'legado-do-odio', 'kibaku-revisado', 'pergaminho-canonico', 'venenos-basico-historico']
  }
]);

/**
 * PF2e-style CompendiumBrowser facade wrapping SnsCatalog.
 */
export class SnsCompendiumBrowser extends SnsCatalog {
  static openTab(category = 'equipment', { actor = null, powerId = '' } = {}) {
    const resolvedCategory = category || initialCatalogTab();
    const browser = new SnsCompendiumBrowser({ actor, category: resolvedCategory, powerId });
    return browser.render({ force: true });
  }
}
