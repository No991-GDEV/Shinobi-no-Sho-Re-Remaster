import { SnsPredicate } from '../predicate.mjs';

export function validateRollOptionRule(rule) {
  const option = String(rule.option ?? '').trim();
  if (!option || option.length > 80 || !/^[a-z0-9:_-]+$/i.test(option)) {
    throw new Error('RollOption: informe um identificador alfanumérico válido em option.');
  }
  SnsPredicate.validate(rule.predicate);
  const suboptions = Array.isArray(rule.suboptions)
    ? rule.suboptions.map(s => {
        const value = String(s?.value ?? '').trim();
        if (!value || !/^[a-z0-9:_-]+$/i.test(value)) {
          throw new Error('RollOption: suboption.value inválido.');
        }
        const cost = s.cost === undefined || s.cost === null ? undefined : Number(s.cost);
        if (cost !== undefined && (!Number.isInteger(cost) || cost < 0 || cost > 100)) {
          throw new Error('RollOption: suboption.cost inválido.');
        }
        return {
          value,
          label: String(s.label ?? value).trim().slice(0, 100),
          ...(cost !== undefined ? { cost } : {})
        };
      })
    : undefined;
  const cost = rule.cost === undefined || rule.cost === null ? 0 : Number(rule.cost);
  if (!Number.isInteger(cost) || cost < 0 || cost > 100) {
    throw new Error('RollOption: custo deve ser inteiro entre 0 e 100.');
  }
  return {
    key: 'RollOption',
    option,
    label: String(rule.label ?? option).trim().slice(0, 120),
    toggleable: rule.toggleable !== false,
    defaultActive: rule.defaultActive === true,
    action: typeof rule.action === 'string' ? rule.action.trim().slice(0, 40) : 'Livre',
    duration: typeof rule.duration === 'string' ? rule.duration.trim().slice(0, 60) : 'Sustentada',
    cost,
    note: typeof rule.note === 'string' ? rule.note.trim().slice(0, 240) : '',
    ...(suboptions?.length ? { suboptions } : {}),
    predicate: Array.isArray(rule.predicate) ? rule.predicate : []
  };
}

export function applyRollOptionRule(rule, item, actor, domain, synthetics) {
  if (!SnsPredicate.test(rule.predicate, domain)) return;
  const state = actor?.flags?.['sns-v14-dev']?.rollOptions?.[rule.option] ?? actor?.flags?.['sns-v14-dev']?.itemModes?.[rule.option];
  const active = rule.toggleable ? (state?.active ?? rule.defaultActive === true) : true;
  const suboption = state?.suboption ?? state?.stageId ?? rule.suboptions?.[0]?.value ?? '';
  if (active) {
    domain.add(`self:option:${rule.option}`);
    if (suboption) {
      domain.add(`self:option:${rule.option}:${suboption}`);
      domain.add(`self:mode:${rule.option}:${suboption}`);
    }
  }
  if (rule.toggleable) {
    synthetics.toggles.push({
      option: rule.option,
      label: rule.label || item.name,
      itemId: item.id,
      itemName: item.name,
      active,
      action: rule.action || 'Livre',
      duration: rule.duration || 'Sustentada',
      cost: rule.cost ?? 0,
      note: rule.note || '',
      suboptions: rule.suboptions ?? null,
      suboption
    });
  }
}
