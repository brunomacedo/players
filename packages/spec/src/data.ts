import ageRatingsJson from '../../../spec/age-ratings.json';
import engineJson from '../../../spec/engine.json';
import iconsJson from '../../../spec/icons.json';
import inputJson from '../../../spec/input.json';
import keysJson from '../../../spec/keys.json';
import layoutJson from '../../../spec/layout.json';
import stateMachineJson from '../../../spec/state-machine.json';
import enJson from '../../../spec/strings/en.json';
import ptBRJson from '../../../spec/strings/pt-BR.json';
import themeJson from '../../../spec/theme.json';
import type {
  AgeRatingEntry,
  EngineSpec,
  IconsSpec,
  InputSpec,
  KeysSpec,
  LayoutSpec,
  StateMachineSpec,
  Strings,
  ThemeSpec,
} from './types';

/** Os arquivos da spec, tipados. Nenhum valor de regra deve ser escrito fora deles. */
export const stateMachine = stateMachineJson as unknown as StateMachineSpec;
export const inputSpec = inputJson as unknown as InputSpec;
export const layout = layoutJson as unknown as LayoutSpec;
export const theme = themeJson as ThemeSpec;
export const engineSpec = engineJson as unknown as EngineSpec;
export const icons = iconsJson as IconsSpec;
export const keys = keysJson as unknown as KeysSpec;
export const ageRatings = ageRatingsJson as Record<string, Record<string, AgeRatingEntry>>;
export const strings: Record<string, Strings> = { 'pt-BR': ptBRJson, en: enJson };

/** Textos do idioma pedido; cai para o idioma base e depois para pt-BR. */
export function getStrings(locale: string): Strings {
  const lang = locale.split('-')[0] ?? '';
  return strings[locale] ?? strings[lang] ?? (strings['pt-BR'] as Strings);
}

/** Troca `{nome}` pelos valores informados. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}
