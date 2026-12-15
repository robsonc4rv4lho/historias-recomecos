# Histórias, Passos e Recomeços
### Arquivo Vivo

Um lugar para voltar, lembrar e continuar. Um arquivo autobiográfico organizado em seis movimentos cronológicos, com um espaço especial para o TCC.

**Idealizado por Robson Carvalho.**

[ Abrir o Arquivo Vivo ](https://robsonc4rv4lho.github.io/historias-recomecos/)

## O que a aplicação oferece
- Leitura pública dos registros; escrita e edição restritas à conta proprietária.
- Busca por palavras, títulos e datas, com filtro pelos seis movimentos.
- Cartões com variações emocionais de cor e opção de visual discreto.
- Criação e edição de lembranças com salvamento no Supabase.
- Registros com data obrigatória e título/texto opcionais; aceita fotos, vídeos, áudios, PDFs e outros arquivos.
- O TCC permanece como peça especial, separada dos registros comuns.

## Dados e segurança
O conjunto histórico contém **92 registros**, incluindo “Um dia guardado em fragmentos”. Os textos originais são preservados; registros sem texto não são inventados nem preenchidos.

Para preparar o banco em uma instalação nova, execute `supabase/import-archive.sql`. Para habilitar os anexos privados, execute `supabase/setup-private-media.sql`, `supabase/allow-independent-media.sql` e `supabase/offline-memories.sql`. O arquivo `supabase/check-security.sql` permite conferir as políticas de leitura pública e escrita exclusiva do proprietário.

## Desenvolvimento
Aplicação React + TypeScript + Vite. O build é validado automaticamente em pull requests e na branch `app-web`.


## Aplicativo offline
O site também é uma PWA instalável. Abra o endereço no Chrome do Android, aguarde a primeira carga online e use **⋮ → Instalar aplicativo** ou **Adicionar à tela inicial**. Depois da primeira sincronização, a interface e a última cópia do arquivo ficam disponíveis offline neste aparelho.

Novos registros são gravados primeiro no IndexedDB local e enviados ao Supabase quando a conexão e o login estiverem disponíveis. A data é obrigatória; título e texto são opcionais. Arquivos podem ter até 50 MB cada. O cache local pertence ao perfil do navegador e não é criptografado pelo aplicativo: mantenha o bloqueio de tela do aparelho ativo.
