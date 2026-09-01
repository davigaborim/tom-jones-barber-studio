# Tom Jones Barber Studio

Site estático, sem build. Abre com duplo clique no `index.html` e sobe para a
hospedagem arrastando os arquivos.

---

## Antes de publicar

**1. Preços e duração.** Os valores que estão no ar hoje foram estimados por
mim, não vieram do Tom. Confirme os seis antes de publicar. Eles vivem em
`../reservas/barbearias/tom-jones.json`, no bloco `servicos`, e o site puxa de
lá — inclusive a faixa de preços que corre embaixo da abertura.

**2. Horário de funcionamento.** Está como terça a sexta das 9h às 19h e sábado
das 8h às 18h. Isso saiu do "fecha 19:00" do Google, o resto é suposição.
Confirme antes de publicar: aparece em três lugares (a lista da abertura, o
bloco "A barbearia" e os dados estruturados no fim do `index.html`) e mais uma
vez em `expediente`, no JSON da agenda.

**3. As fotos.** Hoje são blocos com um ferro desenhado em latão no meio. São
placeholders desenhados de propósito, para o site não parecer quebrado antes
das fotos chegarem. Como trocar está logo abaixo.

**4. O Instagram.** O link no rodapé e na seção de agendamento aponta para
`instagram.com`, sem perfil. Coloque o perfil real do Tom.

---

## Como rodar aqui, com a agenda de verdade

São dois servidores, os dois na pasta `../reservas`:

```
cd ../reservas
npm start     # a agenda, em http://localhost:3000/tom-jones
npm run site  # este site, em http://localhost:5173
```

Abrir o `index.html` com duplo clique também funciona, mas aí o navegador trata
o arquivo como origem "null" e **bloqueia a conversa com a agenda**: o cartão
"próximo horário livre" e os preços da faixa ficam com o texto escrito à mão.
Com o `npm run site` a situação é a mesma do ar — um site num endereço falando
com o servidor em outro.

O `main.js` descobre sozinho para onde mandar quem clica em "Agendar":

| Onde está aberto | Para onde vai |
|---|---|
| `localhost` | `http://localhost:3000/tom-jones` |
| `*.github.io` | a pasta `reservas/`, que é a demonstração estática |
| no ar | o endereço escrito em `js/dados.js` → `reservas` |

---

## A prévia da agenda e do painel

A pasta `reservas/` é uma cópia estática do sistema de agenda, para o cliente
clicar antes de comprar. São duas telas:

| Página | O que é |
|---|---|
| `reservas/` | a agenda do cliente: escolher serviço, dia, hora e marcar |
| `reservas/painel.html` | o painel do barbeiro. **A senha aqui é `demo`** |

As duas conversam entre si: um horário que o barbeiro fecha no painel some da
agenda do cliente, e uma reserva feita na agenda aparece no painel. É esse
vaivém que faz a prévia valer como demonstração.

O que ela **não** faz, e por isso não substitui a instalação: tudo fica
guardado só no navegador de quem está olhando. Some ao limpar o histórico,
ninguém mais enxerga, e o Tom não recebe nada. Quem responde no lugar do
servidor é o `reservas/demo.js` — na Hostinger esse arquivo simplesmente não é
carregado.

A senha `demo` está escrita na própria tela de entrar, de propósito: essa cópia
existe para mostrar o painel, não para guardar segredo. A senha de verdade é
outra, mora como hash no JSON da barbearia e nunca passa por aqui.

---

## Como trocar as fotos

Cada foto é uma `<figure class="chapa">` com um desenho dentro. Para trocar,
coloque uma `<img>` como primeiro filho e apague o `<svg>`:

```html
<figure class="chapa">
  <img src="images/tom.jpg" alt="Tom cortando o cabelo de um cliente">
</figure>
```

A imagem preenche o bloco inteiro sozinha, cortando o que sobrar. São cinco
lugares:

| Onde | Formato bom | O que deve aparecer |
|---|---|---|
| Abertura | retrato, 4x5 | a cadeira, o espelho, o ambiente |
| Seção "Tom" | retrato, 4x5 | o Tom trabalhando |
| "A barbearia", 3 fotos | retrato, 3x4 | a sala, a bancada, o detalhe |

Salve como `.jpg` com no máximo 1600px no lado maior. Foto de celular direto da
galeria costuma ter 4000px e deixa o site lento.

---

## O que trocar e onde

| O que | Onde | Quantas vezes |
|---|---|---|
| **WhatsApp** (dígitos, com 55) | `js/dados.js` → `whatsapp` | 1, é a fonte |
| ↳ cópia escrita à mão | `index.html`, seção "A barbearia" e rodapé | 2 |
| ↳ dados estruturados | `index.html`, bloco `application/ld+json` | 1 |
| **Endereço** | `index.html`: "A barbearia", mapa, rodapé e JSON-LD | 4 |
| **Endereço do sistema de reservas** | `js/dados.js` → `reservas` | 1 |
| **Instagram** | `index.html`, seção "Marque seu horário" e rodapé | 2 |
| **Medição de acesso** | `js/dados.js` → `medicao.plausivel` | 1 |

O telefone aparece mais de uma vez porque o site precisa funcionar sem
JavaScript, e o Google precisa ler os dados estruturados sem executar script.
Os números escritos à mão são a cópia que aparece se o JS não carregar; quando
ele carrega, o `main.js` reescreve tudo a partir do `dados.js`.

**O horário de funcionamento tem um lugar só.** O ponto verde de "aberto agora"
não repete o expediente em lugar nenhum: ele lê os dados estruturados que já
estão no fim do `index.html` e compara com a hora de Campo Grande, não com a do
aparelho de quem está olhando. Mudou o horário no JSON-LD, mudou o ponto.

---

## Sobre o desenho do site

**A barbearia à noite.** Fundo quase preto, luz quente batendo no latão dos
ferros e no couro da cadeira. Toda cor tem degradê, brilho ou vidro; a única
coisa que brilha de verdade é o latão, e ele marca sempre a mesma coisa: o
caminho para agendar. Uma seção no meio (a barbearia) inverte para fundo claro,
para a página não virar um bloco escuro só.

**A tesoura corta a tela inteira.** É a peça grande. A seção `.corte` tem três
telas de altura e o palco fica grudado no topo enquanto a rolagem vira um
número de 0 a 1:

| Rolagem | O que acontece |
|---|---|
| 0 → 0,50 | a tesoura atravessa a tela na diagonal e o fio acende atrás dela |
| 0,50 → 0,86 | as duas folhas de couro se afastam e sai o que estava embaixo |
| 0,86 → 1 | pausa, para dar tempo de ler |

O truque que faz isso funcionar em qualquer tela sem uma conta de ângulo em
JavaScript: o desnível da diagonal é medido em `vw` dos dois lados
(`--desnivel`), então a inclinação da linha é sempre a mesma e a tesoura anda
exatamente em cima dela. O JavaScript só escreve duas variáveis, `--p` e
`--sep`; o desenho inteiro é CSS.

**O cartão da abertura fala com a agenda.** "Próximo horário livre — hoje,
13:30" não é texto escrito: vem do mesmo servidor que recebe as reservas. Se o
servidor não responder, o cartão volta a mostrar o horário escrito à mão e
ninguém percebe.

**Os cortes.** Os seis desenhos são o mesmo rosto com cabelos diferentes. O
degradê da máquina é feito com faixas chapadas, e não com gradiente, porque um
degradê de verdade é exatamente isso: pente 1, pente 2, pente 3. Cada cabelo
passa por dois recortes, e o segundo é a silhueta da cabeça, o que garante que
nenhum cabelo vaze do crânio.

**Movimento reduzido.** Quem tem "reduzir animações" ligado no celular não vê a
tesoura, nem as entradas de bloco, nem a rolagem com inércia. A seção do corte
vira uma tela só, já aberta. É automático.

---

## As bibliotecas

Cinco, todas por CDN, todas com `defer`, todas **enfeite**:

| Biblioteca | Para quê |
|---|---|
| GSAP + ScrollTrigger | o corte na tela, o parallax da abertura, a faixa de preços |
| Lenis | a rolagem com inércia |
| SplitType | os títulos de seção entrando palavra por palavra |
| Vanilla-tilt | os cartões de corte inclinando no mouse |

A divisão é proposital e vale manter:

- **`js/main.js` não depende de nada.** Contato, link da agenda, menu do
  celular, ponto de "aberto agora", cartão do próximo horário e faixa de
  preços. Se as bibliotecas não carregarem, tudo isso continua funcionando.
- **`js/cena.js` desiste na primeira linha** se o GSAP não estiver lá. A página
  fica parada, e só.

Por isso nada de essencial pode entrar no `cena.js`.
