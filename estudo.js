// Todo o conteúdo do estudo mora aqui. Para criar outro estudo, troque só este arquivo.
// Texto bíblico: Nova Bíblia Viva (Biblica), CC BY-SA 4.0. Nos diálogos, as falas foram
// separadas por voz e expressões como "disse ele" ficaram de fora.

export const ESTUDO = {
  titulo: 'O caminho de Emaús',
  texto: 'Lucas 24:13-32',
  etapas: [
    {
      nome: 'A estrada',
      ref: 'Lucas 24:13-21',
      vozes: ['Narrador', 'Cléopas', 'Jesus'],
      falas: [
        ['Narrador', 'Naquele mesmo dia, dois dos seguidores de Jesus estavam caminhando para o povoado de Emaús, a onze quilômetros de Jerusalém.'],
        ['Narrador', 'Enquanto eles caminhavam, iam falando a respeito de tudo que tinha acontecido, quando de repente o próprio Jesus veio, uniu-se a eles e começou a andar ao lado deles! Porém os olhos deles estavam fechados, de sorte que não o reconheceram.'],
        ['Jesus', 'Vocês parecem estar conversando muito sério sobre alguma coisa. Com que estão tão preocupados?'],
        ['Narrador', 'Eles pararam, muito tristes.'],
        ['Cléopas', 'Você deve ser a única pessoa em Jerusalém que não sabe das coisas terríveis que aconteceram nestes dias.'],
        ['Jesus', 'Que coisas?'],
        ['Cléopas', 'As coisas que aconteceram com Jesus, o Nazareno. Ele era um profeta, poderoso em palavras e em obras diante de Deus e de todo o povo. Mas os sacerdotes principais e os nossos líderes religiosos o prenderam e o entregaram ao governo romano para ser condenado à morte e o crucificaram.'],
        ['Cléopas', 'E nós pensávamos que era ele que ia libertar o povo de Israel. E agora, já faz três dias que tudo isso aconteceu.'],
      ],
      responder: {
        pergunta: 'Os dois esperavam outra coisa de Jesus. E você?',
        inicio: 'Eu esperava que',
      },
      conversa: 'Quem quiser, conte a história por trás da sua frase.',
    },
    {
      nome: 'As Escrituras',
      ref: 'Lucas 24:25-27',
      vozes: ['Leitor'],
      falas: [
        ['Leitor', 'Então Jesus lhes disse: “Como vocês custam a entender e como demoram para crer em tudo o que os profetas disseram nas Escrituras!'],
        ['Leitor', 'Não foi profetizado que o Cristo teria de sofrer todas estas coisas antes de voltar à sua glória?”'],
        ['Leitor', 'Então Jesus citou para eles um texto após outro, começando por Moisés e todos os profetas, e, através das Escrituras, explicou o que os textos diziam a respeito dele mesmo.'],
      ],
      ramos: {
        pergunta: 'Três textos escritos séculos antes. Leiam em voz alta, um de cada vez.',
        textos: [
          ['Gênesis 3:15', 'O descendente da mulher esmagará a sua cabeça, e você ferirá o calcanhar dele.'],
          ['Miqueias 5:2', 'Ó Belém Efrata, você é apenas uma pequena vila da Judeia, mas será o lugar onde vai nascer o rei de Israel. Ele será descendente de uma família que vem de um passado distante, de tempos antigos!'],
          ['Isaías 53:5', 'Ele foi ferido por causa de nossos pecados; seu corpo foi esmagado por causa das nossas maldades. O castigo que nos trouxe paz estava sobre ele, e pelos seus ferimentos nós fomos sarados!'],
        ],
      },
      conversa: 'Qual dos três textos muda o jeito de olhar para a cruz?',
    },
    {
      nome: 'A mesa',
      ref: 'Lucas 24:28-32',
      vozes: ['Leitor'],
      falas: [
        ['Leitor', 'A essa altura estavam chegando perto de Emaús e do fim da sua viagem. Jesus fez como quem continuaria sua viagem. Porém eles insistiram muito com ele, dizendo: “Fique conosco, pois está ficando tarde. O dia está quase terminando”. Então ele ficou com eles.'],
        ['Leitor', 'Quando iam comer, ele tomou um pão, deu graças, partiu-o e o deu a eles, quando, de repente, os seus olhos foram abertos e eles o reconheceram! Mas naquele momento ele desapareceu da vista deles!'],
        ['Leitor', 'Começaram então a perguntar um ao outro: “Não estava queimando o nosso coração quando ele nos falava e nos explicava as Escrituras durante a caminhada pela estrada?”'],
      ],
      conversa: 'Quando você percebeu só depois que Jesus estava por perto?',
      semTela: true,
    },
  ],
  fim: {
    frase: 'Ele já caminhava com vocês.',
    convite: 'Alguém ora pelo grupo.',
  },
};
