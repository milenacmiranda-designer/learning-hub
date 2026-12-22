/**
 * Frase de abertura do dashboard.
 *
 * Vem de um banco local, escrito à mão. A aplicação roda inteira no navegador,
 * sem backend e sem chave de API, então não existe geração de texto em tempo
 * de execução.
 *
 * Cada atualização da página avança uma posição. O contador fica no
 * `localStorage`: em `sessionStorage` ele zerava ao fechar a aba, e quem abre o
 * app uma vez por dia via sempre o mesmo começo. Avançar em ordem, em vez de
 * sortear, garante que nada se repete antes de passar pelo banco inteiro.
 */

const SERIAS = [
  'Pequenos passos todos os dias constroem grandes conquistas.',
  'Constância vale mais do que intensidade isolada.',
  'Hoje basta avançar um pouco mais do que ontem.',
  'O que você pratica com atenção, você domina.',
  'Entender é o começo; usar é o que fixa.',
  'Trinta minutos focados valem mais que três horas dispersas.',
  'Errar faz parte: o registro do erro é que vira aprendizado.',
  'Você não precisa saber tudo hoje, só continuar amanhã.',
  'Repetição espaçada é o atalho honesto da memória.',
  'Comece pela parte difícil enquanto a cabeça está fresca.',
  'Progresso invisível também é progresso.',
  'Toda semana concluída é uma habilidade a mais no portfólio.',
  'Estudar pouco e sempre vence estudar muito e raramente.',
  'A prática deliberada transforma conhecimento em repertório.',
  'Feche o dia sabendo exatamente onde vai recomeçar.',
  'Uma hora hoje vale duas horas adiadas para domingo.',
  'O plano serve a você, não o contrário: ajuste e siga.',
  'Quem revisa no dia certo estuda menos no fim.',
  'Aprender a nomear é metade de aprender a usar.',
  'A dúvida que você anota hoje é a resposta que você acha amanhã.',
  'Dia ruim de estudo ainda conta como dia de estudo.',
  'Prefira terminar uma coisa a começar três.',
  'Vocabulário novo só gruda depois de sair da sua boca.',
  'Refazer o exercício que deu errado vale mais que fazer dez novos.',
  'Você está construindo repertório, não colecionando aulas.',
  'O cronômetro não julga: ele só mostra o que aconteceu.',
  'Atraso não é fracasso, é informação sobre o seu ritmo.',
  'Entregue a versão feia; a bonita vem na segunda passada.',
  'Explicar em voz alta revela o que você só achava que sabia.',
  'Componente bem nomeado hoje é uma hora economizada depois.',
  'Primeiro faça funcionar, depois faça caber no grid.',
  'Ninguém domina Auto Layout lendo sobre Auto Layout.',
  'Falar errado e ser entendida já é inglês funcionando.',
  'Uma reunião em inglês ensina mais que uma semana de lista de palavras.',
  'Sotaque não atrapalha; silêncio sim.',
  'Leia em voz alta: o ouvido aprende junto com o olho.',
  'Troque "não sei dizer" por "deixa eu tentar de outro jeito".',
  'Estudar cansada conta, desde que você registre e pare na hora certa.',
  'Descanso planejado faz parte do plano, não é falha dele.',
  'O portfólio cresce por acúmulo de terminados, não de iniciados.',
  'Uma referência copiada com atenção ensina mais que dez salvas.',
  'Hoje você só precisa abrir o arquivo. O resto costuma vir junto.',
  'Consistência é o que transforma interesse em competência.',
  'Repita até ficar sem graça: é aí que virou automático.',
  'Você vai agradecer amanhã pelo que registrar hoje.',
];

const ENGRACADAS = [
  'Seu inglês não morde. No máximo, conjuga errado.',
  'Abra o Figma antes que a preguiça abra a Netflix.',
  'O boleto já está fluente em chegar todo mês. Sua vez.',
  'Motivação é visita: às vezes aparece. Disciplina mora aqui e lava a louça.',
  'Estude agora e passe o resto do dia se achando insuportável.',
  'Um café, uma aula. Dois cafés, duas aulas. Três cafés, chame alguém.',
  'O sofá vai continuar lá daqui a 25 minutos. Ele não tem outros planos.',
  'Ninguém nasceu sabendo Auto Layout. Alguns só disfarçam melhor.',
  'Segunda-feira é só uma terça com má reputação. Estude igual.',
  'Você já leu esta frase. Tecnicamente, a sessão começou.',
  'Seu cérebro pediu férias. Ofereça 10 minutos e negocie.',
  'Se o verbo é irregular, imagine a rotina de quem estuda. Siga em frente.',
  'Frame 427 também já foi alguém sem nome. Dê um rumo a ele.',
  'Pronúncia perfeita é opcional. Cara de quem sabe, recomendada.',
  'Procrastinar também cansa. Pelo menos estudar rende certificado.',
  'O componente quebrou? Parabéns, agora você sabe onde não mexer.',
  'Ontem você prometeu que seria hoje. Ontem estava certíssima.',
  'Errou com confiança? Metade da fluência já veio.',
  'Nem todo herói usa capa. Alguns só fecham a aba do Instagram.',
  'Seu eu do futuro mandou lembranças e perguntou da aula de hoje.',
  'Desistir dá trabalho: tem que explicar para todo mundo. Melhor estudar.',
  'Planejar o estudo é ótimo. Estudar o planejado é o plot twist.',
  'O cursor está piscando para você. Retribua.',
  'Falta de tempo tem cura: chama-se celular em outro cômodo.',
  'Hoje o cabelo não ajudou, mas o phrasal verb ainda pode ajudar.',
  'Cada aula concluída é uma desculpa que perde o emprego.',
  'Devagar se vai ao longe. Deitada, nem tanto.',
  'Dá para chorar e praticar listening ao mesmo tempo. Chama-se série legendada.',
  'Organize as camadas. As da vida ficam para outra trilha.',
  'A gramática inglesa não faz sentido para ninguém. Você está em boa companhia.',
  'Faça com sono, faça com café, mas salve o arquivo.',
  'Sua lista de "depois eu vejo" já pode votar. Escolha uma coisa.',
  'Genialidade ajuda, mas quem entrega é a teimosia.',
  'Não é pressão, mas o botão "Iniciar estudo" está olhando para você.',
  'Vinte minutos passam voando. Na prancha não, mas aqui sim.',
  'Todo portfólio bonito esconde um arquivo chamado final_final_v7.',
  'A reunião podia ser um e-mail. Esta aula, infelizmente, não.',
  'Hoje é um ótimo dia para entender o que você fingiu entender ontem.',
  'Se der branco, use como espaçamento. É design.',
  'A sexta chega para todos. A fluência, só para quem estudou na quarta.',
  'Comece mal. Começar bem tem uma fila enorme.',
  'Seu sotaque tem personalidade. Deixe ele falar na reunião.',
  'Estudar não emagrece, mas pesa menos que a culpa.',
  'Grandes mestres também já perguntaram onde fica o botão.',
  'Meta do dia: saber uma coisa a mais e reclamar de uma a menos.',
];

/** Alterna uma de humor e uma séria, para nenhuma das duas cansar. */
export const PHRASES = Array.from(
  { length: Math.max(SERIAS.length, ENGRACADAS.length) },
  (_, i) => [ENGRACADAS[i], SERIAS[i]],
)
  .flat()
  .filter((phrase): phrase is string => phrase !== undefined);

/** A frase da posição `step`. Passando do fim, dá a volta. */
export function phraseAt(step: number): string {
  const size = PHRASES.length;
  return PHRASES[((step % size) + size) % size]!;
}

const STEP_KEY = 'learning-hub:phrase-step';

const randomStep = () => Math.floor(Math.random() * PHRASES.length);

/**
 * Posição atual. Na primeira visita, ou se o navegador recusar o
 * armazenamento, sorteia: a frase ainda muda a cada atualização.
 */
export function currentStep(): number {
  try {
    const raw = localStorage.getItem(STEP_KEY);
    const step = raw === null ? NaN : Number(raw);
    return Number.isInteger(step) ? step : randomStep();
  } catch {
    return randomStep();
  }
}

/** Deixa a próxima abertura com a frase seguinte. Escrita: roda em efeito. */
export function saveNextStep(shown: number): void {
  try {
    localStorage.setItem(STEP_KEY, String((shown + 1) % PHRASES.length));
  } catch {
    // Sem armazenamento, a próxima abertura sorteia.
  }
}
