// Todo o conteúdo do estudo mora aqui. Para criar outro estudo, troque só este arquivo.
// Texto bíblico: Nova Bíblia Viva (Biblica), CC BY-SA 4.0. Nos diálogos, as falas foram
// separadas por voz e expressões como "disse ele" ficaram de fora.
//
// vozes: cada voz vai para uma pessoa diferente, continuando de onde a etapa anterior parou.
//        "Todos" não precisa estar na lista: o grupo lê junto e o narrador toca no botão.
// pausa: interrompe a leitura depois de `apos` falas com um jogo em grupo:
//        clima (como cada um chegou), pao (segurar juntos) ou corrida (voltar para Jerusalém).
// abertura: narração que apresenta a história antes da primeira fala. Cada linha é
//        [segundo em que entra, legenda, plano da câmera]. O plano vale até o próximo.
//        Se trocar o áudio, acerte os segundos. Sem este bloco, o jogo começa direto na leitura.
// luzDe / luzAte: em quais falas a luz (Jesus) está visível no mapa.

export const ESTUDO = {
  titulo: 'O caminho de Emaús',
  texto: 'Lucas 24:13-36',
  abertura: {
    audio: 'musica/abertura.mp3',
    dura: 66.3,
    falas: [
      [0, 'Esta é Jerusalém, há quase dois mil anos.', 'cidade'],
      [3.5, 'É festa de Páscoa, e a cidade está cheia de gente.'],
      [7.4, 'Na sexta-feira, Jesus foi crucificado do lado de fora destes muros.'],
      [13, 'Agora é domingo.', 'estrada'],
      [14.4, 'Dois dos seus seguidores deixam a cidade e pegam a estrada para Emaús, um povoado a onze quilômetros dali.'],
      [21.9, 'Um se chama Cléopas. O nome do outro, a Bíblia não conta.'],
      [26.7, 'Eles caminham tristes, tentando entender o que aconteceu.', 'companhia'],
      [30.3, 'Até que um desconhecido começa a andar ao lado deles,'],
      [33.6, 'e vai abrindo, uma por uma, as promessas das Escrituras.', 'escrituras'],
      [38.6, 'No fim do dia haverá uma casa, uma mesa e um pão.', 'mesa'],
      [42.5, 'E o que acontece ali vai fazer os dois voltarem correndo, no meio da noite.', 'noite'],
      [48.5, 'Lucas contou essa história no capítulo 24 do seu Evangelho.', 'mapa'],
      [53.1, 'Hoje, quem entra nela são vocês.', 'grupo'],
      [55.5, 'Quando o celular chamar, leia em voz alta.'],
      [58.7, 'No resto do tempo, olhe para a tela e caminhe com o grupo.'],
      [63.2, 'Estão prontos?'],
      [64.4, 'A estrada começa aqui.'],
    ],
  },
  etapas: [
    {
      nome: 'A estrada',
      ref: 'Lucas 24:13-24',
      vozes: ['Narrador', 'Cléopas', 'Jesus', 'Companheiro'],
      luzDe: 1,
      falas: [
        ['Narrador', 'Naquele mesmo dia, dois dos seguidores de Jesus estavam caminhando para o povoado de Emaús, a onze quilômetros de Jerusalém.'],
        ['Narrador', 'Enquanto eles caminhavam, iam falando a respeito de tudo que tinha acontecido, quando de repente o próprio Jesus veio, uniu-se a eles e começou a andar ao lado deles! Porém os olhos deles estavam fechados, de sorte que não o reconheceram.'],
        ['Jesus', 'Vocês parecem estar conversando muito sério sobre alguma coisa. Com que estão tão preocupados?'],
        ['Narrador', 'Eles pararam, muito tristes.'],
        ['Cléopas', 'Você deve ser a única pessoa em Jerusalém que não sabe das coisas terríveis que aconteceram nestes dias.'],
        ['Jesus', 'Que coisas?'],
        ['Cléopas', 'As coisas que aconteceram com Jesus, o Nazareno. Ele era um profeta, poderoso em palavras e em obras diante de Deus e de todo o povo. Mas os sacerdotes principais e os nossos líderes religiosos o prenderam e o entregaram ao governo romano para ser condenado à morte e o crucificaram.'],
        ['Companheiro', 'E nós pensávamos que era ele que ia libertar o povo de Israel. E agora, já faz três dias que tudo isso aconteceu.'],
        ['Companheiro', 'Algumas mulheres do nosso grupo estiveram no seu sepulcro hoje de manhã cedinho. Voltaram com a história surpreendente de que o corpo dele havia desaparecido, e que lá encontraram anjos, que disseram que Jesus está vivo!'],
        ['Cléopas', 'Alguns homens do nosso grupo correram para ver, e, de fato, o corpo de Jesus havia desaparecido, tal como as mulheres tinham dito!'],
      ],
      pausa: {
        apos: 4, tipo: 'clima',
        pergunta: 'Eles pararam, muito tristes. E você, como chegou hoje?',
        // Cada resposta muda o tempo no mapa: sol, névoa, vento e chuva, nesta ordem.
        opcoes: ['Em paz', 'No limite do cansaço', 'Com a cabeça cheia', 'Com o coração pesado'],
      },
      responder: {
        pergunta: 'Os dois esperavam outra coisa de Jesus. E você?',
        inicio: 'Eu esperava que',
      },
      conversa: 'Quem quiser, conte a história por trás da sua frase.',
      minutos: 4,
    },
    {
      nome: 'As Escrituras',
      ref: 'Lucas 24:25-27',
      vozes: ['Jesus', 'Narrador'],
      falas: [
        ['Jesus', 'Como vocês custam a entender e como demoram para crer em tudo o que os profetas disseram nas Escrituras! Não foi profetizado que o Cristo teria de sofrer todas estas coisas antes de voltar à sua glória?'],
        ['Narrador', 'Então Jesus citou para eles um texto após outro, começando por Moisés e todos os profetas, e, através das Escrituras, explicou o que os textos diziam a respeito dele mesmo.'],
      ],
      // [referência, texto, o que ele já mostrava de Jesus, duas opções erradas para o palpite]
      palpite: 'O que este texto já mostrava de Jesus?',
      ramos: [
        ['Gênesis 3:15', 'O descendente da mulher esmagará a sua cabeça, e você ferirá o calcanhar dele.', 'a vitória sobre o mal', ['o batismo no Jordão', 'a tempestade acalmada']],
        ['Êxodo 12:13', 'O sangue vai servir de sinal nas casas em que vocês estiverem. Quando eu vir o sangue, passarei por cima, sem ferir ninguém.', 'o sangue que salva', ['a multiplicação dos pães', 'a entrada em Jerusalém']],
        ['Miqueias 5:2', 'Ó Belém Efrata, você é apenas uma pequena vila da Judeia, mas será o lugar onde vai nascer o rei de Israel.', 'onde ele nasceria', ['a fuga para o Egito', 'o primeiro milagre']],
        ['Salmos 22:16-18', 'Furaram minhas mãos e meus pés. Ainda posso contar todos os meus ossos; meus inimigos olham para mim com desprezo. Repartiram entre si as minhas roupas e lançaram sorte para ver quem ficava com a minha capa.', 'como seria a cruz', ['a tentação no deserto', 'a pesca maravilhosa']],
        ['Isaías 53:5', 'Ele foi ferido por causa de nossos pecados; seu corpo foi esmagado por causa das nossas maldades. O castigo que nos trouxe paz estava sobre ele, e pelos seus ferimentos nós fomos sarados!', 'o preço do nosso perdão', ['o sermão do monte', 'a água virando vinho']],
        ['Salmos 16:10', 'O Senhor não deixará o meu corpo abandonado no sepulcro; nem permitirá que o seu amado sofra decomposição.', 'a ressurreição', ['o batismo no Jordão', 'a fuga para o Egito']],
      ],
      conversa: 'Qual dos seis textos mais mexeu com você? Por quê?',
      minutos: 3,
    },
    {
      nome: 'A mesa',
      ref: 'Lucas 24:28-32',
      vozes: ['Narrador', 'Discípulos'],
      luzAte: 2,
      pausa: { apos: 2, tipo: 'pao', pergunta: 'Segurem o pão, todos ao mesmo tempo, até ele se partir.' },
      falas: [
        ['Narrador', 'A essa altura estavam chegando perto de Emaús e do fim da sua viagem. Jesus fez como quem continuaria sua viagem. Porém eles insistiram muito com ele.'],
        ['Discípulos', 'Fique conosco, pois está ficando tarde. O dia está quase terminando.'],
        ['Narrador', 'Então ele ficou com eles. Quando iam comer, ele tomou um pão, deu graças, partiu-o e o deu a eles, quando, de repente, os seus olhos foram abertos e eles o reconheceram! Mas naquele momento ele desapareceu da vista deles!'],
        ['Discípulos', 'Não estava queimando o nosso coração quando ele nos falava e nos explicava as Escrituras durante a caminhada pela estrada?'],
      ],
      conversa: 'Quando você percebeu só depois que Jesus estava por perto?',
      minutos: 5,
      semTela: true,
    },
    {
      nome: 'A volta',
      ref: 'Lucas 24:33-36',
      vozes: ['Narrador', 'Jesus'],
      luzDe: 3,
      pausa: { apos: 1, tipo: 'corrida', pergunta: 'Onze quilômetros, de noite, correndo!', regra: 'Ninguém chega sozinho: quem chegar primeiro continua correndo e puxa quem ficou para trás.' },
      falas: [
        ['Narrador', 'Na mesma hora eles se levantaram e voltaram para Jerusalém, onde os onze discípulos e outros seguidores de Jesus os saudaram.'],
        ['Todos', 'É verdade! O Senhor ressuscitou realmente! Ele apareceu a Simão!'],
        ['Narrador', 'Então os dois homens de Emaús contaram como Jesus tinha aparecido quando estavam caminhando pela estrada, e como eles o haviam reconhecido na hora em que partiu o pão.'],
        ['Narrador', 'E enquanto estavam contando isso, o próprio Jesus apresentou-se entre eles.'],
        ['Jesus', 'Paz seja com vocês!'],
      ],
      responder: {
        pergunta: 'Os dois voltaram na mesma hora para contar. Qual é o seu próximo passo?',
        inicio: 'Esta semana eu vou',
        comNome: true,
      },
      conversa: 'Leia a frase de quem está ao seu lado e ore por essa pessoa.',
      minutos: 3,
    },
  ],
  fim: {
    frase: 'Ele já caminhava com vocês.',
    convite: 'Alguém ora pelo grupo. Depois, deem uns aos outros a saudação de Jesus: “Paz seja com vocês!”',
  },
};
