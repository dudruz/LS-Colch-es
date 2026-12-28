// Troca a senha de alguém da equipe (Painel → Equipe e acessos).
// Precisa rodar no servidor: só a service_role altera a conta de outra pessoa, e ela nunca vai para o navegador.
// Quem chama é conferido aqui dentro: administrador ou gerente ativo. Gerente não troca senha de administrador.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { erro: 'Método não permitido.' });
  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) return responder(401, { erro: 'Entre no painel de novo.' });

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: { user }, error: erroToken } = await admin.auth.getUser(token);
    if (erroToken || !user) return responder(401, { erro: 'Sua sessão expirou. Entre de novo.' });

    const { data: quem, error: erroQuem } = await admin.from('perfis').select('papel, ativo').eq('id', user.id).maybeSingle();
    if (erroQuem) throw erroQuem;
    if (!quem?.ativo || !['admin', 'gerente'].includes(quem.papel)) return responder(403, { erro: 'Você não tem permissão para fazer isso.' });

    const corpo = await req.json().catch(() => null);
    const id = corpo?.id, senha = corpo?.senha;
    if (typeof id !== 'string' || !UUID.test(id)) return responder(400, { erro: 'Pessoa inválida.' });
    if (typeof senha !== 'string' || senha.length < 8) return responder(400, { erro: 'A senha precisa ter pelo menos 8 caracteres.' });
    if (new TextEncoder().encode(senha).length > 72) return responder(400, { erro: 'A senha é longa demais (máximo 72 caracteres).' });
    // a própria senha só muda confirmando a atual, pelo fluxo normal do painel
    if (id.toLowerCase() === user.id) return responder(400, { erro: 'Para trocar a sua senha, confirme a senha atual.' });

    const { data: alvo, error: erroAlvo } = await admin.from('perfis').select('papel').eq('id', id).maybeSingle();
    if (erroAlvo) throw erroAlvo;
    if (!alvo) return responder(404, { erro: 'Pessoa não encontrada na equipe.' });
    if (alvo.papel === 'admin' && quem.papel !== 'admin') return responder(403, { erro: 'Só um administrador troca a senha de outro administrador.' });

    const { error } = await admin.auth.admin.updateUserById(id, { password: senha });
    if (error) {
      if (error.code === 'weak_password') return responder(400, { erro: 'Senha fraca ou muito comum. Escolha outra.' });
      throw error;
    }
    return responder(200, { ok: true });
  } catch (err) {
    console.error('trocar-senha:', (err as Error)?.message || err);
    return responder(500, { erro: 'Não foi possível trocar a senha. Tente de novo.' });
  }
});
