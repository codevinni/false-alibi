# False Alibi 🔎

Um crime foi cometido e cada suspeito tem uma história para contar, mas um deles está mentindo. False Alibi é um jogo de detetive para Android em que o jogador assume o papel de investigador e interroga suspeitos com perguntas livres, por texto ou por voz, sem diálogos pré-definidos ou opções prontas. Alimentado por inteligência artificial, o jogo gera casos inéditos e faz cada personagem responder de acordo com sua personalidade, seus segredos e o que presenciou, cabendo ao jogador cruzar depoimentos, encontrar contradições e apontar o verdadeiro culpado antes que sua sanidade se esgote.

<img width="2756" height="1268" alt="FalseAlibi Menu" src="https://github.com/user-attachments/assets/8c7d4ed4-2d53-4f32-8d38-c776cfe6fe99" />

## Sobre

O False Alibi foi desenvolvido como trabalho prático da disciplina de Programação para Dispositivos Móveis e Sem Fio (Tecnologia em Sistemas para Internet, IF Sudeste MG - Campus Barbacena).

A cada partida, o aplicativo utiliza a API do Google Gemini para gerar um caso criminal estruturado contendo a descrição do crime, um grupo de suspeitos — entre inocentes e o verdadeiro culpado — com seus respectivos álibis, segredos e perfis comportamentais, além da solução do caso. Quando não há chaves de API configuradas ou ocorre falha na geração, o jogo recorre a casos estáticos embutidos no aplicativo.

Durante a investigação, o jogador analisa o dossiê do caso, conduz interrogatórios individuais e consulta o histórico de respostas para identificar inconsistências. O consumo de tokens nas chamadas à IA reduz gradualmente a barra de sanidade do detetive, enquanto o tempo total da investigação é contabilizado até a acusação final ou o esgotamento da sanidade.

## Funcionalidades

- Geração dinâmica de casos criminais via inteligência artificial, com fallback automático para casos estáticos locais.
- Cadastro, validação e rotação automática de múltiplas chaves da API Gemini nas configurações.
- Interrogatório livre por texto ou por voz (reconhecimento de fala em português), permitindo revisar a transcrição antes de enviar.
- Respostas individuais geradas conforme o contexto do crime, a ficha do suspeito e o histórico daquela conversa.
- Síntese de voz para as falas dos suspeitos, atribuindo características vocais distintas a cada personagem do caso a partir de seu perfil.
- Quadro de suspeitos com avatares distintos dentro do mesmo caso, indicação visual de quem já foi ouvido, revisão do dossiê do crime e histórico cronológico de depoimentos.
- Barra de sanidade baseada no consumo de tokens e acompanhamento do tempo de investigação até a resolução do caso.
- Salvamento automático local do progresso da partida, históricos e preferências, permitindo continuar a investigação após fechar o aplicativo.
- Trilha sonora dinâmica e efeitos sonoros com controles independentes de volume e opção de mudo.

## Tecnologias Utilizadas

- React Native
- TypeScript
- Google Gemini API
- Android SDK
- Jest

## Arquitetura

O código da aplicação está organizado em `src/`, separando interface, estado global, navegação e serviços de integração:

- `src/assets/`: recursos estáticos empacotados no aplicativo, incluindo casos pré-prontos, fontes, imagens e arquivos de áudio.
- `src/components/`: componentes visuais reutilizáveis da interface, como caixas de diálogo, botões, avatares e indicadores de estado.
- `src/context/`: provedor de estado global responsável por orquestrar o andamento da partida, a contagem de tempo e tokens e a sincronização com o armazenamento local.
- `src/navigation/`: controle de navegação em pilha entre as telas do jogo e integração com o botão voltar do Android.
- `src/screens/`: telas do fluxo principal do aplicativo, cobrindo menu inicial, configurações, dossiê do caso, quadro de suspeitos, interrogatório, histórico e resultado.
- `src/services/`: camadas de integração e regras de apoio divididas por responsabilidade:
  - `ai/`: montagem de prompts, comunicação com a API Gemini, rotação de chaves e leitura das respostas estruturadas.
  - `audio/`: gerenciamento de música de fundo, efeitos sonoros, volumes e comportamento em segundo plano.
  - `media/`: mapeamento de imagens estáticas e seleção determinística de avatares para os suspeitos.
  - `storage/`: persistência local das configurações e do estado da investigação em andamento.
  - `voice/`: integração de entrada e saída de voz, separada principalmente entre reconhecimento de fala (`stt.ts`) e síntese de voz com variação de perfil por personagem (`tts.ts`).
- `src/theme/`: tokens visuais de cores, tipografia, espaçamentos e estilos compartilhados.
- `src/types/`: definições de tipos e contratos entre as camadas da aplicação.
- `src/utils/`: funções utilitárias de apoio à interface.

## Download e Execução

### APK (Android)

O APK compilado está disponível na página de release do repositório:

https://github.com/codevinni/false-alibi/releases/tag/v1.0.0

Para jogar no dispositivo Android:

1. Baixe o arquivo APK da release `v1.0.0` e instale-o no aparelho (habilitando a instalação de fontes desconhecidas, se solicitado).
2. Abra o jogo, acesse **Configurações** e informe ao menos uma chave válida da API do Google Gemini (é possível cadastrar e validar até 3 chaves para rotação).
3. Opcionalmente, conceda a permissão de microfone em **Configurações** caso queira fazer perguntas por voz.

Observação: sem chaves da API Gemini configuradas, o jogo inicia novos casos usando os arquivos estáticos embutidos, mas o envio de perguntas no interrogatório requer ao menos uma chave válida.

### Ambiente de desenvolvimento

Pré-requisitos:

- Node.js `>= 22.11.0`
- JDK e Android SDK configurados

Passos para executar localmente:

1. Instale as dependências:

```sh
npm install
```

2. Inicie o Metro Bundler:

```sh
npm start
```

3. Em outro terminal, compile e execute o aplicativo no dispositivo ou emulador Android conectado:

```sh
npm run android
```
