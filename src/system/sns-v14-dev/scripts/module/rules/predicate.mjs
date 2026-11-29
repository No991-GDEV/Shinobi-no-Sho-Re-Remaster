/**
 * Evaluates PF2e-style predicate arrays against a Set/iterable of actor/context rollOptions.
 */
export class SnsPredicate {
  static test(predicate = [], domain = new Set()) {
    if (!Array.isArray(predicate) || predicate.length === 0) return true;
    const options = domain instanceof Set ? domain : new Set(domain ?? []);
    return predicate.every(clause => SnsPredicate.#testClause(clause, options));
  }

  static validate(predicate = []) {
    if (predicate === undefined || predicate === null) return [];
    if (!Array.isArray(predicate) || predicate.length > 20) {
      throw new Error('Predicado deve ser uma lista com até 20 cláusulas.');
    }
    for (const clause of predicate) {
      SnsPredicate.#validateClause(clause, 0);
    }
    return predicate;
  }

  static #testClause(clause, options) {
    if (typeof clause === 'string') return options.has(clause);
    if (!clause || typeof clause !== 'object') return false;
    if (Object.hasOwn(clause, 'not')) return !SnsPredicate.#testClause(clause.not, options);
    if (Array.isArray(clause.or)) return clause.or.some(sub => SnsPredicate.#testClause(sub, options));
    if (Array.isArray(clause.and)) return clause.and.every(sub => SnsPredicate.#testClause(sub, options));
    return false;
  }

  static #validateClause(clause, depth) {
    if (depth > 4) throw new Error('Predicado muito aninhado.');
    if (typeof clause === 'string') {
      if (!clause.trim() || clause.length > 120) throw new Error('Cláusula de predicado inválida.');
      return;
    }
    if (!clause || typeof clause !== 'object') throw new Error('Cláusula de predicado inválida.');
    if (Object.hasOwn(clause, 'not')) {
      SnsPredicate.#validateClause(clause.not, depth + 1);
      return;
    }
    if (Array.isArray(clause.or)) {
      for (const sub of clause.or) SnsPredicate.#validateClause(sub, depth + 1);
      return;
    }
    if (Array.isArray(clause.and)) {
      for (const sub of clause.and) SnsPredicate.#validateClause(sub, depth + 1);
      return;
    }
    throw new Error('Operador de predicado desconhecido.');
  }
}

export function testPredicate(predicate = [], domain = new Set()) {
  return SnsPredicate.test(predicate, domain);
}
