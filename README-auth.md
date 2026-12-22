# Structure Essencial — versão com acesso controlado

Esta branch preserva integralmente o index.html original. O Worker entrega o aplicativo somente a quem tem sessão válida, e-mail confirmado e licença ativa. Não há configuração de assets públicos. O projeto Structure principal não integra este repositório.

## Preparação
1. No projeto Supabase independente do Essencial, abra SQL Editor, New query. Execute o SQL em entitlements.sql. A tabela tem RLS e usuários autenticados podem somente consultar a própria licença.
2. Em Authentication > URL Configuration, configure o endereço HTTPS exato do app como Site URL e inclua os redirects exatos da raiz e de /recuperar. Para testes, inclua as URLs do ambiente separado também. Ative confirmação de e-mail. Para uso comercial, configure envio SMTP apropriado e limites de autenticação.
3. No Cloudflare, confira o nome do Worker e a configuração de build. Use o Worker definido em wrangler.toml com comando npx wrangler deploy (sem --assets). Não mescle esta branch antes de configurar o banco e confirmar o ambiente de prévia. Garanta que nenhuma configuração antiga de entrega de arquivos públicos esteja ativa.
4. Teste em uma implantação de prévia separada, sem substituir a versão vigente. Abra a URL de prévia em anônimo; deve aparecer login. Cadastre usuário e confirme e-mail. Sem licença, deve aparecer acesso não liberado.
5. Depois, libere a conta de teste com a consulta comentada no entitlements.sql (substitua o e-mail). Repita o login; o painel deverá abrir. Revogue a licença para confirmar o bloqueio na próxima navegação ou recarga.
6. Antes de comercializar, despublique o GitHub Pages e torne privado o repositório, porque o protótipo original esteve disponível publicamente. Retire todas as implantações de demonstração que forneçam o HTML sem autenticação. Isso não apaga cópias anteriores e não impede um comprador de copiar código do navegador.
7. Após teste real e confirmação, publique em produção.

## Operação
- A ativação de compradores é manual; ainda não há webhook de pagamento.
- O aplicativo conserva os dados financeiros apenas no navegador. A chave local é individual por usuário e não representa armazenamento criptografado ou sincronizado na nuvem. Exporte o backup da demo antes de migrar; importe-o na conta autorizada se desejar. A autorização impede novas entregas do HTML; não consegue retirar uma página já aberta/offline.
- A chave publishable é pública. Jamais adicione secret key, service_role ou senha de banco ao repositório.
- Para lançar comercialmente, valide o fluxo real de cadastro, SMTP, recuperação, licenciamento e revogação em HTTPS. Revise os limites de abuso e privacidade.

## Testes locais
Execute node --test auth.test.mjs com Node.js 22+. Os testes simulam a API Supabase; não substituem uma validação da infraestrutura publicada.
