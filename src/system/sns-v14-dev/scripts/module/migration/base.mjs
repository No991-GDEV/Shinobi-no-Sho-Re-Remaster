/**
 * Base class for idempotent world schema migrations (PF2e style).
 */
export class SnsMigrationBase {
  static version = 0;
  static label = '';

  get version() {
    return this.constructor.version;
  }

  get label() {
    return this.constructor.label || `Migração v${this.version}`;
  }

  /** @returns {Record<string, unknown>|null} Flat dot-path update patch or null. */
  async updateActor(_actor) {
    return null;
  }

  /** @returns {Record<string, unknown>|null} Flat dot-path update patch or null. */
  async updateItem(_item) {
    return null;
  }

  /** @returns {Promise<boolean>} */
  async updateWorld() {
    return false;
  }
}
