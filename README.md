# O caminho de Emaús

Jogo de leitura bíblica em grupo. O computador (ou a TV) mostra um mapa 3D ilustrado da estrada de Jerusalém a Emaús. Cada pessoa entra pelo celular com a própria foto, vira um peão no mapa, lê a sua parte em voz alta, e o grupo caminha junto. Piloto de 30 minutos, pensado para 6 pessoas (funciona de 1 a 12).

Mapa: https://alexandresette.github.io/caminho-de-emaus/

## Como usar

1. Abra o mapa no computador. Para usar a TV, ligue um cabo HDMI.
2. Cada pessoa aponta a câmera para o QR code e entra com o nome e uma selfie, uma foto da galeria ou um desenho. Quem conduz marca "Eu conduzo o encontro".
3. Toque em "Começar a caminhada". As setas do teclado também avançam e voltam.
4. No fim, use "Encerrar e apagar a sala". Nomes, fotos e respostas são apagados.

## Roteiro de 30 minutos

| Etapa | Texto | O que acontece | Tempo |
|---|---|---|---|
| Entrada | | Nome, foto e quem conduz | 2 min |
| A estrada | Lucas 24:13-24 | Leitura em 4 vozes, "Eu esperava que..." e conversa | 9 min |
| As Escrituras | Lucas 24:25-27 | Leitura em 2 vozes, seis pergaminhos e conversa | 8 min |
| A mesa | Lucas 24:28-32 | Leitura em 2 vozes e conversa sem celular | 6 min |
| A volta | Lucas 24:33-36 | Leitura, "Esta semana eu vou..." e oração | 5 min |

Com 6 pessoas, cada uma lê pelo menos uma voz da história e um pergaminho. Quem conduz vê no próprio celular há quanto tempo dura a conversa.

## Modo de teste

Enquanto `config.js` estiver sem a URL do Firebase, o mapa e os celulares só conversam dentro do mesmo navegador. O botão "Abrir um celular" simula até seis pessoas na própria tela.

## Ligar os celulares (Firebase)

1. Em https://console.firebase.google.com crie um projeto novo. O plano gratuito basta.
2. Crie um **Realtime Database** em modo bloqueado.
3. Na aba **Regras**, cole o conteúdo de `database.rules.json` e publique.
4. Copie a URL do banco (termina em `firebaseio.com` ou `firebasedatabase.app`) para `config.js`, sem a barra final.

As fotos são cortadas e reduzidas no próprio celular antes de sair dele. A tela do mapa guarda a miniatura só durante a sessão.

Não há login: quem tem o código da sala consegue ler e escrever nela. Por isso o código é sorteado a cada encontro e os dados são apagados no fim.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `estudo.js` | Textos, perguntas e referências |
| `sala.js` | Regras do encontro e sincronia |
| `mapa.js` | Tela grande: textos, balões e controles |
| `mundo3d.js` | O mundo em Three.js: estrada, cenário, peões, câmera |
| `rosto.js` | Redução da foto e desenhos sorteados |
| `celular.js` | Tela de cada pessoa |

Sem build e sem servidor. Para rodar local: `python3 -m http.server` e abra http://localhost:8000.

## Créditos

Texto bíblico: Biblica® Open Nova Bíblia Viva™, © 2007, 2010 Biblica, Inc., [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0). Adaptação: nos diálogos, as falas foram separadas por voz e expressões como "disse ele" foram retiradas; em Lucas 24:19-24, a fala dos dois foi dividida entre Cléopas e o companheiro; os textos do Antigo Testamento aparecem em parte.

Bibliotecas: [Three.js](https://threejs.org) (MIT) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Fontes: Young Serif e Atkinson Hyperlegible Next (SIL OFL).
