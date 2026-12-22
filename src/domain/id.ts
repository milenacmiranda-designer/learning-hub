/**
 * Identificador local. Não precisa ser universalmente único: basta não
 * colidir dentro de um navegador, e carregar o prefixo para quem lê o estado
 * exportado saber de que tipo de coisa se trata.
 */
export const uid = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
