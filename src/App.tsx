import { useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./supabase";
import { getOfflineMemories, saveOfflineMemory, removeOfflineMemory, getArchiveSnapshot, saveArchiveSnapshot, saveCachedFile, getCachedFile, type OfflineMemory } from "./offline";
import "./style.css";

type MediaItem = { id: string; entry_id: string | null; media_type: "image" | "video" | "music" | "audio" | "document" | "file"; url: string; title: string; sort_order?: number; storagePath?: string; localOnly?: boolean };
type Entry = {
  id: string;
  entry_date?: string;
  event_date?: string | null;
  keep_created_at?: string | null;
  keep_updated_at?: string | null;
  source_platform?: string | null;
  duplicate_of?: string | null;
  source_body_html?: string | null;
  source_title?: string | null;
  source_entry_date?: string | null;
  source_movement_index?: number | null;
  title?: string;
  body_html?: string;
  movement_index: number;
  source_order?: number;
  mediaItems?: MediaItem[];
  localPending?: boolean;
};

function entryTimestamp(entry: Entry): number | null {
  if (entry.source_platform === "Google Keep" && entry.keep_created_at) {
    const created = Date.parse(entry.keep_created_at);
    if (Number.isFinite(created)) {
      const local = new Date(created);
      return new Date(local.getFullYear(), local.getMonth(), local.getDate(), 12).getTime();
    }
  }
  if (entry.event_date && /^\d{4}-\d{2}-\d{2}$/.test(entry.event_date)) {
    const value = Date.parse(entry.event_date + "T12:00:00");
    if (Number.isFinite(value)) return value;
  }
  const raw = (entry.entry_date || "").trim();
  if (/texto de abertura/i.test(raw)) return Number.NEGATIVE_INFINITY;
  const numeric = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (numeric) return new Date(Number(numeric[3]), Number(numeric[2]) - 1, Number(numeric[1]), 12).getTime();
  const months: Record<string, number> = { janeiro:0, fevereiro:1, março:2, marco:2, abril:3, maio:4, junho:5, julho:6, agosto:7, setembro:8, outubro:9, novembro:10, dezembro:11 };
  const lower = raw.toLocaleLowerCase("pt-BR");
  const range = lower.match(/^(\d{1,2}) e \d{1,2} de ([\p{L}]+) de (\d{4})$/u);
  if (range && months[range[2]] !== undefined) return new Date(Number(range[3]), months[range[2]], Number(range[1]), 12).getTime();
  const long = lower.match(/(?:[\p{L}-]+,?\s*)?(\d{1,2}) de ([\p{L}]+) de (\d{4})/u);
  if (long && months[long[2]] !== undefined) return new Date(Number(long[3]), months[long[2]], Number(long[1]), 12).getTime();
  const monthOnly = lower.match(/^([\p{L}]+) de (\d{4})$/u);
  if (monthOnly && months[monthOnly[1]] !== undefined) return new Date(Number(monthOnly[2]), months[monthOnly[1]], 1, 12).getTime();
  return null;
}

const movements = [
  "Antes dos recomeços",
  "Uma vida começando de uma vez",
  "Quando as mudanças pesam",
  "Aprender a olhar para dentro",
  "Entre perdas e reconstruções",
  "O que permanece e floresce",
];

const tcc = "<article class=\"cartao-sentimento cartao-monografia\">\n<div class=\"cabecalho-cartao\">\n<h2 class=\"titulo-entrada\">Por Obrigação ou Por Prazer?</h2>\n<p class=\"tcc-subtitle\">O hábito de ler como forma de lazer</p>\n</div>\n<div class=\"conteudo-expansivel\">\n    <div class=\"intro-card\">\n        Em 2014, durante minha trajetória no Curso Superior de Tecnologia em Gestão Desportiva e de Lazer no IFRN Campus Natal Cidade Alta, decidi investigar uma provocação central sob a orientação do Prof. Dr. Marcel Lúcio Matias Ribeiro: quando foi que a leitura deixou de ser uma descoberta leve para se tornar um dever pesado?
        \n    </div>\n\n    <p>Na maioria das vezes, o primeiro contato com os livros acontece na escola. É com a alfabetização que começamos a decifrar códigos e letras. Contudo, como nos lembrava Paulo Freire em <em>A importância do ato de ler</em>, a leitura do mundo antecede a leitura das palavras. Antes mesmo de interpretar os símbolos gráficos, nós já 'lemos' o ambiente ao nosso redor, nossas experiências e nossas memórias.</p>\n\n    <blockquote>\"Somente nas leituras desinteressadas é que se pode encontrar um livro que se torna o 'seu' livro.\"<cite style=\"display:block;font-size:0.85rem;margin-top:6px;color:#636e72\">— Italo Calvino, 2004</cite></blockquote>\n\n    <p>Ainda assim, o ambiente escolar frequentemente transforma esse ato em uma obrigação funcional, imposta para testar conhecimentos e cumprir programas didáticos. Essa cobrança rigorosa muitas vezes afasta os jovens do prazer genuíno de ler.</p>\n\n    <h2>1. O Lazer e as Dimensões da Leitura</h2>\n    <p>Ao analisar a leitura sob a ótica do lazer, fundamentada nas pesquisas do sociólogo Joffre Dumazedier, percebe-se que ela se encaixa no <span class=\"highlight\">interesse intelectual</span>. O lazer é compreendido como um conjunto de ocupações às quais o indivíduo entrega-se de livre vontade — seja para repousar, divertir-se ou desenvolver sua formação de maneira desinteressada.</p>\n\n    <div class=\"timeline-container\">\n        <div class=\"timeline-item\">\n            <span class=\"timeline-step\">Fase 1 • Infância</span>\n            <div class=\"timeline-title\">A Leitura do Mundo (Paulo Freire)</div>\n            <div class=\"timeline-desc\">Primeiras percepções sensoriais e emocionais do ambiente antes do domínio do código escrito.</div>\n        </div>\n        \n        <div class=\"timeline-item\">\n            <span class=\"timeline-step\">Fase 2 • Alfabetização &amp; Família</span>\n            <div class=\"timeline-title\">O Despertar pelo Afeto</div>\n            <div class=\"timeline-desc\">Influência de parentes e descoberta de sagas marcantes (ex: <em>Harry Potter</em> com incentivo da família).</div>\n        </div>\n\n        <div class=\"timeline-item\">\n            <span class=\"timeline-step\">Fase 3 • O Choque Escolar</span>\n            <div class=\"timeline-title\">A Leitura Funcional Obrigatória</div>\n            <div class=\"timeline-desc\">A imposição de relatórios e provas transforma o ato de ler em uma obrigação racional e utilitária.</div>\n        </div>\n\n        <div class=\"timeline-item\">\n            <span class=\"timeline-step\">Fase 4 • Ensino Superior no IFRN</span>\n            <div class=\"timeline-title\">Reencontro nas Brechas do Tempo</div>\n            <div class=\"timeline-desc\">Busca voluntária por ficção, e-books e literatura como refúgio em meio à rotina de estudos.</div>\n        </div>\n    </div>\n\n    <p>Maria Helena Martins divide a experiência da leitura em três níveis complementares:</p>\n    <ul>\n        <li><strong>Sensorial:</strong> A percepção física e estética do objeto livro (cheiro, textura, toque).</li>\n        <li><strong>Emocional:</strong> A empatia e a conexão direta com as histórias e personagens.</li>\n        <li><strong>Racional:</strong> A busca crítica por conceitos, diálogo e utilidade acadêmica.</li>\n    </ul>\n\n    <div class=\"comparison-grid\">\n        <div class=\"card-pleasure\">\n            <div class=\"card-title\">Leitura por Prazer</div>\n            <p style=\"font-size:0.95rem;text-indent:0;color:#2c3e50;\">Baseada nos níveis emocional e sensorial. Promove fruição, relaxamento, desenvolvimento da sensibilidade e o \"fluxo\" de bem-estar pessoal.</p>\n        </div>\n        <div class=\"card-obligation\">\n            <div class=\"card-title\">Leitura por Obrigação</div>\n            <p style=\"font-size:0.95rem;text-indent:0;color:#2c3e50;\">Restrita ao nível racional utilitário. Focada no cumprimento de tarefas, relatórios e avaliações, gerando por vezes afastamento do hábito.</p>\n        </div>\n    </div>\n\n    <h2>2. Vozes do Campo: O Hábito na Prática</h2>\n    <p>Para verificar como essas teorias se aplicavam na realidade, entrevistei estudantes dos cursos técnicos integrados de Informática e Mecatrônica do IFRN Câmpus Parnamirim. As conversas revelaram realidades fascinantes sobre o surgimento do hábito e suas barreiras.</p>\n\n    <div class=\"avatar-grid\">\n        <div class=\"avatar-card\">\n            <img src=\"https://encrypted-tbn3.gstatic.com/licensed-image?q=tbn:ANd9GcQsKA6Vs47RmNRzelpV2BYrhmPBOpOZxK1lZTV84jDUgGzv-jE4luJ_BIK-DSWemANiwO5vA2G9pxQ-qZI\" alt=\"Capa Harry Potter\" class=\"book-cover-circle\">\n            <span class=\"avatar-tag\">Aluna 01</span>\n            <div class=\"avatar-book\">Harry Potter</div>\n            <div class=\"avatar-quote\">\"Minha tia é professora... com seis anos ela já começou a mostrar <em>Harry Potter</em> pra mim. Senti mais facilidade na escola e fui tomando gosto.\"</div>\n        </div>\n\n        <div class=\"avatar-card\">\n            <img src=\"https://encrypted-tbn0.gstatic.com/licensed-image?q=tbn:ANd9GcRBEGc_s7q9suemaHvNhWq_ufZddZxMTYbkw6DLzxsHXRJ9GeAr5JVXproZNRtEK6BzSev_tmjNgeVvbFo\" alt=\"Capa A Menina que Roubava Livros\" class=\"book-cover-circle\">\n            <span class=\"avatar-tag\">Aluna 06</span>\n            <div class=\"avatar-book\">A Menina que Roubava Livros</div>\n            <div class=\"avatar-quote\">\"Eu fui na Bienal e vi um livro... Eu me apaixonei... Quando você lê, você vê as coisas de outra forma.\"</div>\n        </div>\n\n        <div class=\"avatar-card\">\n            <img src=\"https://encrypted-tbn1.gstatic.com/licensed-image?q=tbn:ANd9GcQL9k3F2uCbqoPZStA8QQbrWOKX94xYe0L4l9TVd2Ba3rYj8nckvan-Jw0QL9G8NHPtvnqcsAqEvMJf8bs\" alt=\"Capa O Hobbit\" class=\"book-cover-circle\">\n            <span class=\"avatar-tag\">Aluno 21</span>\n            <div class=\"avatar-book\">Fantasias e Mundos</div>\n            <div class=\"avatar-quote\">\"Leitura para mim é sair desse mundo turbulento e ir para um mundo que é só meu. Construir fantasias e recriar as cenas na imaginação.\"</div>\n        </div>\n    </div>\n\n    <div class=\"student-quote\">\n        <span class=\"student-tag\">O Desafio do Acesso — Aluno 23</span>\n        \"Não leio por prazer por falta de tempo e porque não é disponível. É muito caro... só leio os que o professor passa porque é obrigado.\"\n    </div>\n\n    <h2>3. Transformação e Qualidade de Vida</h2>\n    <p>Quando a leitura ocorre nos momentos de lazer, ela impacta diretamente o estilo de vida e a construção da identidade do leitor. Como ressaltou Mihaly Csikszentmihalyi em seus estudos sobre a psicologia do envolvimento, a realização de atividades por escolha própria gera a experiência de \"fluxo\", essencial para a satisfação pessoal.</p>\n\n    <div class=\"student-quote\">\n        <span class=\"student-tag\">Amadurecimento e Empatia — Aluno 07</span>\n        \"Com alguns livros você passa a entender os sentimentos que algumas pessoas tinham. Você passa a ver o mundo de outras maneiras... Você se torna mais maduro, muito mais maduro lendo.\"\n    </div>\n\n    <h2>Considerações e Memórias</h2>\n    <p>Este trabalho mostrou que a obrigação e o prazer não precisam ser inimigos irreconciliáveis. Embora a escola desempenhe o papel essencial de introduzir o conhecimento, o verdadeiro hábito da leitura consolida-se nas brechas do tempo livre, no desinteresse produtivo do lazer e na liberdade de escolha.</p>\n    <p style=\"font-size:0.85rem;color:#636e72;text-indent:0;margin-top:20px;text-align:center;\">Publicado originalmente em 2014/2015 como Trabalho de Conclusão de Curso (TCC) no IFRN Campus Natal Cidade Alta. Orientação: Prof. Dr. Marcel Lúcio Matias Ribeiro.</p>\n</div>\n</article>";

const tccLegacy = "<details class=\"tcc-versao-anterior\"><summary>Apresentação preservada da versão anterior do arquivo</summary><div class=\"conteudo-expansivel\">\n<div class=\"intro-card\">\n        Em 2014, enquanto concluía o Curso Superior de Tecnologia em Gestão Desportiva e de Lazer no IFRN Campus Natal Cidade Alta, apresentei um trabalho que aproximava dois assuntos que nem sempre aparecem juntos: leitura e lazer. O título era uma pergunta direta — <strong>“Por obrigação ou por prazer? O hábito de ler como forma de lazer”</strong>. Sob a orientação do Prof. Dr. Marcel Lúcio Matias Ribeiro, procurei compreender como a leitura escolhida livremente podia participar da vida dos jovens e da construção da qualidade de vida.\n    </div>\n<h2>Alguns pontos da pesquisa</h2>\n<ul class=\"pontos\"><li><strong>Participantes:</strong> 23 adolescentes, de ambos os sexos, entre 15 e 19 anos, de duas turmas do primeiro ano do ensino médio integrado do IFRN Campus Parnamirim (Informática e Mecatrônica).</li><li><strong>Método:</strong> abordagem qualitativa, com roteiro de perguntas abertas e conversas orais registradas em áudio, em março e abril de 2013.</li><li><strong>Obrigação e prazer</strong> não formam uma oposição absoluta: um livro indicado por um professor podia surpreender e se tornar uma leitura querida.</li><li><strong>Obstáculos:</strong> a falta de tempo e o preço dos livros.</li><li><strong>Benefícios percebidos:</strong> desenvolvimento da linguagem, ampliação do repertório, pensamento crítico, contato com outros pontos de vista, construção de vínculos e amadurecimento.</li></ul>\n<h2>1. A pergunta que conduziu o trabalho</h2>\n<p>O ponto de partida foi uma inquietação: a escola costuma apresentar a leitura como parte indispensável da formação, mas o que acontece quando o livro deixa de ser uma tarefa e passa a ser uma escolha? Eu queria olhar para além da obrigação escolar e entender como o interesse pela leitura surgia, o que fazia alguém continuar lendo e de que maneira essa prática se relacionava com o lazer.</p>\n<p>Uma ideia de Paulo Freire ajudou a sustentar esse olhar: a leitura do mundo antecede a leitura das palavras. Essa perspectiva ampliou o sentido da pesquisa. Ler não seria apenas decifrar um texto, mas também interpretar experiências, reconhecer significados e construir uma relação mais consciente com aquilo que nos cerca.</p>\n<blockquote>\n        A pergunta do trabalho não era simplesmente se ler por prazer seria melhor do que ler por obrigação. Era compreender como essas experiências se relacionavam — e como uma poderia, em certas circunstâncias, abrir caminho para a outra.\n    </blockquote>\n<h2>2. Quando a pesquisa saiu do papel</h2>\n<p>Para aproximar a discussão da realidade, escolhi duas turmas do primeiro ano do ensino médio integrado do IFRN Campus Parnamirim: uma de Informática e outra de Mecatrônica. Ao todo, participaram <strong>23 adolescentes, de ambos os sexos, entre 15 e 19 anos</strong>.</p>\n<p>O contato com os estudantes aconteceu em março e abril de 2013. Preparei um roteiro de perguntas abertas e conduzi as conversas oralmente, com registro em áudio. A abordagem era qualitativa: mais do que contabilizar respostas, eu precisava escutar as experiências e compreender os sentidos que cada participante atribuía à leitura.</p>\n<div class=\"timeline-container\">\n<div class=\"timeline-item\">\n<span class=\"timeline-step\">2013 • Preparação</span>\n<div class=\"timeline-title\">Transformar uma inquietação em pesquisa</div>\n<div class=\"timeline-desc\">Definição do público, elaboração do roteiro e aproximação com as turmas de Informática e Mecatrônica.</div>\n</div>\n<div class=\"timeline-item\">\n<span class=\"timeline-step\">Março e abril de 2013 • Campo</span>\n<div class=\"timeline-title\">Ouvir antes de concluir</div>\n<div class=\"timeline-desc\">Entrevistas abertas, conversas durante os intervalos e registros em áudio para posterior transcrição e análise.</div>\n</div>\n<div class=\"timeline-item\">\n<span class=\"timeline-step\">2014 • Aplicação</span>\n<div class=\"timeline-title\">Levar a reflexão para uma experiência coletiva</div>\n<div class=\"timeline-desc\">Realização da Tarde Literária, aproximando leitura, convivência e espaço de lazer.</div>\n</div>\n</div>\n<h2>3. O que as conversas revelaram</h2>\n<p>As entrevistas mostraram que o hábito de ler pode começar por caminhos diferentes. Em alguns relatos, a família e os amigos tiveram papel importante; em outros, a curiosidade foi o primeiro impulso. A escola também apareceu como espaço de acesso aos livros, embora a leitura obrigatória nem sempre despertasse envolvimento.</p>\n<p>Uma das descobertas que mais merecem permanecer neste registro é que obrigação e prazer não formam uma oposição absoluta. Alguns estudantes reconheciam que um livro indicado por um professor poderia surpreender e até se tornar uma leitura querida. A questão, portanto, não era condenar a escola, mas compreender como a exigência escolar poderia conviver com a liberdade de escolha.</p>\n<div class=\"comparison-grid\">\n<div class=\"card-pleasure\">\n<div class=\"card-title\">A leitura escolhida</div>\n<p>Os relatos associaram a leitura por vontade própria à curiosidade, ao envolvimento com histórias, à imaginação e à possibilidade de ampliar experiências.</p>\n</div>\n<div class=\"card-obligation\">\n<div class=\"card-title\">A leitura exigida</div>\n<p>A obrigação podia limitar o envolvimento quando o foco ficava apenas na tarefa. Mas também podia apresentar um livro que, depois do primeiro contato, despertasse interesse.</p>\n</div>\n</div>\n<p>Também apareceram obstáculos concretos. A falta de tempo e o preço dos livros foram mencionados como barreiras. Entre os benefícios percebidos pelos participantes estavam o desenvolvimento da linguagem, a ampliação do repertório, o pensamento crítico, o contato com diferentes pontos de vista, a construção de vínculos e o amadurecimento.</p>\n<p>Ao reunir essas falas, compreendi que a leitura não se encerrava na relação entre uma pessoa e um livro. Ela podia atravessar a maneira de interpretar o mundo, conversar com outras pessoas e reconhecer experiências diferentes das próprias.</p>\n<h2>4. A Tarde Literária</h2>\n<p>A pesquisa também motivou uma experiência prática: a <strong>Tarde Literária</strong>, realizada em <strong>22 de fevereiro de 2014</strong>, no Parque das Dunas, em Natal. A proposta era socializar experiências de leitura e usar o lúdico como estímulo para novos leitores, associando espaços de lazer à atividade literária.</p>\n<h2>5. O que ficou daquele percurso</h2>\n<p>Ao revisitar esse trabalho, vejo um registro importante da minha formação: nele, procurei aproximar teoria e prática, escuta e ação, pesquisa e experiência de lazer. Primeiro, investiguei como os jovens se relacionavam com a leitura; depois, participei da construção de uma atividade que buscava transformar essa reflexão em convivência.</p>\n<p>O TCC também registra algo que considero central: a curiosidade despertada pelo contato com a experiência de outras pessoas pode ser o começo de um novo hábito. Alguns participantes que não costumavam ler relataram ter se sentido estimulados pela própria pesquisa. A escuta, nesse caso, não serviu apenas para reunir dados — também abriu espaço para novas possibilidades.</p>\n<p>Talvez seja esse o aspecto que mais vale preservar nesta memória: em 2014, meu trabalho de conclusão de curso não tratou apenas de livros. Tratou de como uma prática cultural pode aproximar pessoas, ampliar olhares e ocupar o tempo livre com sentido. Foi uma maneira de colocar em diálogo a formação que eu estava concluindo e uma experiência concreta de intervenção.</p>\n<p>Trabalho de Conclusão de Curso apresentado em 2014 ao Curso Superior de Tecnologia em Gestão Desportiva e de Lazer do IFRN — Campus Natal Cidade Alta. Orientação: Prof. Dr. Marcel Lúcio Matias Ribeiro.</p>\n</div></details>";
// Conteúdo histórico mantido no código, mas fora da apresentação pública.
void tccLegacy;

function safeHtml(html: string) {
  const document = new DOMParser().parseFromString(html || "", "text/html");
  const allowedTags = new Set([
    "P", "BR", "STRONG", "B", "EM", "I", "U", "UL", "OL", "LI",
    "H2", "H3", "BLOCKQUOTE", "A", "SPAN", "DIV", "DETAILS", "SUMMARY", "CITE",
  ]);

  document.body.querySelectorAll("*").forEach((element) => {
    if (!allowedTags.has(element.tagName)) {
      element.replaceWith(...element.childNodes);
      return;
    }

    [...element.attributes].forEach((attribute) => {
      const isSafeLinkAttribute =
        element.tagName === "A" && ["href", "target", "rel"].includes(attribute.name);

      if (attribute.name !== "class" && !isSafeLinkAttribute) {
        element.removeAttribute(attribute.name);
      }
    });

    if (element.tagName === "A") {
      const href = element.getAttribute("href") || "";
      if (/^\s*(javascript:|data:|vbscript:)/i.test(href)) {
        element.removeAttribute("href");
      }
      element.setAttribute("rel", "noopener noreferrer");
    }
  });

  return document.body.innerHTML;
}

const emotionalColors = {
  amber: "#a98259", rose: "#a96f80", indigo: "#687da5", slate: "#77828d",
  rust: "#b4775d", plum: "#88738f", teal: "#63938d", moss: "#82916f", gold: "#c49a68",
};

const emotionalThemes = [
  { key: "tenderness", color: "rose", terms: ["carinho", "amor", "amada", "amado", "abraç", "beijo", "sorriso", "cumplicidade", "acolh", "apaixon", "sintonia", "te amo", "emocion", "meu bem", "meu amor", "olhar para helena"] },
  { key: "lightness", color: "gold", terms: ["feliz", "felicidade", "alegria", "rir", "rimos", "prazer", "leveza", "bacana", "comemorar", "festa", "celebrar", "brincar", "divert", "fantastico", "maravilh", "gostoso", "orgulho", "empolga", "satisf", "sorrimos"] },
  { key: "anxiety", color: "indigo", terms: ["ansiedade", "ansios", "medo", "pavor", "preocup", "crise", "panico", "urgencia", "apreens", "insegur", "angust", "desespero", "desorient", "gatilho", "sobrecarg", "aflito", "nervos", "pressao", "sem respirar", "assustad", "aflição"] },
  { key: "fatigue", color: "slate", terms: ["cansaço", "cansad", "exaust", "esgot", "sono", "cochil", "dor de cabeça", "dor no corpo", "adoec", "doença", "falta de ar", "indispos", "desanimo", "apatico", "sem forças", "insustentavel", "sem energia", "sem animo"] },
  { key: "friction", color: "rust", terms: ["raiva", "briga", "discuss", "estress", "rancor", "cobrança", "grito", "desentend", "conflito", "mago", "frustra", "acus", "irrit", "descontent", "hipocrisia", "xingamento", "repreend", "mal estar", "ressent", "impaci"] },
  { key: "loss", color: "plum", terms: ["separ", "fim do casamento", "divorcio", "perda", "morte", "luto", "desped", "solidão", "sozinho", "distancia", "longe", "ausencia", "descartavel", "vazio", "saudades", "falta dos meus pais", "encerrar um capitulo"] },
  { key: "rebuilding", color: "moss", terms: ["recomeç", "consegui", "avanço", "vencemos", "esperança", "retomar", "aprender", "equilibrio", "superar", "força", "construir", "processo", "caminhar", "melhora", "progresso", "tentar", "continuar", "resposta", "retorno ao trabalho", "novo emprego", "assinar os documentos", "pedalar", "obstinado", "quilometros"] },
  { key: "reflection", color: "amber", terms: ["escrever", "texto", "leitura", "livro", "reflet", "pensar", "compreend", "ideia", "pesquisa", "historia", "palavras", "organizar a cabeça", "percebi", "aprendi", "entendi", "question", "significado", "reconhecimento de si", "própria história", "propria historia"] },
  { key: "belonging", color: "teal", terms: ["meus pais", "casa dos meus pais", "em familia", "juntos", "pertenc", "acolhimento", "presença dos meus pais", "presenca dos meus pais", "avós", "avos", "vínculo", "vinculo", "companhia", "ao lado de"] },
  { key: "uncertainty", color: "indigo", terms: ["incerteza", "duvida", "nao sei", "talvez", "sem saber", "confuso", "confusao", "indefini", "nao faco ideia", "nao tenho certeza"] },
  { key: "serenity", color: "teal", terms: ["tranquilo", "tranquilidade", "paz", "serenidade", "calma", "sossego", "refugio", "respirar aliviado", "descans", "em paz"] },
  { key: "creativity", color: "amber", terms: ["criativ", "gambiarra", "bricolage", "invent", "plantas", "comedouro", "construí", "construi", "curiosidade", "descobrir", "explorar", "experiencia"] },
  { key: "autonomy", color: "moss", terms: ["por mim", "fazer o que quero", "escolhi", "liberdade", "autonomia", "independente", "decidi", "minhas escolhas", "ser feliz comigo mesmo"] },
];

const companionColor: Record<string, keyof typeof emotionalColors> = {
  tenderness: "gold", lightness: "teal", anxiety: "slate", fatigue: "indigo",
  friction: "rose", loss: "slate", rebuilding: "teal", reflection: "plum",
  belonging: "moss", uncertainty: "plum", serenity: "moss", creativity: "teal", autonomy: "gold",
};

function normalizeMemoryText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
}

function scoreTheme(text: string, title: string, terms: string[]): number {
  return terms.reduce((score, term) => {
    const needle = normalizeMemoryText(term);
    let from = 0;
    let count = 0;
    while ((from = text.indexOf(needle, from)) !== -1 && count < 4) {
      const before = text.slice(Math.max(0, from - 52), from);
      const negated = /(?:\bnao|\bnunca|\bsem|\bjamais|\bnem|\bdeixei de)\s+(?:[\w,;:!?-]+\s+){0,5}$/i.test(before);
      if (!negated) count++;
      from += needle.length;
    }
    const titleCount = title.split(needle).length - 1;
    return score + Math.min(count, 3) + Math.min(titleCount, 2) * 2.2;
  }, 0);
}

function toneForEntry(entry: Entry): CSSProperties {
  const title = normalizeMemoryText(entry.title || "");
  const body = normalizeMemoryText((entry.body_html || "").replace(/<[^>]*>/g, " "));
  if (body.replace(/[^a-z]/g, "").length < 45 || /este registro ainda nao tem texto|hoje o dia\.\.\./.test(body)) {
    return { "--temp-1": emotionalColors.slate, "--temp-2": emotionalColors.slate } as CSSProperties;
  }
  const ranked = emotionalThemes.map(theme => ({ ...theme, score: scoreTheme(body, title, theme.terms) }))
    .filter(theme => theme.score >= 1.6)
    .sort((a, b) => b.score - a.score);
  if (!ranked.length) return { "--temp-1": emotionalColors.slate, "--temp-2": emotionalColors.slate } as CSSProperties;
  const first = ranked[0];
  const second = ranked.find(theme => theme.key !== first.key && theme.score >= first.score * 0.42);
  return {
    "--temp-1": emotionalColors[first.color as keyof typeof emotionalColors],
    "--temp-2": second ? emotionalColors[second.color as keyof typeof emotionalColors] : emotionalColors[companionColor[first.key]],
  } as CSSProperties;
}

function EntryCard({ entry, canEdit, onEdit, showMovement = false }: { entry: Entry; canEdit: boolean; onEdit: (entry: Entry) => void; showMovement?: boolean }) {
  const [open, setOpen] = useState(false);
  const contentId = `entry-content-${entry.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <article className={`cartao-sentimento ${open ? "is-open" : ""}`} style={toneForEntry(entry)}>
      <button className="card-toggle" type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={contentId}>
        {showMovement && <span className="movement-label">MOVIMENTO {String(entry.movement_index).padStart(2, "0")} · {movements[entry.movement_index - 1] || "Sem classificação"}</span>}
        <span className="data-entrada">{entry.source_platform === "Google Keep" && entry.keep_created_at ? `Criado no Google Keep · ${new Date(entry.keep_created_at).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" })}` : entry.entry_date || "Data não informada"}{entry.localPending ? " · NESTE APARELHO" : ""}</span>
        {entry.keep_updated_at && entry.keep_created_at && new Date(entry.keep_updated_at).toLocaleDateString("pt-BR") !== new Date(entry.keep_created_at).toLocaleDateString("pt-BR") && <span className="data-complementar">Atualizado no Keep em {new Date(entry.keep_updated_at).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" })}</span>}
        {entry.event_date && <span className="data-complementar">Acontecimento em {new Date(entry.event_date + "T12:00:00").toLocaleDateString("pt-BR")}</span>}
        {entry.duplicate_of && <span className="data-complementar">Versão do Keep relacionada a um registro anterior; as duas cópias foram preservadas.</span>}
        <span className="titulo-entrada">{entry.title || "Registro visual"}</span>
      </button>
      <div className="conteudo-expansivel" id={contentId}>
        <div dangerouslySetInnerHTML={{ __html: safeHtml(entry.source_body_html ?? entry.body_html ?? "") }} />
        {entry.source_body_html && entry.body_html && entry.source_body_html !== entry.body_html && <details className="versao-editorial-preservada">
          <summary>Versão anterior da migração — preservada</summary>
          {(entry.source_title !== entry.title || entry.source_entry_date !== entry.entry_date) && <p className="versao-editorial-meta">No arquivo original: {entry.source_title || entry.title} · {entry.source_entry_date || entry.entry_date}</p>}
          <div dangerouslySetInnerHTML={{ __html: safeHtml(entry.body_html) }} />
        </details>}
        {(entry.mediaItems ?? []).length > 0 && <div className="media-list">
          {(entry.mediaItems ?? []).filter(item => item.url).map(item => item.media_type === "image"
            ? <figure key={item.id}><a href={item.url} target="_blank" rel="noopener noreferrer"><img src={item.url} alt={item.title} loading="lazy" /></a><figcaption>{item.title}</figcaption></figure>
            : <a className="media-link" key={item.id} href={item.url} target="_blank" rel="noopener noreferrer">{item.media_type === "music" ? "♫" : item.media_type === "audio" ? "♪" : item.media_type === "document" || item.media_type === "file" ? "↧" : "▶"} {item.title}</a>)}
        </div>}
        {canEdit && <button className="entry-edit-button" type="button" onClick={() => onEdit(entry)}>{entry.source_body_html && entry.body_html && entry.source_body_html !== entry.body_html ? "Editar versão anterior da migração" : "Editar esta lembrança"}</button>}
      </div>
    </article>
  );
}

export default function App() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const syncLock = useRef(false);
  const [quietTheme, setQuietTheme] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authMode, setAuthMode] = useState<"closed" | "login" | "forgot" | "update">("closed");
  const [authBusy, setAuthBusy] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState(new Date().toLocaleDateString("pt-BR"));
  const [newMovement, setNewMovement] = useState("6");
  const [newBody, setNewBody] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [activeMovement, setActiveMovement] = useState<number | "all">("all");
  const [readingOrder, setReadingOrder] = useState<"oldest" | "newest">("oldest");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newMediaTitle, setNewMediaTitle] = useState("");
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [newMediaType, setNewMediaType] = useState<"video" | "music">("music");


  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      setSignedIn(!!session);
      if (event === "PASSWORD_RECOVERY") setAuthMode("update");
    });
    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      listener.subscription.unsubscribe();
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getOfflineMemories().then(items => {
      if (!active) return;
      const localEntries: Entry[] = items.map(memory => ({
        id: memory.id, entry_date: memory.entry_date, title: memory.title || undefined,
        body_html: memory.body_html || undefined, movement_index: memory.movement_index,
        source_order: memory.source_order, localPending: true,
        mediaItems: memory.attachments.map(file => ({
          id: file.id, entry_id: memory.id,
          media_type: file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : file.type === "application/pdf" ? "document" : "file",
          url: URL.createObjectURL(file.blob), title: file.name, localOnly: true
        }))
      }));
      setEntries(current => [...current.filter(entry => !localEntries.some(local => local.id === entry.id)), ...localEntries].sort((x,y)=>(x.source_order??0)-(y.source_order??0)));
      setPendingCount(items.length);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => { if (signedIn && isOnline && pendingCount > 0) void syncPendingMemories(); }, [signedIn, isOnline, pendingCount]);

  useEffect(() => {
    let active = true;
    supabase.from("archive_entries").select("id, entry_date, event_date, keep_created_at, keep_updated_at, source_platform, duplicate_of, source_body_html, source_title, source_entry_date, source_movement_index, title, body_html, movement_index, source_order")
      .then(async ({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) throw queryError;
        const { data: media, error: mediaError } = await supabase.from("archive_media").select("id, entry_id, media_type, url, title, sort_order").not("entry_id", "is", null).order("sort_order", { ascending: true });
        if (mediaError) throw mediaError;
        const items = (media || []) as MediaItem[];
        await saveArchiveSnapshot({ id: "latest", entries: data || [], media: items }).catch(() => {});
        setEntries(current => { const onlineEntries = (data || []).map(entry => ({ ...(entry as Entry), mediaItems: items.filter(item => item.entry_id === entry.id).map(item => item.url.startsWith("storage://") ? { ...item, storagePath: item.url.slice("storage://".length), url: "" } : item) })); const local = current.filter(entry => entry.localPending && !onlineEntries.some(item => item.id === entry.id)); return [...onlineEntries, ...local].sort((a,b)=>(a.source_order ?? 0)-(b.source_order ?? 0)); });
        setError("");
      })
      .catch(async (reason: unknown) => {
        if (!active) return;
        const snapshot = await getArchiveSnapshot().catch(() => null);
        if (snapshot) {
          const { data: localSession } = await supabase.auth.getSession();
          const allowPrivateMedia = !!localSession.session;
          const cachedEntries = await Promise.all(snapshot.entries.map(async entry => {
            const mediaItems = await Promise.all(snapshot.media.filter(item => item.entry_id === entry.id).map(async item => {
              if (!item.url.startsWith("storage://")) return item as MediaItem;
              if (!allowPrivateMedia) return { ...(item as MediaItem), url: "" };
              const file = await getCachedFile(item.id);
              return { ...(item as MediaItem), url: file ? URL.createObjectURL(file.blob) : "", localOnly: !!file };
            }));
            return { ...(entry as Entry), mediaItems };
          }));
          setEntries(current => [...cachedEntries, ...current.filter(entry => entry.localPending)].sort((a,b)=>(a.source_order??0)-(b.source_order??0)));
          setError("Modo offline: mostrando a última cópia sincronizada neste aparelho.");
        } else setError(reason instanceof Error ? reason.message : "Arquivo ainda não disponível offline. Abra o site conectado para preparar a cópia.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!signedIn) {
      setEntries(current => current.map(entry => ({ ...entry, mediaItems: entry.mediaItems?.map(item => item.storagePath ? { ...item, url: "" } : item) })));
      return;
    }
    let active = true;
    (async () => {
      const { data } = await supabase.from("archive_media").select("id, entry_id, media_type, url, title, sort_order").not("entry_id", "is", null).order("sort_order", { ascending: true });
      if (!active) return;
      const snapshot = await getArchiveSnapshot();
      if (snapshot) await saveArchiveSnapshot({ ...snapshot, media: data || [] }).catch(() => {});
      const hydrate = async (items: MediaItem[] | null) => Promise.all((items || []).map(async item => {
        if (item.localOnly || !item.storagePath && !item.url.startsWith("storage://")) return item;
        const path = item.storagePath || item.url.slice("storage://".length);
        const { data: signed } = await supabase.storage.from("archive-media").createSignedUrl(path, 300);
        if (signed?.signedUrl) {
          try { const response = await fetch(signed.signedUrl); if (response.ok) await saveCachedFile(item.id, await response.blob(), item.title || "arquivo", "application/octet-stream"); } catch {}
        }
        return { ...item, storagePath: path, url: signed?.signedUrl || "" };
      }));
      const hydrated = await hydrate(data as MediaItem[] | null);
      if (active) {
        setEntries(current => current.map(entry => entry.localPending ? entry : ({ ...entry, mediaItems: hydrated.filter(item => item.entry_id === entry.id) })));
      }
    })().catch(() => {});
    return () => { active = false; };
  }, [signedIn]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true); setAuthMessage("Entrando…");
    const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setAuthBusy(false);
    setAuthMessage(loginError ? `Não foi possível entrar: ${loginError.message}` : "Acesso autorizado.");
    if (!loginError) { setAuthMode("closed"); setPassword(""); }
  }

  async function handlePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) { setAuthMessage("Informe seu e-mail para receber o link."); return; }
    setAuthBusy(true); setAuthMessage("Enviando link de recuperação…");
    const recoveryUrl = Capacitor.isNativePlatform() ? "https://robsonc4rv4lho.github.io/historias-recomecos/" : `${window.location.origin}${import.meta.env.BASE_URL}`;
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: recoveryUrl });
    setAuthBusy(false);
    setAuthMessage(resetError ? `Não foi possível enviar o link: ${resetError.message}` : "Se esse e-mail estiver cadastrado, você receberá um link para redefinir a senha.");
  }

  async function handlePasswordUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) { setAuthMessage("A nova senha precisa ter pelo menos 8 caracteres."); return; }
    setAuthBusy(true); setAuthMessage("Atualizando senha…");
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setAuthBusy(false);
    setAuthMessage(updateError ? "Não foi possível atualizar a senha. Solicite um novo link." : "Senha atualizada. Você já pode continuar.");
    if (!updateError) { setPassword(""); setAuthMode("closed"); }
  }

  async function handleSaveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newDate.trim()) { setSaveMessage("A data da lembrança é importante. Informe quando aconteceu."); return; }
    if (newMediaTitle.trim() && !newMediaUrl.trim()) { setSaveMessage("Informe o link da mídia ou deixe o título vazio."); return; }
    if (newFiles.some(file => file.size > 50000000)) { setSaveMessage("Cada arquivo pode ter no máximo 50 MB."); return; }
    const bodyHtml = newBody.trim() ? newBody.trim().split(/\r?\n\s*\r?\n/).map(paragraph =>
      "<p>" + paragraph.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>") + "</p>"
    ).join("") : null;
    const id = editingId || crypto.randomUUID();
    const previous = entries.find(entry => entry.id === id);
    const pending = await getOfflineMemories();
    const prior = pending.find(item => item.id === id);
    const attachments = [...(prior?.attachments || []), ...newFiles.map(file => ({
      id: crypto.randomUUID(), name: file.name, type: file.type || "application/octet-stream", size: file.size, blob: file
    }))];
    const links = [...(prior?.links || [])];
    if (newMediaTitle.trim() && newMediaUrl.trim()) {
      try {
        const parsed = new URL(newMediaUrl.trim());
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Use um link http ou https.");
        links.push({ id: crypto.randomUUID(), title: newMediaTitle.trim(), url: parsed.href, media_type: newMediaType as "video" | "music" });
      } catch (reason) { setSaveMessage(reason instanceof Error ? reason.message : "Link inválido."); return; }
    }
    const memory: OfflineMemory = {
      id, entry_date: newDate.trim(), title: newTitle.trim() || null, body_html: bodyHtml,
      movement_index: Number(newMovement), source_order: previous?.source_order ?? Math.max(0, ...entries.map(entry => entry.source_order ?? 0)) + 1,
      attachments, links
    };
    try {
      await saveOfflineMemory(memory);
      const localMedia: MediaItem[] = attachments.map(file => ({
        id: file.id, entry_id: id,
        media_type: file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : file.type === "application/pdf" ? "document" : "file",
        url: URL.createObjectURL(file.blob), title: file.name, localOnly: true
      }));
      const linkMedia: MediaItem[] = links.map(link => ({ ...link, entry_id: id, url: link.url, title: link.title }));
      const saved: Entry = { id, entry_date: memory.entry_date, title: memory.title || undefined, body_html: memory.body_html || undefined, movement_index: memory.movement_index, source_order: memory.source_order, mediaItems: [...(previous?.mediaItems || []).filter(item => !item.localOnly), ...localMedia, ...linkMedia], localPending: true };
      setEntries(current => current.some(entry => entry.id === id) ? current.map(entry => entry.id === id ? saved : entry) : [...current, saved].sort((x,y) => (x.source_order ?? 0)-(y.source_order ?? 0)));
      setPendingCount((await getOfflineMemories()).length);
      setNewTitle(""); setNewBody(""); setNewMediaTitle(""); setNewMediaUrl(""); setNewFiles([]); setEditingId(null); setShowEditor(false);
      const fileInput = document.getElementById("new-entry-files") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      setSaveMessage(navigator.onLine && signedIn ? "Memória guardada. Sincronizando com o arquivo…" : "Guardada neste aparelho. Será sincronizada quando você entrar online.");
      if (navigator.onLine && signedIn) void syncPendingMemories();
    } catch (reason) {
      setSaveMessage("Não foi possível guardar neste aparelho: " + (reason instanceof Error ? reason.message : "armazenamento indisponível"));
    }
  }

  async function syncPendingMemories() {
    if (!navigator.onLine || !signedIn || syncLock.current) return;
    syncLock.current = true; setSyncing(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) return;
      const userId = session.session.user.id;
      const pending = await getOfflineMemories();
      for (const memory of pending) {
        const { error: entryError } = await supabase.from("archive_entries").upsert({
          id: memory.id, entry_date: memory.entry_date, title: memory.title, body_html: memory.body_html,
          movement_index: memory.movement_index, source_order: memory.source_order
        }, { onConflict: "id" });
        if (entryError) { setSaveMessage("Sincronização pausada: " + entryError.message); break; }
        let failed = false;
        for (let index = 0; index < memory.attachments.length; index++) {
          const file = memory.attachments[index];
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
          const path = userId + "/" + memory.id + "/" + file.id + "-" + safeName;
          const { error: uploadError } = await supabase.storage.from("archive-media").upload(path, file.blob, { upsert: true, contentType: file.type || "application/octet-stream" });
          if (uploadError) { failed = true; setSaveMessage("A lembrança está guardada, mas um arquivo aguarda sincronização: " + uploadError.message); break; }
          const mediaType = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : file.type === "application/pdf" ? "document" : "file";
          const { error: mediaError } = await supabase.from("archive_media").upsert({
            id: file.id, entry_id: memory.id, media_type: mediaType, url: "storage://" + path,
            title: file.name, file_name: file.name, mime_type: file.type, file_size: file.size, sort_order: index
          }, { onConflict: "id" });
          if (mediaError) { failed = true; setSaveMessage("O registro foi enviado, mas um anexo aguarda sincronização: " + mediaError.message); break; }
        }
        if (failed) break;
        for (let index = 0; index < (memory.links || []).length; index++) {
          const link = memory.links![index];
          const { error: linkError } = await supabase.from("archive_media").upsert({
            id: link.id, entry_id: memory.id, media_type: link.media_type, url: link.url, title: link.title, sort_order: memory.attachments.length + index
          }, { onConflict: "id" });
          if (linkError) { failed = true; setSaveMessage("Um link aguarda sincronização: " + linkError.message); break; }
        }
        if (failed) break;
        for (const file of memory.attachments) await saveCachedFile(file.id, file.blob, file.name, file.type);
        const snapshot = await getArchiveSnapshot();
        const cachedMedia = [
          ...memory.attachments.map((file, index) => ({ id: file.id, entry_id: memory.id, media_type: file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : file.type === "application/pdf" ? "document" : "file", url: "storage://" + userId + "/" + memory.id + "/" + file.id + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "-"), title: file.name, sort_order: index })),
          ...(memory.links || []).map((link, index) => ({ ...link, entry_id: memory.id, sort_order: memory.attachments.length + index }))
        ];
        const cachedEntry = { id: memory.id, entry_date: memory.entry_date, title: memory.title, body_html: memory.body_html, movement_index: memory.movement_index, source_order: memory.source_order };
        await saveArchiveSnapshot({ id: "latest", entries: [...(snapshot?.entries || []).filter(entry => entry.id !== memory.id), cachedEntry], media: [...(snapshot?.media || []).filter(item => !cachedMedia.some(next => next.id === item.id)), ...cachedMedia] });
        await removeOfflineMemory(memory.id);
        setEntries(current => current.map(entry => entry.id === memory.id ? { ...entry, localPending: false } : entry));
      }
      const remaining = await getOfflineMemories();
      setPendingCount(remaining.length);
      if (pending.length && remaining.length === 0) setSaveMessage("Tudo sincronizado. Seu arquivo online está atualizado.");
    } catch (reason) {
      setSaveMessage("Sem sincronização por enquanto. Seus registros continuam guardados neste aparelho.");
    } finally {
      syncLock.current = false; setSyncing(false);
    }
  }

  function startEditing(entry: Entry) {
    setEditingId(entry.id);
    setNewTitle(entry.title || "");
    setNewDate(entry.entry_date || "");
    setNewMovement(String(entry.movement_index));
    setNewBody(new DOMParser().parseFromString(entry.body_html || "", "text/html").body.innerText);
    setNewMediaTitle(""); setNewMediaUrl(""); setNewFiles([]); setSaveMessage(""); setShowEditor(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setAuthMessage("Você saiu da área de edição.");
  }

  const filteredEntries = useMemo(() => {
    const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const term = normalize(search.trim());
    return entries
      .filter(entry => (activeMovement === "all" || entry.movement_index === activeMovement) && (!term || normalize([entry.entry_date, entry.title, entry.body_html, entry.source_body_html, entry.source_title, entry.source_entry_date].join(" ")).includes(term)))
      .sort((a, b) => {
        const dateA = entryTimestamp(a);
        const dateB = entryTimestamp(b);
        if (dateA !== null && dateB !== null && dateA !== dateB) return readingOrder === "oldest" ? dateA - dateB : dateB - dateA;
        if (dateA !== null && dateB === null) return -1;
        if (dateA === null && dateB !== null) return 1;
        const createdA = a.keep_created_at ? Date.parse(a.keep_created_at) : null;
        const createdB = b.keep_created_at ? Date.parse(b.keep_created_at) : null;
        if (createdA !== null && createdB !== null && createdA !== createdB) return readingOrder === "oldest" ? createdA - createdB : createdB - createdA;
        return (a.source_order ?? 0) - (b.source_order ?? 0);
      });
  }, [entries, search, activeMovement, readingOrder]);


  useEffect(() => { document.documentElement.dataset.theme = quietTheme ? "quiet" : "emotional"; }, [quietTheme]);

  return (
    <>
      {/* Linha cronológica com datas de criação, atualização e acontecimento preservadas. */}
      <header className="archive-hero">
        <div className="archive-meta"><span>ARQUIVO PESSOAL · 2014—2026</span><span className="archive-live"><i /> EM MOVIMENTO</span></div>
        <p className="subtitulo-arquivo">Um lugar para voltar, lembrar e continuar.</p>
        <h1><span>Histórias,</span><span>Passos</span><em>e Recomeços.</em></h1>
        <blockquote className="archive-manifesto">O diário não é um registo de dor, é um testamento de que continuaste a caminhar, a aprender e a encontrar a luz e a leveza pelo caminho.</blockquote>
        <p className="archive-intro">Um arquivo de quem fui, do que vivi e de tudo o que ainda estou aprendendo a ser. Algumas lembranças chegam inteiras; outras, aos poucos. Todas têm lugar.</p>
        <div className="archive-header-foot"><span>MEMÓRIA EM CONSTRUÇÃO</span><span>01 — ∞</span></div>
      </header>
      <section className="archive-atmosphere" aria-label="Imagens do arquivo">
        <figure><img src="https://floot.com/_cdn/static/a51af66c-bcd7-490e-92e5-8113964fdd9d.png" alt="Luz atravessando uma janela" /><figcaption>o que a luz alcança</figcaption></figure>
        <figure><img src="https://floot.com/_cdn/static/8d5ab101-33b7-40ed-a66d-7e8a2bfe62c9.png" alt="Caminho ao entardecer" /><figcaption>o caminho que continua</figcaption></figure>
        <figure><img src="https://floot.com/_cdn/static/025c37a3-208a-4f5e-8e7c-d5bb61c80a21.png" alt="Caderno sob uma luz quente" /><figcaption>o que merece permanecer</figcaption></figure>
      </section>

      {authMode !== "closed" && <div className="auth-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && authMode !== "update") setAuthMode("closed"); }}>
        <section className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-heading">
          <button className="auth-close" type="button" aria-label="Fechar acesso" onClick={() => setAuthMode("closed")}>×</button>
          <p className="auth-eyebrow">HISTÓRIAS, PASSOS E RECOMEÇOS</p>
          <h2 id="auth-heading">{authMode === "forgot" ? "Vamos recuperar o acesso." : authMode === "update" ? "Uma nova senha." : <>Um lugar para<br/><em>voltar, lembrar e continuar.</em></>}</h2>
          <p className="auth-intro">{authMode === "forgot" ? "Informe o e-mail da sua conta. Enviaremos um link para criar uma nova senha." : authMode === "update" ? "Escolha uma nova senha para continuar de onde parou." : "Este arquivo guarda histórias pessoais. Entre na sua conta para continuar de onde parou."}</p>
          {authMode === "update" ? <form onSubmit={handlePasswordUpdate}>
            <label htmlFor="auth-new-password">Nova senha</label><input id="auth-new-password" type="password" autoComplete="new-password" placeholder="Pelo menos 8 caracteres" value={password} onChange={event => setPassword(event.target.value)} minLength={8} required />
            <button className="auth-submit" type="submit" disabled={authBusy}>{authBusy ? "Salvando…" : "Salvar nova senha"}</button>
          </form> : <form onSubmit={authMode === "forgot" ? handlePasswordReset : handleLogin}>
            <label htmlFor="auth-email">E-mail</label><input id="auth-email" type="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={event => setEmail(event.target.value)} required />
            {authMode === "login" && <><label htmlFor="auth-password">Senha</label><input id="auth-password" type="password" autoComplete="current-password" placeholder="Sua senha" value={password} onChange={event => setPassword(event.target.value)} required />
              <button type="button" className="auth-forgot" onClick={() => { setAuthMessage(""); setAuthMode("forgot"); }}>Esqueceu a senha?</button></>}
            <button className="auth-submit" type="submit" disabled={authBusy}>{authBusy ? "Aguarde…" : authMode === "forgot" ? "Enviar link de recuperação" : "Entrar na minha conta"}</button>
          </form>}
          {authMessage && <p className="auth-message" role="status">{authMessage}</p>}
          {authMode !== "login" && authMode !== "update" && <button type="button" className="auth-back" onClick={() => { setAuthMessage(""); setAuthMode("login"); }}>Voltar para entrar</button>}
        </section>
      </div>}




      {(signedIn || !isOnline) && (
        <section className="editor-area">
          <button className="editor-toggle" type="button" onClick={() => setShowEditor(value => !value)}>
            {showEditor ? "Fechar editor" : "+ Acrescentar memória ou registro"}
          </button>
          {showEditor && (
            <form className="entry-editor" onSubmit={handleSaveEntry}>
              <h2>{editingId ? "Editar lembrança" : "Novo registro"}</h2>
              <label htmlFor="new-entry-title">Título (opcional)</label>
              <input id="new-entry-title" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Uma palavra ou frase curta, se quiser" />
              <div className="editor-fields">
                <div><label htmlFor="new-entry-date">Data</label><input id="new-entry-date" value={newDate} onChange={e => setNewDate(e.target.value)} required /></div>
                <div><label htmlFor="new-entry-movement">Movimento</label>
                  <select id="new-entry-movement" value={newMovement} onChange={e => setNewMovement(e.target.value)}>
                    {movements.map((movement, i) => <option key={movement} value={i + 1}>{String(i + 1).padStart(2, "0")} — {movement}</option>)}
                  </select>
                </div>
              </div>
              <label htmlFor="new-entry-body">Texto (opcional)</label>
              <textarea id="new-entry-body" rows={8} value={newBody} onChange={e => setNewBody(e.target.value)} placeholder="A memória não precisa de texto. Pode ser apenas uma foto, um áudio, um vídeo ou um arquivo." />
              <div className="media-editor"><strong>Registros e arquivos (opcional)</strong><label htmlFor="new-entry-files">Importar fotos, vídeos, áudios, PDFs e documentos</label><input id="new-entry-files" type="file" multiple onChange={e => setNewFiles(Array.from(e.target.files || []))} /><small>Até 50 MB por arquivo. A data é obrigatória; título e texto são opcionais. Os arquivos ficam neste aparelho até a sincronização após o login.</small><label htmlFor="media-kind">Ou associar um link</label><select id="media-kind" value={newMediaType} onChange={e => setNewMediaType(e.target.value as "video" | "music")}><option value="video">Vídeo</option><option value="music">Música</option></select><label htmlFor="media-title">Nome do link</label><input id="media-title" value={newMediaTitle} onChange={e => setNewMediaTitle(e.target.value)} placeholder="Opcional" /><label htmlFor="media-url">Endereço do link</label><input id="media-url" type="url" value={newMediaUrl} onChange={e => setNewMediaUrl(e.target.value)} placeholder="https://…" /></div>
              <button type="submit">{editingId ? "Salvar alterações" : "Salvar no arquivo"}</button>
              {editingId && <button type="button" className="editor-cancel" onClick={() => { setEditingId(null); setNewTitle(""); setNewBody(""); setShowEditor(false); }}>Cancelar edição</button>}
              {saveMessage && <small role="status">{saveMessage}</small>}
            </form>
          )}
        </section>
      )}

      <section className="archive-controls" aria-label="Encontrar lembranças">
        <div className="archive-tools">
          <div className="archive-search">
            <label htmlFor="archive-search">Buscar no arquivo</label>
            <div className="archive-search-field">
              <input
                id="archive-search"
                type="search"
                placeholder="Busque por título, data ou palavra..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                autoComplete="off"
              />
              {search && <button type="button" className="clear-search" onClick={() => setSearch("")} aria-label="Limpar busca">Limpar</button>}
            </div>
          </div>
          <div className="archive-reading-order">
            <label htmlFor="archive-reading-order">Como deseja ler?</label>
            <select id="archive-reading-order" value={readingOrder} onChange={event => setReadingOrder(event.target.value as "oldest" | "newest")}>
              <option value="oldest">Do mais antigo para o mais recente</option>
              <option value="newest">Do mais recente para o mais antigo</option>
            </select>
          </div>
        </div>
        <nav className="movement-nav" aria-label="Filtrar por movimento">
          <button type="button" aria-pressed={activeMovement === "all"} className={activeMovement === "all" ? "active" : ""} onClick={() => setActiveMovement("all")}>Todos os movimentos</button>
          {movements.map((movement, index) => <button type="button" key={movement} aria-pressed={activeMovement === index + 1} className={activeMovement === index + 1 ? "active" : ""} onClick={() => setActiveMovement(index + 1)}>{String(index + 1).padStart(2, "0")} · {movement}</button>)}
        </nav>
      </section>

      <div className={error ? "archive-status archive-error" : "archive-status"} role="status" aria-live="polite">
        {error || (entries.length ? `${filteredEntries.length} de ${entries.length} registros no arquivo.` : "Abrindo o arquivo histórico…")}
      </div>

      <div className="archive-section-heading">
        <span>CADERNO ABERTO</span>
        <h2>O fio da memória</h2>
        <p>{entries.length ? `${entries.length} REGISTROS` : "CARREGANDO REGISTROS"}</p>
      </div>
      <section className="archive-tcc" aria-label="Trabalho de conclusão de curso">
        <div className="tcc-slot" dangerouslySetInnerHTML={{ __html: tcc }} />
      </section>


      {entries.length > 0 && filteredEntries.length === 0 ? (
        <section className="archive-empty" aria-live="polite">
          <span>AINDA NÃO ENCONTRAMOS ESSA LEMBRANÇA</span>
          <h2>Nenhum resultado por aqui.</h2>
          <p>Tente outra palavra ou volte a mostrar todos os movimentos.</p>
          <button type="button" onClick={() => { setSearch(""); setActiveMovement("all"); }}>Limpar filtros</button>
        </section>
      ) : null}

      {/* A linha principal é cronológica; movimentos filtram a narrativa, e notas incompletas ficam identificadas. */}
      <div className="container-diario">
        {activeMovement === "all" ? (
          <>
            {filteredEntries.map((entry, index) => (
              <div className="memory-group" key={entry.id}>
                {(index === 0 || filteredEntries[index - 1].movement_index !== entry.movement_index) && (
                  <header className="movimento-cabecalho">
                    <span className="movimento-numero">MOVIMENTO {String(entry.movement_index).padStart(2, "0")}</span>
                    <h2 className="movimento-titulo">{movements[entry.movement_index - 1] || "Sem classificação"}</h2>
                  </header>
                )}
                <EntryCard entry={entry} canEdit={signedIn} onEdit={startEditing} />
              </div>
            ))}
          </>
        ) : (
          <section className="movimento">
            <header className="movimento-cabecalho">
              <span className="movimento-numero">MOVIMENTO {String(activeMovement).padStart(2, "0")}</span>
              <h2 className="movimento-titulo">{movements[activeMovement - 1]}</h2>
            </header>
            <div className="movimento-cards">
              {filteredEntries.map((entry) => (
                <EntryCard key={entry.id} entry={entry} canEdit={signedIn} onEdit={startEditing} />
              ))}
            </div>
          </section>
        )}
      </div>

      <details className="archive-owner-panel"><summary>Área do proprietário</summary><div className="owner-access">
        <div className="sync-status"><span className={isOnline ? "sync-dot online" : "sync-dot offline"} />{isOnline ? "Online" : "Offline"} · {pendingCount ? pendingCount + " registro(s) aguardando sincronização" : syncing ? "Sincronizando…" : "Tudo atualizado"}{signedIn && pendingCount > 0 && isOnline && <button type="button" onClick={() => void syncPendingMemories()} disabled={syncing}>{syncing ? "Sincronizando…" : "Sincronizar agora"}</button>}</div>
        {signedIn ? <div><span>Sessão do proprietário ativa</span><button type="button" onClick={handleLogout}>Sair</button></div> : <button type="button" className="owner-login-trigger" onClick={() => { setAuthMessage(""); setAuthMode("login"); }}>Entrar na minha conta</button>}
        {authMessage && authMode === "closed" && <small role="status">{authMessage}</small>}
      </div></details>

    </>
  );
}
